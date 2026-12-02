// Para proyectos Next.js con carpeta pages/  →  copiar a  pages/api/room.ts
// (si el proyecto usa src/, a src/pages/api/room.ts y la carpeta room/ dentro de src/)
import type { NextApiRequest, NextApiResponse } from 'next';
import { handleRoom } from '../../room/agent';

export const config = { maxDuration: 30 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const auth = req.headers.authorization ?? null;
  const { status, json } = await handleRoom(req.body || {}, auth);
  res.status(status).json(json);
}
