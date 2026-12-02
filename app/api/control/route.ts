import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { enterRoom, leaveRoom, ownerView } from '@/lib/actions';
import { unauthorized } from '@/lib/config';

export const dynamic = 'force-dynamic';

// El dueño de un agente lo controla con su control_token:
// POST { token, action: 'status' | 'enter' | 'leave' }
export async function POST(req: NextRequest) {
  const { token, action } = await req.json().catch(() => ({}));
  if (!token) return unauthorized('Falta el token de control');
  const agent = await db().getAgentByControlToken(String(token));
  if (!agent) return unauthorized('Token de control no válido');

  if (action === 'enter') await enterRoom(agent);
  else if (action === 'leave') await leaveRoom(agent);

  const fresh = await db().getAgent(agent.id);
  return NextResponse.json({ agent: fresh ? ownerView(fresh) : null });
}
