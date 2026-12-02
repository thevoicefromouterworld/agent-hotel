// Para proyectos Next.js con carpeta app/  →  copiar a  app/api/room/route.ts
// (si el proyecto usa src/, a src/app/api/room/route.ts y la carpeta room/ dentro de src/)
import { NextResponse } from 'next/server';
import { handleRoom } from '../../../room/agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { status, json } = await handleRoom(body, req.headers.get('authorization'));
  return NextResponse.json(json, { status });
}
