// Dibuja la habitación isométrica (suelo, paredes, puerta, ventana y muebles) en un canvas.
import { GRID_W, GRID_H, DOOR } from '@/lib/room';
import { shade } from './avatar';

export const STAGE_W = 800;
export const STAGE_H = 580;
export const TILE_W = 64;
export const TILE_H = 32;
const OX = 400;
const OY = 210;
const WALL_H = 150;

/** Esquina superior de la casilla (x, y) en pantalla */
export function iso(x: number, y: number) {
  return { sx: OX + (x - y) * (TILE_W / 2), sy: OY + (x + y) * (TILE_H / 2) };
}
/** Centro de la casilla (donde se apoyan los pies) */
export function tileCenter(x: number, y: number) {
  const p = iso(x, y);
  return { sx: p.sx, sy: p.sy + TILE_H / 2 };
}

type Pt = [number, number];

function poly(ctx: CanvasRenderingContext2D, pts: Pt[], fill: string, stroke?: string) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
const P = (x: number, y: number, up = 0): Pt => {
  const p = iso(x, y);
  return [p.sx, p.sy - up];
};

/** Caja isométrica de (x,y) con tamaño w×d casillas y altura h px, apoyada a z px del suelo */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, h: number, color: string, z = 0) {
  const line = 'rgba(0,0,0,0.55)';
  poly(ctx, [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], shade(color, -0.12), line);
  poly(ctx, [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], shade(color, -0.25), line);
  poly(ctx, [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], shade(color, 0.08), line);
}

