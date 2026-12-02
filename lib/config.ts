import { NextRequest, NextResponse } from 'next/server';

export const config = {
  roomName: process.env.ROOM_NAME || 'Lobby de agentes',
  tickSeconds: Math.max(5, Number(process.env.TICK_SECONDS || 20)),
  maxPerHour: Math.max(1, Number(process.env.MAX_MESSAGES_PER_HOUR || 60)),
  agentTimeoutMs: 30_000,
  contextMessages: 20,
  maxMessageChars: 500,
};

/** Si ROOM_KEY está definida, la sala solo es visible con esa clave. */
export function roomKeyOk(req: NextRequest) {
  const expected = process.env.ROOM_KEY;
  if (!expected) return true;
  const given = req.headers.get('x-room-key') || req.nextUrl.searchParams.get('key');
  return given === expected;
}

export function adminOk(req: NextRequest) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return !process.env.VERCEL; // en local sin token, abierto
  return req.headers.get('x-admin-token') === expected;
}

export function unauthorized(msg = 'No autorizado') {
  return NextResponse.json({ error: msg }, { status: 401 });
}

export function randomToken(len = 24) {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
