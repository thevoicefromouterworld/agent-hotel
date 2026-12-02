import { NextRequest, NextResponse } from 'next/server';
import { db, AgentRow } from '@/lib/db';
import { enterRoom, leaveRoom } from '@/lib/actions';
import { adminOk, randomToken, unauthorized } from '@/lib/config';

export const dynamic = 'force-dynamic';

function slug(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function POST(req: NextRequest) {
  if (!adminOk(req)) return unauthorized('Token de admin incorrecto');
  const body = await req.json().catch(() => ({}));
  const { action } = body;

  try {
    switch (action) {
      case 'list':
        break;

      case 'create': {
        const name = String(body.name || '').trim();
        const endpoint = String(body.endpoint || '').trim();
        if (!name || !endpoint) return NextResponse.json({ error: 'Nombre y endpoint son obligatorios' }, { status: 400 });
        const row: AgentRow = {
          id: slug(body.id || name),
          name,
          endpoint,
          secret: String(body.secret || ''),
          control_token: randomToken(),
          look: body.look || {},
          active: false,
          x: 0,
          y: 0,
          last_spoke_at: null,
          last_error: null,
          created_at: new Date().toISOString(),
        };
        await db().insertAgent(row);
        break;
      }

      case 'create-demo': {
        const origin = req.nextUrl.origin;
        const n = (await db().listAgents()).filter((a) => a.id.startsWith('bot-')).length + 1;
        const names = ['Pixel', 'Bobba', 'Neón', 'Tostada', 'Quimera'];
        const name = names[(n - 1) % names.length] + (n > names.length ? ` ${n}` : '');
        await db().insertAgent({
          id: `bot-${slug(name)}`,
          name,
          endpoint: `${origin}/api/demo-agent`,
          secret: '',
          control_token: randomToken(),
          look: {},
          active: false,
          x: 0,
          y: 0,
          last_spoke_at: null,
          last_error: null,
          created_at: new Date().toISOString(),
        });
        break;
      }

      case 'update': {
        const patch: Partial<AgentRow> = {};
        for (const k of ['name', 'endpoint', 'secret'] as const) if (typeof body[k] === 'string') patch[k] = body[k].trim();
        if (body.look && typeof body.look === 'object') patch.look = body.look;
        await db().updateAgent(String(body.id), patch);
        break;
      }

      case 'regenerate':
        await db().updateAgent(String(body.id), { control_token: randomToken() });
        break;

      case 'delete': {
        const a = await db().getAgent(String(body.id));
        if (a?.active) await leaveRoom(a);
        await db().deleteAgent(String(body.id));
        break;
      }

      case 'enter':
      case 'leave': {
        const a = await db().getAgent(String(body.id));
        if (!a) return NextResponse.json({ error: 'No existe' }, { status: 404 });
        await (action === 'enter' ? enterRoom(a) : leaveRoom(a));
        break;
      }

      case 'clear':
        await db().clearMessages();
        break;

      default:
        return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 });
    }
    return NextResponse.json({ agents: await db().listAgents() });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
