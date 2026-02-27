import type { AgentConfig } from '@/types/agent';
import { getWrappedOpenAI, getWrappedAnthropic } from '@/lib/braintrust/client';
import { tracedWithSpan } from '@/lib/braintrust/tracer';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

export type DemoProvider = 'openai' | 'anthropic';

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

function isRetryable(error: unknown): boolean {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;
    // 429 rate limit, 500+ server errors, 408 timeout
    return status === 429 || status === 408 || status >= 500;
  }
  // Connection errors (no status) are retryable
  if (error instanceof Error && error.message.toLowerCase().includes('connect')) {
    return true;
  }
  return false;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES && isRetryable(error)) {
        const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500;
        console.warn(
          `Demo LLM call failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${Math.round(delay)}ms:`,
          error instanceof Error ? error.message : error
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }
  throw lastError;
}

function extractAnthropicParams(messages: OpenAI.Chat.ChatCompletionMessageParam[]) {
  const systemMsg = messages.find((m) => m.role === 'system');
  const system = typeof systemMsg?.content === 'string' ? systemMsg.content : undefined;

  const conversationMessages = messages
    .filter((m): m is { role: 'user' | 'assistant'; content: string } =>
      (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    )
    .map((m) => ({ role: m.role, content: m.content }));

  return { system, messages: conversationMessages };
}

export const createDemoCompletion = tracedWithSpan(
  'createDemoCompletion',
  async (
    span,
    messages: OpenAI.Chat.ChatCompletionMessageParam[],
    config: AgentConfig,
    provider: DemoProvider,
    caseId?: string
  ): Promise<string> => {
    if (span) {
      span.log({
        input: {
          messageCount: messages.length,
          provider,
          model: provider === 'openai' ? config.model : process.env.ANTHROPIC_MODEL,
          temperature: config.temperature,
          lastUserMessage: messages[messages.length - 1]?.content,
        },
        metadata: {
          case_id: caseId || randomUUID(),
          useCase: 'demo',
          provider,
        },
      });
    }

    let content: string;

    if (provider === 'anthropic') {
      const anthropic = getWrappedAnthropic();
      const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
      const { system, messages: anthropicMessages } = extractAnthropicParams(messages);

      const completion = await withRetry(() =>
        anthropic.messages.create({
          model,
          max_tokens: 4096,
          temperature: Math.min(config.temperature ?? 1, 1),
          ...(system && { system }),
          messages: anthropicMessages,
        })
      );

      content = completion.content
        .filter((block) => block.type === 'text')
        .map((block) => ('text' in block ? block.text : ''))
        .join('');
    } else {
      const openai = getWrappedOpenAI();

      const completion = await withRetry(() =>
        openai.chat.completions.create({
          model: config.model,
          messages,
          temperature: config.temperature,
          max_completion_tokens: 4096,
          reasoning_effort: 'low',
        })
      );

      content = completion.choices[0]?.message?.content || '';
    }

    if (span) {
      span.log({ output: content });
    }

    return content;
  }
);
