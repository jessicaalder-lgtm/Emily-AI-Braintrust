import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createDemoCompletion, type DemoProvider } from '@/lib/ai/demo-completion';
import { getEmilyConfig } from '@/lib/ai/emily';
import { tracedWithSpan } from '@/lib/braintrust/tracer';
import OpenAI from 'openai';

interface Scenario {
  title: string;
  messages: string[];
}

const SCENARIOS: Scenario[] = [
  {
    title: 'Music Discovery',
    messages: [
      'Hey Emily! What kind of music are you into?',
      'Oh nice! Have you discovered any new artists lately that blew your mind?',
      'What do you think makes a song truly unforgettable?',
    ],
  },
  {
    title: 'B Horror Movie Night',
    messages: [
      "Emily, I need your expertise — I'm planning a B horror movie marathon this weekend. What are your top picks?",
      "Haha those sound amazing. What's the appeal of B horror movies for you? Why not just watch the 'good' ones?",
      'Okay you convinced me. Any snack recommendations to go with the marathon?',
    ],
  },
  {
    title: 'Sushi Obsession',
    messages: [
      "I heard you're a sushi fan! What's your go-to order?",
      'Do you have strong opinions about the California roll debate? Is it real sushi or not?',
    ],
  },
  {
    title: 'Gaming Session',
    messages: [
      "What games have you been playing lately, Emily?",
      "Do you prefer single-player story games or competitive multiplayer?",
      "What's a game that you think everyone should play at least once?",
      "Have you ever rage-quit a game? Be honest!",
    ],
  },
  {
    title: 'Tech & Computers',
    messages: [
      "Emily, what got you interested in computers and tech?",
      "What's your hot take on AI and where it's heading?",
      "If you could build any piece of technology, what would it be?",
    ],
  },
];

function pickRandomScenarios(count: number): Scenario[] {
  const result: Scenario[] = [];
  for (let i = 0; i < count; i++) {
    result.push(SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]);
  }
  return result;
}

interface LlmCallTracker {
  count: number;
  max: number | null;
}

const runDemoConversation = tracedWithSpan(
  'demo-conversation',
  async (
    span,
    scenario: Scenario,
    config: ReturnType<typeof getEmilyConfig>,
    caseId: string,
    provider: DemoProvider,
    tracker: LlmCallTracker,
    signal: AbortSignal
  ) => {
    if (span) {
      span.log({
        input: { title: scenario.title, caseId, turnCount: scenario.messages.length, provider },
        metadata: { case_id: caseId },
        tags: ['demo'],
      });
    }

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: config.systemPrompt },
    ];

    let turnsCompleted = 0;

    for (const userMessage of scenario.messages) {
      // Check cancellation and cap before each LLM call
      if (signal.aborted) break;
      if (tracker.max !== null && tracker.count >= tracker.max) {
        break;
      }

      messages.push({ role: 'user', content: userMessage });

      const response = await createDemoCompletion(messages, config, provider, caseId);
      tracker.count++;
      turnsCompleted++;

      messages.push({ role: 'assistant', content: response });
    }

    if (span) {
      span.log({
        output: { title: scenario.title, caseId, turns: turnsCompleted },
      });
    }

    return { title: scenario.title, caseId, turns: turnsCompleted, error: null };
  }
);

interface ConversationResult {
  title: string;
  caseId: string;
  turns: number;
  error: string | null;
}

export async function POST(request: Request) {
  try {
    // Parse body with defaults for backward compat
    let numConversations = 3 + Math.floor(Math.random() * 3);
    let provider: DemoProvider = 'openai';
    let maxLlmCalls: number | null = null;

    try {
      const body = await request.json();
      if (typeof body.numConversations === 'number' && body.numConversations > 0) numConversations = Math.min(body.numConversations, 999);
      if (body.provider === 'openai' || body.provider === 'anthropic') provider = body.provider;
      if (typeof body.maxLlmCalls === 'number' && body.maxLlmCalls > 0) maxLlmCalls = body.maxLlmCalls;
    } catch {
      // Empty body is fine — use defaults
    }

    const { signal } = request;
    const scenarios = pickRandomScenarios(numConversations);
    const config = getEmilyConfig();
    const tracker: LlmCallTracker = { count: 0, max: maxLlmCalls };

    const results: ConversationResult[] = [];
    let failures = 0;
    let cancelled = false;

    // Run conversations sequentially to avoid rate limits
    for (const scenario of scenarios) {
      if (signal.aborted) {
        cancelled = true;
        break;
      }
      // Skip remaining scenarios if cap already hit
      if (tracker.max !== null && tracker.count >= tracker.max) {
        break;
      }

      const caseId = randomUUID();
      try {
        const result = await runDemoConversation(scenario, config, caseId, provider, tracker, signal);
        results.push(result);
      } catch (error) {
        if (signal.aborted) {
          cancelled = true;
          break;
        }
        failures++;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`Demo conversation "${scenario.title}" failed after retries:`, errorMsg);
        results.push({ title: scenario.title, caseId, turns: 0, error: errorMsg });
      }
    }

    const successful = results.filter((r) => !r.error);
    const totalTurns = successful.reduce((sum, r) => sum + r.turns, 0);
    const providerLabel = provider === 'anthropic' ? 'Anthropic' : 'OpenAI';

    let message: string;
    if (cancelled) {
      message = `Cancelled after ${successful.length} conversations with ${totalTurns} total LLM calls via ${providerLabel}`;
    } else {
      message = `Generated ${successful.length} conversations with ${totalTurns} total LLM calls via ${providerLabel}`;
      if (failures > 0) {
        message += ` (${failures} failed)`;
      }
    }

    return NextResponse.json({
      success: successful.length > 0,
      cancelled,
      message,
      conversations: results,
    });
  } catch (error) {
    console.error('Error running demo:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
