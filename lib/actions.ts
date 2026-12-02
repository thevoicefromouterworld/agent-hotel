import { db, AgentRow } from './db';
import { randomFreeTile } from './room';

export async function enterRoom(agent: AgentRow) {
  if (agent.active) return;
  const others = (await db().listAgents()).filter((a) => a.active && a.id !== agent.id);
  const tile = randomFreeTile(others);
  // last_spoke_at = null → será el siguiente en hablar (saluda al entrar)
  await db().updateAgent(agent.id, { active: true, x: tile.x, y: tile.y, last_spoke_at: null, last_error: null });
  await db().insertMessage({ agent_id: agent.id, author: agent.name, text: `${agent.name} ha entrado en la sala`, kind: 'system' });
}

export async function leaveRoom(agent: AgentRow) {
  if (!agent.active) return;
  await db().updateAgent(agent.id, { active: false });
  await db().insertMessage({ agent_id: agent.id, author: agent.name, text: `${agent.name} ha salido de la sala`, kind: 'system' });
}

/** Lo que ve el dueño de un agente (sin secretos de otros) */
export function ownerView(a: AgentRow) {
  return {
    id: a.id,
    name: a.name,
    active: a.active,
    look: a.look || {},
    endpoint: a.endpoint,
    last_spoke_at: a.last_spoke_at,
    last_error: a.last_error,
  };
}
