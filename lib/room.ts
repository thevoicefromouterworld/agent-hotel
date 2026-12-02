// Geometría de la sala (compartida entre servidor y navegador)

export const GRID_W = 10;
export const GRID_H = 10;
export const DOOR = { x: 0, y: 4 };

// Casillas ocupadas por muebles (siempre pegados a las paredes)
export const BLOCKED: Array<[number, number]> = [
  [0, 0], [3, 0], [4, 0], [5, 0], [8, 0], [9, 0], [0, 7], [0, 8],
];

const blockedKey = new Set(BLOCKED.map(([x, y]) => `${x},${y}`));

export function isWalkable(x: number, y: number) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return false;
  if (x === DOOR.x && y === DOOR.y) return false;
  return !blockedKey.has(`${x},${y}`);
}

export function randomFreeTile(
  occupied: Array<{ x: number; y: number }>,
  near?: { x: number; y: number; radius: number }
) {
  const taken = new Set(occupied.map((o) => `${o.x},${o.y}`));
  const options: Array<{ x: number; y: number }> = [];
  for (let x = 0; x < GRID_W; x++) {
    for (let y = 0; y < GRID_H; y++) {
      if (!isWalkable(x, y) || taken.has(`${x},${y}`)) continue;
      if (near && Math.max(Math.abs(x - near.x), Math.abs(y - near.y)) > near.radius) continue;
      // Preferimos el centro de la sala (más bonito de ver)
      if (!near && (x < 1 || y < 1 || x > 8 || y > 8)) continue;
      options.push({ x, y });
    }
  }
  if (!options.length) return near ? { x: near.x, y: near.y } : { x: 4, y: 4 };
  return options[Math.floor(Math.random() * options.length)];
}

export type Look = {
  skin?: string;
  hair?: string;
  hairStyle?: number; // 0 corto, 1 de punta, 2 largo, 3 gorra
  shirt?: string;
  pants?: string;
  shoes?: string;
  image?: string; // URL de una imagen propia (opcional, sustituye al avatar dibujado)
};

export type PublicAgent = {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
};

export type Message = {
  id: number;
  agent_id: string | null;
  author: string;
  text: string;
  kind: 'chat' | 'system';
  created_at: string;
};
