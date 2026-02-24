import { wrapTraced, traced as braintrustTraced, startSpan } from 'braintrust';
import { getBraintrustLogger } from './client';

// Type for Braintrust span object
interface BraintrustSpan {
  log(data: {
    input?: unknown;
    output?: unknown;
    metadata?: Record<string, unknown>;
    metrics?: Record<string, unknown>;
    tags?: string[];
  }): void;
}

/**
 * Wraps an async function with Braintrust tracing for automatic IO tracking
 * Best for functions that make OpenAI calls or other instrumented operations
 * 
 * Usage: const tracedFn = traced('functionName', async (args) => { ... });
 */
export function traced<T extends (...args: never[]) => Promise<unknown>>(
  name: string,
  fn: T
): T {
  const logger = getBraintrustLogger();
  
  if (!logger) {
    // If no logger, return the original function
    return fn;
  }
  
  try {
    // wrapTraced with default asyncFlush: true returns the same function type
    return wrapTraced(fn, { name, asyncFlush: true });
  } catch (error) {
    console.error('Failed to wrap function with tracing:', error);
    return fn;
  }
}

/**
 * Wraps a function with Braintrust tracing and provides direct span access
 * Use this when you need to add custom metadata, tags, or log events
 * 
 * Usage: 
 * const fn = tracedWithSpan('functionName', async (span, arg1, arg2) => {
 *   span.log({ metadata: { key: 'value' } });
 *   return result;
 * });
 * 
 * Or with metadata that will be inherited by child spans:
 * const fn = tracedWithSpan('functionName', async (span, arg1, arg2) => {
 *   // ...
 * }, { metadata: { useCase: 'assistant' } });
 */
export function tracedWithSpan<Args extends unknown[], Result>(
  name: string,
  fn: (span: BraintrustSpan | null, ...args: Args) => Promise<Result>,
  options?: {
    metadata?: Record<string, unknown>;
    tags?: string[];
  }
): (...args: Args) => Promise<Result> {
  const logger = getBraintrustLogger();
  
  if (!logger) {
    // If no logger, return wrapper that calls fn without span
    return async (...args: Args) => fn(null, ...args);
  }
  
  try {
    // Use braintrust's traced() for callback-based span access
    return async (...args: Args) => {
      return braintrustTraced(
        async (span) => fn(span as BraintrustSpan, ...args),
        { 
          name,
          ...(options?.metadata && { metadata: options.metadata }),
          ...(options?.tags && { tags: options.tags }),
        }
      );
    };
  } catch (error) {
    console.error('Failed to wrap function with span tracing:', error);
    return async (...args: Args) => fn(null, ...args);
  }
}

// Extended span interface for LLM spans
interface LLMSpan extends BraintrustSpan {
  end(): void;
}

/**
 * Creates a manually controlled LLM span with custom metadata.
 * Use this when you need full control over metadata on an LLM span.
 *
 * Usage:
 * const span = createLLMSpan('Chat Completion', { useCase: 'assistant' });
 * span.log({ input: messages });
 * const result = await openai.chat.completions.create({ ... });
 * span.log({ output: result.choices, metadata: { tokens: result.usage } });
 * span.end();
 */
export function createLLMSpan(
  name: string,
  metadata?: Record<string, unknown>
): LLMSpan | null {
  const logger = getBraintrustLogger();

  if (!logger) {
    return null;
  }

  try {
    const span = startSpan({
      name,
      spanAttributes: { type: 'llm' },
      event: metadata ? { metadata } : undefined,
    });
    return span as unknown as LLMSpan;
  } catch (error) {
    console.error('Failed to create LLM span:', error);
    return null;
  }
}

/**
 * Executes an async function within an LLM span that has custom metadata.
 * Automatically handles span lifecycle (creation, input/output logging, ending).
 *
 * Usage:
 * const result = await withLLMSpan(
 *   'Chat Completion',
 *   { useCase: 'assistant', feature: 'chat' },
 *   async (span) => {
 *     span.log({ input: messages });
 *     const completion = await openai.chat.completions.create({ ... });
 *     span.log({
 *       output: completion.choices,
 *       metadata: { model: config.model, tokens: completion.usage }
 *     });
 *     return completion;
 *   }
 * );
 */
export async function withLLMSpan<T>(
  name: string,
  metadata: Record<string, unknown>,
  fn: (span: LLMSpan) => Promise<T>
): Promise<T> {
  const logger = getBraintrustLogger();

  if (!logger) {
    // Create a no-op span for when logging is disabled
    const noopSpan: LLMSpan = {
      log: () => {},
      end: () => {},
    };
    return fn(noopSpan);
  }

  // Only include event if metadata has keys
  const hasMetadata = Object.keys(metadata).length > 0;
  const span = startSpan({
    name,
    spanAttributes: { type: 'llm' },
    ...(hasMetadata && { event: { metadata } }),
  });

  try {
    return await fn(span as unknown as LLMSpan);
  } finally {
    span.end();
  }
}

/**
 * Example: Traced message processing function with custom metadata
 * Demonstrates how to use tracedWithSpan for adding custom logging
 */
export const tracedMessageProcessing = tracedWithSpan(
  'processMessage',
  async (span, conversationId: string, message: string) => {
    // Add custom metadata to the span
    if (span) {
      span.log({
        metadata: {
          conversationId,
          messageLength: message.length,
        },
        tags: ['message-processing', 'chat'],
      });
    }

    return { conversationId, message };
  }
);
