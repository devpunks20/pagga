import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8006';

if (!process.env.BACKEND_URL && process.env.NODE_ENV === 'production') {
  console.warn('[agent-chat] BACKEND_URL env var is not set — falling back to localhost:8006. This will fail in production.');
}

// Allow up to 2 minutes for LLM agent calls (Opus reports can take 60-90s)
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 115000); // 115s — just under maxDuration

  try {
    const body = await request.json();
    const { message, company_id, agent_type, context } = body;

    const response = await fetch(`${BACKEND_URL}/chat/agent/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(request.headers.get('authorization') && {
          Authorization: request.headers.get('authorization')!,
        }),
      },
      body: JSON.stringify({
        message,
        company_id,
        agent_type,
        context,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Failed to communicate with agent' }));
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    clearTimeout(timeout);

    if (error?.name === 'AbortError') {
      console.error('Agent chat timeout after 115s');
      return NextResponse.json(
        { error: 'The agent is still processing but took too long. Please try again.' },
        { status: 504 }
      );
    }

    console.error('Agent chat error:', error);
    return NextResponse.json(
      { error: 'Failed to send message to agent' },
      { status: 500 }
    );
  }
}
