import { NextRequest, NextResponse } from 'next/server';
import { jobStore } from '@/lib/jobs';

export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get('ids') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const items = jobStore.list(ids);
  return NextResponse.json({ items });
}
