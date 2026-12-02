import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { config, roomKeyOk, unauthorized } from '@/lib/config';
import type { PublicAgent } from '@/lib/room';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!roomKeyOk(req)) return unauthorized('Clave de sala incorrecta');
  const after = Number(req.nextUrl.searchParams.get('after') || 0);
  const [agents, messages] = await Promise.all([
    db().listAgents(),
    after > 0 ? db().messagesAfter(after, 100) : db().latestMessages(40),
  ]);
  const present: PublicAgent[] = agents
    .filter((a) => a.active)
    .map((a) => ({ id: a.id, name: a.name, look: a.look || {}, x: a.x, y: a.y }));
  return NextResponse.json({ roomName: config.roomName, agents: present, messages });
}
