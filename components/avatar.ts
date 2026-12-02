// Avatares pixel-art isométricos dibujados por código (originales).
import type { Look } from '@/lib/room';

const SKINS = ['#f3cfae', '#e3b086', '#c98b55', '#8d5a34', '#ffe0bf'];
const HAIRS = ['#2b1d14', '#5a3a1e', '#d8b24a', '#a8401f', '#1c1c1c', '#e6e6e6', '#6b4bb5'];
const SHIRTS = ['#3b7fc4', '#c43b3b', '#2fae63', '#e09a2c', '#8e44ad', '#16a085', '#ef5f92', '#4b4b4b'];
const PANTS = ['#2c3e50', '#3a3a3a', '#1f4e79', '#5d4037'];
const SHOES = ['#141414', '#5d4037', '#ececec'];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function resolveLook(look: Look | undefined, seed: string): Required<Omit<Look, 'image'>> & { image?: string } {
  const h = hash(seed);
  const p = <T,>(arr: T[], shift: number) => arr[(h >>> shift) % arr.length];
  return {
    skin: look?.skin || p(SKINS, 0),
    hair: look?.hair || p(HAIRS, 3),
    hairStyle: look?.hairStyle ?? (h >>> 6) % 4,
    shirt: look?.shirt || p(SHIRTS, 9),
    pants: look?.pants || p(PANTS, 13),
    shoes: look?.shoes || p(SHOES, 17),
    image: look?.image,
  };
}

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const SPRITE_W = 44;
export const SPRITE_H = 80;
const S = 2; // tamaño de cada "píxel"
const OUTLINE = '#161616';

type R = [number, number, number, number, string];

const cache = new Map<string, string>();

/** Devuelve un dataURL del avatar. frame 0 = quieto, 1 = paso. facing 1 = derecha, -1 = izquierda */
export function avatarSprite(look: Look | undefined, seed: string, frame: 0 | 1, facing: 1 | -1) {
  const L = resolveLook(look, seed);
  const key = JSON.stringify([L, frame, facing]);
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';

  const c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (facing === -1) {
    ctx.translate(SPRITE_W, 0);
    ctx.scale(-1, 1);
  }

  const walk = frame === 1;
  const legL: R = walk ? [6, 28, 3, 7, L.pants] : [7, 28, 3, 8, L.pants];
  const legR: R = walk ? [13, 28, 3, 8, L.pants] : [12, 28, 3, 8, L.pants];
  const armY = walk ? 18 : 19;

  const parts: R[] = [
    legL,
    legR,
    [legL[0], legL[1] + legL[3], 4, 2, L.shoes],
    [legR[0], legR[1] + legR[3], 4, 2, L.shoes],
    [4, armY + (walk ? 1 : 0), 2, 8, L.shirt],
    [16, armY - (walk ? 0 : 0), 2, 8, L.shirt],
    [6, 18, 10, 11, L.shirt],
    [10, 16, 2, 2, L.skin],
    [5, 5, 12, 11, L.skin],
  ];

  // Pelo
  const hair: R[] = [];
  const st = L.hairStyle % 4;
  if (st === 0 || st === 1) {
    hair.push([5, 3, 12, 4, L.hair], [5, 7, 2, 4, L.hair], [15, 7, 2, 2, L.hair]);
    if (st === 1) hair.push([6, 1, 2, 2, L.hair], [10, 0, 2, 3, L.hair], [14, 1, 2, 2, L.hair]);
  } else if (st === 2) {
    hair.push([5, 3, 12, 4, L.hair], [4, 5, 2, 13, L.hair], [16, 5, 2, 11, L.hair]);
  } else {
    hair.push([5, 6, 2, 4, L.hair], [4, 2, 14, 4, shade(L.shirt, -0.15)], [13, 5, 7, 2, shade(L.shirt, -0.25)]);
  }
  parts.push(...hair);

  const px = (r: R, outline = false) => {
    const [x, y, w, h, col] = r;
    ctx.fillStyle = outline ? OUTLINE : col;
    if (outline) ctx.fillRect((x - 1) * S, (y - 1) * S, (w + 2) * S, (h + 2) * S);
    else ctx.fillRect(x * S, y * S, w * S, h * S);
  };

  parts.forEach((p) => px(p, true));
  parts.forEach((p) => px(p));

  // Detalles y sombreado
  const details: R[] = [
    [13, 18, 3, 11, shade(L.shirt, -0.12)], // sombra del torso
    [6, 28, 10, 1, shade(L.shirt, -0.25)], // bajo de la camiseta
    [17, armY, 1, 8, shade(L.shirt, -0.2)],
    [4, armY + (walk ? 1 : 0) + 8, 2, 2, L.skin], // manos
    [16, armY + 8, 2, 2, L.skin],
    [15, 9, 2, 6, shade(L.skin, -0.08)], // sombra de la cara
    [11, 10, 1, 2, '#1b1b1b'], // ojos
    [14, 10, 1, 2, '#1b1b1b'],
    [12, 13, 2, 1, shade(L.skin, -0.25)], // boca
    [6, 4, 3, 1, shade(L.hair, 0.15)], // brillo del pelo
  ];
  if (st === 2) details.push([4, 5, 2, 13, L.hair]);
  details.forEach((d) => px(d));

  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
