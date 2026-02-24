import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createCompletion } from '@/lib/ai/completion';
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
  const shuffled = [...SCENARIOS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

const runDemoConversation = tracedWithSpan(
  'demo-conversation',
  async (
    span,
    scenario: Scenario,
    config: ReturnType<typeof getEmilyConfig>,
    caseId: string
  ) => {
    if (span) {
      span.log({
        input: { title: scenario.title, caseId, turnCount: scenario.messages.length },
        metadata: { case_id: caseId },
        tags: ['demo'],
      });
    }

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: config.systemPrompt },
    ];

    for (const userMessage of scenario.messages) {
      messages.push({ role: 'user', content: userMessage });

      const response = await createCompletion(messages, config, caseId);

      messages.push({ role: 'assistant', content: response });
    }

    if (span) {
      span.log({
        output: { title: scenario.title, caseId, turns: scenario.messages.length },
      });
    }

    return { title: scenario.title, caseId, turns: scenario.messages.length };
  }
);

export async function POST() {
  try {
    const numConversations = 3 + Math.floor(Math.random() * 3); // 3 to 5
    const scenarios = pickRandomScenarios(numConversations);
    const config = getEmilyConfig();

    const results = [];

    // Run conversations sequentially to avoid rate limits
    for (const scenario of scenarios) {
      const caseId = randomUUID();
      const result = await runDemoConversation(scenario, config, caseId);
      results.push(result);
    }

    const totalTurns = results.reduce((sum, r) => sum + r.turns, 0);

    return NextResponse.json({
      success: true,
      message: `Generated ${results.length} conversations with ${totalTurns} total LLM calls`,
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
