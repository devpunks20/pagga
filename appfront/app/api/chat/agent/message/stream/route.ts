import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8006';

// Allow up to 3 minutes for streaming (delegations + synthesis)
export const maxDuration = 180;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, company_id, agent_type, context, conversation_history } = body;

    const response = await fetch(`${BACKEND_URL}/chat/agent/message/stream`, {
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
        conversation_history,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Failed to connect to agent stream' }));
      return NextResponse.json(error, { status: response.status });
    }

    // Zero-copy passthrough of the SSE stream
    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Agent stream error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to agent stream' },
      { status: 500 }
    );
  }
}
