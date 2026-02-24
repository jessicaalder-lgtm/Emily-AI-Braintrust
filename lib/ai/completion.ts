import type { AgentConfig } from '@/types/agent';
import { getMessages } from '@/lib/db/schema';
import { getWrappedOpenAI } from '@/lib/braintrust/client';
import { tracedWithSpan } from '@/lib/braintrust/tracer';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

const openai = getWrappedOpenAI();

export const buildMessages = tracedWithSpan(
  'buildMessages',
  async (
    span,
    conversationId: string,
    userMessage: string,
    config: AgentConfig
  ): Promise<OpenAI.Chat.ChatCompletionMessageParam[]> => {
    if (span) {
      span.log({
        input: {
          conversationId,
          userMessage,
          systemPromptLength: config.systemPrompt.length,
        },
      });
    }
    // Get message history from database
    const history = getMessages(conversationId);

    // Build messages array for OpenAI
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];

    // Add system message from history, or use config if none exists
    const systemMessage = history.find((msg) => msg.role === 'system');
    if (systemMessage) {
      messages.push({
        role: 'system',
        content: systemMessage.content,
      });
    } else {
      // Fallback to config if no system message in database
      messages.push({
        role: 'system',
        content: config.systemPrompt,
      });
    }

    // Add conversation history (skip system messages since we already added it)
    history.forEach((msg) => {
      if (msg.role !== 'system') {
        messages.push({
          role: msg.role,
          content: msg.content,
        });
      }
    });

    // Add new user message
    messages.push({
      role: 'user',
      content: userMessage,
    });

    if (span) {
      span.log({
        output: {
          messageCount: messages.length,
          hasSystemMessage: !!systemMessage,
        },
      });
    }

    return messages;
  }
);

export const createCompletion = tracedWithSpan(
  'createCompletion',
  async (
    span,
    messages: OpenAI.Chat.ChatCompletionMessageParam[],
    config: AgentConfig,
    caseId?: string
  ): Promise<string> => {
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

    // wrapOpenAI automatically creates an LLM span with proper metrics
    const completion = await openai.chat.completions.create({
      model: config.model,
      messages,
      temperature: config.temperature,
      max_completion_tokens: 4096,
      reasoning_effort: 'low',
    });

    const content = completion.choices[0]?.message?.content || '';

    if (span) {
      span.log({ output: content });
    }

    return content;
  }
);
