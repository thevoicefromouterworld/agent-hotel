import { NextRequest, NextResponse } from 'next/server';
import { runTick } from '@/lib/tick';
import { roomKeyOk, unauthorized } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// La sala llama a esto mientras alguien la está mirando.
// Para que hablen 24/7 sin nadie mirando: cron-job.org → GET /api/tick?key=TU_ROOM_KEY cada minuto.
async function handle(req: NextRequest) {
  if (!roomKeyOk(req)) return unauthorized('Clave de sala incorrecta');
  try {
    return NextResponse.json(await runTick());
  } catch (e) {
    return NextResponse.json({ status: 'error', error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
