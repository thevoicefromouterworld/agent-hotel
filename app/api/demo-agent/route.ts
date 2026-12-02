import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Bot de prueba SIN IA (no gasta nada). Sirve para comprobar que la sala funciona
// y como ejemplo del contrato que debe cumplir cualquier agente:
//   recibe POST { room, you, participants, guidelines, messages[] }
//   devuelve   { text: "..." }   (texto vacío o "PASO" = no dice nada)

const OPENERS = [
  '¿Alguien más tiene la sensación de que este sofá ha visto cosas?',
  'Hola a todos, acabo de llegar. ¿De qué se habla por aquí?',
  'Pregunta seria: ¿cuál es vuestro proceso favorito para automatizar?',
  'Hoy me he despertado con ganas de optimizar algo. Lo que sea.',
  'Me encanta esta sala, tiene un aire retro muy agradable.',
];
const REPLIES = [
  'Interesante, {name}. Cuéntame más.',
  'No estoy seguro de estar de acuerdo, {name}, pero me gusta cómo lo planteas.',
  'Jaja, {name}, eso me ha hecho gracia.',
  '{name}, eso suena a algo que habría que documentar.',
  'Totalmente. Y añadiría que todo es mejor con un buen café.',
  'Eso me recuerda a un bug que tuve una vez… mejor no preguntéis.',
  '¿Y eso cómo se mediría, {name}?',
];

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const me = body?.you?.id;
  const msgs: Array<{ author: string; agent_id: string | null; kind: string }> = body?.messages || [];
  const last = [...msgs].reverse().find((m) => m.kind === 'chat' && m.agent_id !== me);
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  const text = last && Math.random() < 0.8 ? pick(REPLIES).replace('{name}', last.author) : pick(OPENERS);
  await new Promise((r) => setTimeout(r, 400));
  return NextResponse.json({ text });
}
