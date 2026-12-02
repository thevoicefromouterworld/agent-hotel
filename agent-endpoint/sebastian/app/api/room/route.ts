// Sebastian (second-brain-app) → copiar a app/api/room/route.ts
import { NextResponse } from 'next/server';
import { handleRoom } from '../../../lib/hotel/agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { status, json } = await handleRoom(body, req.headers.get('authorization'));
  return NextResponse.json(json, { status });
}
