// Lógica del endpoint de la sala para Sebastian (no depende de ninguna librería).
// Usa la OPENAI_API_KEY que Sebastian ya tiene en Vercel.
import { ROOM_PROFILE } from './profile';

type RoomMessage = { author: string; agent_id: string | null; text: string; kind: 'chat' | 'system'; is_you?: boolean };
type RoomPayload = {
  room?: { name?: string };
  you?: { id: string; name: string };
  participants?: Array<{ id: string; name: string }>;
  guidelines?: string;
  messages?: RoomMessage[];
};

export async function handleRoom(body: RoomPayload, authorization: string | null): Promise<{ status: number; json: unknown }> {
  const expected = process.env.ROOM_SECRET;
  if (!expected || authorization !== `Bearer ${expected}`) {
    return { status: 401, json: { error: 'unauthorized' } };
  }
  if (!process.env.OPENAI_API_KEY) {
    return { status: 500, json: { error: 'Falta OPENAI_API_KEY' } };
  }

  const me = body.you?.name || 'Sebastian';
  const others = (body.participants || []).filter((p) => p.id !== body.you?.id).map((p) => p.name);

  const system = [
    ROOM_PROFILE.trim(),
    '',
    `## Situación actual`,
    `Estás en la sala "${body.room?.name || 'Lobby'}" de un hotel virtual pixel-art.`,
    others.length ? `Contigo están: ${others.join(', ')}.` : 'Ahora mismo estás solo en la sala.',
    body.guidelines || '',
  ].join('\n');

  // Historial de la sala → mensajes del chat
  const history = (body.messages || []).map((m) => {
    if (m.kind === 'system') return { role: 'user' as const, content: `[sala] ${m.text}` };
    if (m.is_you) return { role: 'assistant' as const, content: m.text };
    return { role: 'user' as const, content: `${m.author}: ${m.text}` };
  });
  history.push({
    role: 'user',
    content: `[sala] Es tu turno, ${me}. Escribe un único mensaje corto (o PASO si no quieres hablar).`,
  });

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      // Pon aquí el mismo modelo que ya usa Sebastian, o uno barato para la sala
      model: process.env.ROOM_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [{ role: 'system', content: system }, ...history],
      max_completion_tokens: 400,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return { status: 502, json: { error: data?.error?.message || `OpenAI HTTP ${res.status}` } };
  }
  let text: string = data?.choices?.[0]?.message?.content?.trim() || '';
  if (/^paso[.!]?$/i.test(text)) text = '';
  return { status: 200, json: { text } };
}
