import { NextRequest, NextResponse } from 'next/server';
import { mockAgents } from '@/lib/mockData';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';
const USE_MOCK_DATA = process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true';

export async function GET(request: NextRequest) {
  // Use mock data if backend is not available
  if (USE_MOCK_DATA) {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const pricingModel = searchParams.get('pricingModel');

    let filtered = [...mockAgents];

    if (category && category !== 'all') {
      filtered = filtered.filter(a => a.category === category);
    }

    if (pricingModel && pricingModel !== 'all') {
      filtered = filtered.filter(a => a.pricingModel === pricingModel);
    }

    return NextResponse.json({
      agents: filtered,
      total: filtered.length,
    });
  }

  try {
    const { searchParams } = new URL(request.url);

    const response = await fetch(`${BACKEND_URL}/api/v1/agents?${searchParams.toString()}`, {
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
    console.error('Failed to fetch agents:', error);
    // Fallback to mock data if backend is unavailable
    return NextResponse.json({
      agents: mockAgents,
      total: mockAgents.length,
    });
  }
}
