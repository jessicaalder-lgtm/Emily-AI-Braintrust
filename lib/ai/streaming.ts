import type { AgentConfig } from '@/types/agent';
import { getWrappedOpenAI, getWrappedAnthropic } from '@/lib/braintrust/client';
import { tracedWithSpan } from '@/lib/braintrust/tracer';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

export type StreamProvider = 'openai' | 'anthropic';

export const createStreamingResponse = tracedWithSpan(
  'createStreamingResponse',
  async (
    span,
    messages: OpenAI.Chat.ChatCompletionMessageParam[],
    config: AgentConfig,
    caseId?: string,
    provider: StreamProvider = 'openai'
  ): Promise<ReadableStream<Uint8Array>> => {
    const model = provider === 'anthropic'
      ? (process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514')
      : config.model;

    if (span) {
      span.log({
        input: {
          messageCount: messages.length,
          model,
          provider,
          temperature: config.temperature,
          lastUserMessage: messages[messages.length - 1]?.content,
        },
        metadata: {
          case_id: caseId || randomUUID(),
          useCase: 'assistant',
        },
      });
    }

    const encoder = new TextEncoder();

    if (provider === 'anthropic') {
      return createAnthropicStream(messages, model, config, encoder);
    }

    return createOpenAIStream(messages, model, config, encoder);
  }
);

function createOpenAIStream(
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  model: string,
  config: AgentConfig,
  encoder: TextEncoder
): ReadableStream<Uint8Array> {
  const openai = getWrappedOpenAI();

  return new ReadableStream({
    async start(controller) {
      try {
        const stream = await openai.chat.completions.create({
          model,
          messages,
          temperature: config.temperature,
          max_completion_tokens: 4096,
          reasoning_effort: 'low',
          stream: true,
          stream_options: { include_usage: true },
        });

        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content || '';
          if (content) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'text', content })}\n\n`)
            );
          }
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'done', content: '' })}\n\n`)
        );
        controller.close();
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('Error in streaming response:', errorMessage);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', content: errorMessage })}\n\n`)
        );
        controller.close();
      }
    },
  });
}

function createAnthropicStream(
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  model: string,
  config: AgentConfig,
  encoder: TextEncoder
): ReadableStream<Uint8Array> {
  const anthropic = getWrappedAnthropic();

  // Extract system message and convert to Anthropic format
  const systemMsg = messages.find((m) => m.role === 'system');
  const system = typeof systemMsg?.content === 'string' ? systemMsg.content : undefined;
  const anthropicMessages = messages
    .filter((m): m is { role: 'user' | 'assistant'; content: string } =>
      (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    )
    .map((m) => ({ role: m.role, content: m.content }));

  return new ReadableStream({
    async start(controller) {
      try {
        const stream = anthropic.messages.stream({
          model,
          max_tokens: 4096,
          temperature: Math.min(config.temperature ?? 1, 1),
          ...(system && { system }),
          messages: anthropicMessages,
        });

        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'text', content: event.delta.text })}\n\n`)
            );
          }
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'done', content: '' })}\n\n`)
        );
        controller.close();
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('Error in Anthropic streaming response:', errorMessage);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', content: errorMessage })}\n\n`)
        );
        controller.close();
      }
    },
  });
}

export function parseStreamChunk(
  chunk: string
): { type: string; content: string } | null {
  try {
    if (chunk.startsWith('data: ')) {
      const jsonStr = chunk.slice(6);
      return JSON.parse(jsonStr);
    }
    return null;
  } catch {
    return null;
  }
}