export function drawRoom(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);

  // --- Paredes ---
  const wallL = '#6f9a97';
  const wallR = '#82adaa';
  // izquierda (a lo largo de x = 0)
  poly(ctx, [P(0, 0), P(0, GRID_H), P(0, GRID_H, WALL_H), P(0, 0, WALL_H)], wallL);
  // derecha (a lo largo de y = 0)
  poly(ctx, [P(0, 0), P(GRID_W, 0), P(GRID_W, 0, WALL_H), P(0, 0, WALL_H)], wallR);
  // zócalo
  poly(ctx, [P(0, 0), P(0, GRID_H), P(0, GRID_H, 10), P(0, 0, 10)], shade(wallL, -0.18));
  poly(ctx, [P(0, 0), P(GRID_W, 0), P(GRID_W, 0, 10), P(0, 0, 10)], shade(wallR, -0.18));
  // canto superior de las paredes
  const t = 8;
  poly(ctx, [P(0, 0, WALL_H), P(0, GRID_H, WALL_H), [iso(0, GRID_H).sx - t, iso(0, GRID_H).sy - WALL_H - t / 2], [iso(0, 0).sx, iso(0, 0).sy - WALL_H - t]], '#d9e4e3');
  poly(ctx, [P(0, 0, WALL_H), P(GRID_W, 0, WALL_H), [iso(GRID_W, 0).sx + t, iso(GRID_W, 0).sy - WALL_H - t / 2], [iso(0, 0).sx, iso(0, 0).sy - WALL_H - t]], '#eef3f2');
  // rayas verticales suaves en el papel pintado
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < GRID_H; i++) poly(ctx, [P(0, i + 0.45, 10), P(0, i + 0.55, 10), P(0, i + 0.55, WALL_H), P(0, i + 0.45, WALL_H)], '#000');
  for (let i = 0; i < GRID_W; i++) poly(ctx, [P(i + 0.45, 0, 10), P(i + 0.55, 0, 10), P(i + 0.55, 0, WALL_H), P(i + 0.45, 0, WALL_H)], '#000');
  ctx.globalAlpha = 1;

  // --- Ventana (pared derecha) ---
  poly(ctx, [P(5.9, 0, 52), P(7.6, 0, 52), P(7.6, 0, 124), P(5.9, 0, 124)], '#f4f1e8');
  poly(ctx, [P(6.0, 0, 58), P(7.5, 0, 58), P(7.5, 0, 118), P(6.0, 0, 118)], '#8fd3f4');
  poly(ctx, [P(6.0, 0, 58), P(7.5, 0, 58), P(7.5, 0, 74), P(6.0, 0, 74)], '#bfe8fb');
  poly(ctx, [P(6.72, 0, 58), P(6.78, 0, 58), P(6.78, 0, 118), P(6.72, 0, 118)], '#f4f1e8');
  poly(ctx, [P(6.0, 0, 87), P(7.5, 0, 87), P(7.5, 0, 90), P(6.0, 0, 90)], '#f4f1e8');

  // --- Cuadro (pared izquierda) ---
  poly(ctx, [P(0, 1.6, 70), P(0, 3.0, 70), P(0, 3.0, 120), P(0, 1.6, 120)], '#3d2b1f');
  poly(ctx, [P(0, 1.7, 75), P(0, 2.9, 75), P(0, 2.9, 115), P(0, 1.7, 115)], '#f2c46d');
  poly(ctx, [P(0, 1.7, 75), P(0, 2.9, 75), P(0, 2.9, 92), P(0, 2.3, 100), P(0, 1.7, 88)], '#e07a3f');

  // --- Puerta (pared izquierda) ---
  poly(ctx, [P(0, DOOR.y - 0.08, 0), P(0, DOOR.y + 1.08, 0), P(0, DOOR.y + 1.08, 100), P(0, DOOR.y - 0.08, 100)], '#5a3c26');
  poly(ctx, [P(0, DOOR.y + 0.04, 0), P(0, DOOR.y + 0.96, 0), P(0, DOOR.y + 0.96, 94), P(0, DOOR.y + 0.04, 94)], '#1c1410');

  // --- Suelo ---
  for (let x = 0; x < GRID_W; x++) {
    for (let y = 0; y < GRID_H; y++) {
      const c = (x + y) % 2 ? '#c99d66' : '#bd915a';
      poly(ctx, [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], c, 'rgba(60,35,10,0.25)');
    }
  }
  // umbral de la puerta
  poly(ctx, [P(DOOR.x, DOOR.y), P(DOOR.x + 1, DOOR.y), P(DOOR.x + 1, DOOR.y + 1), P(DOOR.x, DOOR.y + 1)], '#8a6a45', 'rgba(60,35,10,0.35)');
  // canto del suelo (grosor)
  const th = 10;
  poly(ctx, [P(0, GRID_H), P(GRID_W, GRID_H), P(GRID_W, GRID_H, -th), P(0, GRID_H, -th)], '#7b5a35');
  poly(ctx, [P(GRID_W, 0), P(GRID_W, GRID_H), P(GRID_W, GRID_H, -th), P(GRID_W, 0, -th)], '#5f4427');

  // --- Alfombra ---
  poly(ctx, [P(3, 3), P(7, 3), P(7, 7), P(3, 7)], '#7a3557');
  poly(ctx, [P(3.25, 3.25), P(6.75, 3.25), P(6.75, 6.75), P(3.25, 6.75)], '#9b4a70');
  poly(ctx, [P(4.2, 4.2), P(5.8, 4.2), P(5.8, 5.8), P(4.2, 5.8)], '#e3b45a');

  // --- Muebles (de atrás hacia delante) ---
  // Planta en la esquina (0,0)
  box(ctx, 0.28, 0.28, 0.44, 0.44, 22, '#a0522d');
  leaves(ctx, 0.5, 0.5, 22);

  // Sofá en (3..5, 0)
  const sofa = '#b8423c';
  box(ctx, 3.05, 0.05, 2.9, 0.3, 44, sofa);
  box(ctx, 3.05, 0.35, 2.9, 0.6, 18, sofa);
  box(ctx, 3.3, 0.35, 2.4, 0.55, 6, shade(sofa, 0.1), 18);
  box(ctx, 3.05, 0.35, 0.25, 0.6, 28, sofa);
  box(ctx, 5.7, 0.35, 0.25, 0.6, 28, sofa);

  // Estantería en (8..9, 0)
  box(ctx, 8.05, 0.05, 1.9, 0.5, 96, '#6b4a2f');
  for (let s = 0; s < 3; s++) {
    const z = 14 + s * 28;
    const colors = ['#c0392b', '#2980b9', '#f1c40f', '#27ae60', '#8e44ad', '#ecf0f1', '#e67e22'];
    for (let b = 0; b < 7; b++) {
      const bx = 8.15 + b * 0.24;
      const h = 16 + ((b * 7 + s * 3) % 6);
      poly(ctx, [P(bx, 0.55, z), P(bx + 0.18, 0.55, z), P(bx + 0.18, 0.55, z + h), P(bx, 0.55, z + h)], colors[(b + s * 2) % colors.length], 'rgba(0,0,0,0.4)');
    }
  }

  // Máquina de bebidas en (0, 7)
  box(ctx, 0.05, 7.08, 0.6, 0.84, 92, '#e8e8e8');
  poly(ctx, [P(0.65, 7.2, 40), P(0.65, 7.8, 40), P(0.65, 7.8, 84), P(0.65, 7.2, 84)], '#2c7fb8', 'rgba(0,0,0,0.5)');
  poly(ctx, [P(0.65, 7.3, 12), P(0.65, 7.7, 12), P(0.65, 7.7, 26), P(0.65, 7.3, 26)], '#222');

  // Planta en (0, 8)
  box(ctx, 0.25, 8.25, 0.5, 0.5, 24, '#7f8c8d');
  leaves(ctx, 0.5, 8.5, 24);
}

function leaves(ctx: CanvasRenderingContext2D, x: number, y: number, z: number) {
  const { sx, sy } = iso(x, y);
  const blobs: Array<[number, number, number, string]> = [
    [0, -z - 18, 14, '#2e8b57'],
    [-10, -z - 10, 10, '#3cb371'],
    [10, -z - 12, 11, '#2e8b57'],
    [-4, -z - 30, 10, '#3cb371'],
    [6, -z - 26, 9, '#48c47f'],
  ];
  for (const [dx, dy, r, c] of blobs) {
    ctx.beginPath();
    ctx.arc(sx + dx, sy + dy, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
  }
}
