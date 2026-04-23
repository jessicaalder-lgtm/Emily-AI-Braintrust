import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    openai: {
      model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
      configured: !!process.env.OPENAI_API_KEY,
    },
    anthropic: {
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
      configured: !!process.env.ANTHROPIC_API_KEY,
    },
  });
}
