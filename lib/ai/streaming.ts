import type { AgentConfig } from '@/types/agent';
import { getWrappedOpenAI } from '@/lib/braintrust/client';
import { tracedWithSpan } from '@/lib/braintrust/tracer';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

const openai = getWrappedOpenAI();

export const createStreamingResponse = tracedWithSpan(
  'createStreamingResponse',
  async (
    span,
    messages: OpenAI.Chat.ChatCompletionMessageParam[],
    config: AgentConfig,
    caseId?: string
  ): Promise<ReadableStream<Uint8Array>> => {
    if (span) {
      span.log({
        input: {
          messageCount: messages.length,
          model: config.model,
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

    return new ReadableStream({
      async start(controller) {
        try {
          // wrapOpenAI automatically creates an LLM span with proper metrics
          const stream = await openai.chat.completions.create({
            model: config.model,
            messages,
            temperature: config.temperature,
            max_completion_tokens: 4096,
      reasoning_effort: 'low',
            stream: true,
            stream_options: { include_usage: true },
          });

          let fullResponse = '';

          for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';

            if (content) {
              fullResponse += content;
              const data = {
                type: 'text',
                content,
              };
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
              );
            }
          }

          // Send done event
          const doneData = { type: 'done', content: '' };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(doneData)}\n\n`)
          );

          controller.close();
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error';
          console.error('Error in streaming response:', errorMessage);

          const errorData = { type: 'error', content: errorMessage };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(errorData)}\n\n`)
          );
          controller.close();
        }
      },
    });
  }
);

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
