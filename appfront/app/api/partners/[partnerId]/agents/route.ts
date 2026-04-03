import { NextRequest, NextResponse } from 'next/server';
import { mockAgents, mockConnectedAgents } from '@/lib/mockData';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';
const USE_MOCK_DATA = process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ partnerId: string }> }
) {
  const { partnerId } = await params;
  // Use mock data if backend is not available
  if (USE_MOCK_DATA) {
    const partnerIdNum = parseInt(partnerId);
    const connectedAgentIds = mockConnectedAgents[partnerIdNum as keyof typeof mockConnectedAgents] || [];

    const agents = connectedAgentIds.map((agentId: number) => {
      const agent = mockAgents.find(a => a.id === agentId);
      return {
        id: agentId,
        agentId: agentId,
        agentName: agent?.name,
        agentCategory: agent?.category,
        status: 'active',
        tasksCompleted: Math.floor(Math.random() * 100),
        tasksFailed: Math.floor(Math.random() * 5),
        connectedAt: new Date().toISOString(),
      };
    });

    return NextResponse.json({
      agents,
      total: agents.length,
    });
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/partners/${partnerId}/agents`, {
      headers: {
        'Content-Type': 'application/json',
        ...(request.headers.get('authorization') && {
          Authorization: request.headers.get('authorization')!,
        }),
      },
    });

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Failed to fetch partner agents:', error);
    // Fallback to mock data
    return NextResponse.json({
      agents: [],
      total: 0,
    });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ partnerId: string }> }
) {
  try {
    const { partnerId } = await params;
    const body = await request.json();

    const response = await fetch(`${BACKEND_URL}/api/v1/partners/${partnerId}/agents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(request.headers.get('authorization') && {
          Authorization: request.headers.get('authorization')!,
        }),
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Failed to connect agent:', error);
    return NextResponse.json(
      { error: 'Failed to connect agent' },
      { status: 500 }
    );
  }
}
