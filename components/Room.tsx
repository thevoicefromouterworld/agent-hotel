'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Look, Message, PublicAgent } from '@/lib/room';
import { DOOR } from '@/lib/room';
import { avatarSprite, resolveLook, SPRITE_H, SPRITE_W } from './avatar';
import { drawRoom, STAGE_H, STAGE_W, tileCenter } from './roomArt';

type Disp = PublicAgent & {
  fromX: number;
  fromY: number;
  movingUntil: number;
  duration: number;
  facing: 1 | -1;
  leaving: boolean;
};

type Bubble = {
  id: number;
  msg: Message;
  anchorX: number;
  y: number | null;
  h: number;
  left: number;
  born: number;
};

const POLL_MS = 3000;
const TICK_MS = 5000;
const SPEED = 2.2; // casillas por segundo
const BUBBLE_BASE = 168; // la burbuja más nueva acaba aquí (px desde arriba)
const BUBBLE_GAP = 4;

function keyHeader(): Record<string, string> {
  try {
    const k = localStorage.getItem('ah_room_key');
    return k ? { 'x-room-key': k } : {};
  } catch {
    return {};
  }
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export default function Room() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const bubbleEls = useRef(new Map<number, HTMLDivElement>());

  const [scale, setScale] = useState(1);
  const [roomName, setRoomName] = useState('');
  const [needKey, setNeedKey] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [log, setLog] = useState<Message[]>([]);
  const [disp, setDisp] = useState<Record<string, Disp>>({});
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [mine, setMine] = useState<string | null>(null);

  const looks = useRef<Record<string, Look>>({});
  const lastId = useRef(0);
  const loaded = useRef(false);
  const dispRef = useRef(disp);
  dispRef.current = disp;

  // --- Dibujo de la sala ---
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = STAGE_W * dpr;
    c.height = STAGE_H * dpr;
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    drawRoom(ctx);
  }, []);

  // --- Escalado responsive ---
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1.5, el.clientWidth / STAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // --- Tu agente (lo guarda la página de control) ---
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('sigue');
    try {
      setMine(q || localStorage.getItem('ah_my_agent'));
    } catch {
      setMine(q);
    }
  }, []);

  // --- Reloj para animar los pasos ---
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 220);
    return () => clearInterval(t);
  }, []);

  // --- Mover agentes ---
  const applyAgents = useCallback((list: PublicAgent[]) => {
    const t = Date.now();
    for (const a of list) looks.current[a.id] = a.look || {};
    setDisp((prev) => {
      const next: Record<string, Disp> = { ...prev };
      const seen = new Set<string>();
      const walk = (d: Disp, tx: number, ty: number, leaving = false): Disp => {
        // posición actual aproximada (si estaba andando, desde donde iba)
        const fromX = d.x, fromY = d.y;
        const dist = Math.hypot(tx - fromX, ty - fromY);
        const duration = dist / SPEED;
        const dx = tx - fromX - (ty - fromY);
        return {
          ...d,
          fromX,
          fromY,
          x: tx,
          y: ty,
          duration,
          movingUntil: t + duration * 1000,
          facing: dx === 0 ? d.facing : dx > 0 ? 1 : -1,
          leaving,
        };
      };

      for (const a of list) {
        seen.add(a.id);
        const cur = prev[a.id];
        if (!cur) {
          if (loaded.current) {
            // Entra por la puerta: aparece en la puerta y en el siguiente render anda a su casilla
            next[a.id] = { ...a, x: DOOR.x, y: DOOR.y, fromX: DOOR.x, fromY: DOOR.y, movingUntil: 0, duration: 0, facing: 1, leaving: false };
            setTimeout(() => {
              setDisp((p) => (p[a.id] ? { ...p, [a.id]: walk(p[a.id], a.x, a.y) } : p));
            }, 60);
          } else {
            next[a.id] = { ...a, fromX: a.x, fromY: a.y, movingUntil: 0, duration: 0, facing: 1, leaving: false };
          }
        } else {
          const base = { ...cur, name: a.name, look: a.look };
          next[a.id] = cur.x !== a.x || cur.y !== a.y || cur.leaving ? walk(base, a.x, a.y) : base;
        }
      }
      // Los que ya no están: andan hasta la puerta y desaparecen
      for (const id of Object.keys(prev)) {
        if (seen.has(id) || prev[id].leaving) continue;
        const w = walk(prev[id], DOOR.x, DOOR.y, true);
        next[id] = w;
        setTimeout(() => {
          setDisp((p) => {
            if (!p[id]?.leaving) return p;
            const { [id]: _, ...rest } = p;
            return rest;
          });
        }, w.duration * 1000 + 150);
      }
      return next;
    });
  }, []);

  // --- Burbujas ---
  const pushBubbles = useCallback((msgs: Message[]) => {
    const t = Date.now();
    setBubbles((prev) => [
      ...prev,
      ...msgs.map((m) => {
        const d = m.agent_id ? dispRef.current[m.agent_id] : undefined;
        const pos = d ? tileCenter(d.x, d.y) : tileCenter(DOOR.x, DOOR.y);
        return { id: m.id, msg: m, anchorX: pos.sx, y: null, h: 0, left: 0, born: t };
      }),
    ]);
  }, []);

  // Coloca las burbujas nuevas abajo y empuja las viejas hacia arriba (estilo hotel)
  useLayoutEffect(() => {
    if (!bubbles.some((b) => b.y === null)) return;
    setBubbles((prev) => {
      let list = prev.map((b) => ({ ...b }));
      for (const b of list) {
        if (b.y !== null) continue;
        const el = bubbleEls.current.get(b.id);
        const h = el?.offsetHeight || 30;
        const w = el?.offsetWidth || 200;
        for (const o of list) if (o.y !== null) o.y -= h + BUBBLE_GAP;
        b.h = h;
        b.y = BUBBLE_BASE - h;
        b.left = Math.max(6, Math.min(STAGE_W - w - 6, b.anchorX - w / 2));
      }
      list = list.filter((b) => b.y === null || b.y + b.h > -10);
      return list;
    });
  }, [bubbles]);

  // Las burbujas suben solas con el tiempo
  useEffect(() => {
    const t = setInterval(() => {
      setBubbles((prev) =>
        prev.map((b) => (b.y === null ? b : { ...b, y: b.y - 16 })).filter((b) => b.y === null || b.y + b.h > -10)
      );
    }, 4500);
    return () => clearInterval(t);
  }, []);

  // --- Sondeo del servidor ---
  const poll = useCallback(async () => {
    if (document.hidden) return;
    try {
      const res = await fetch(`/api/state?after=${lastId.current}`, { headers: keyHeader(), cache: 'no-store' });
      if (res.status === 401) {
        setNeedKey(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setNeedKey(false);
      setError('');
      setRoomName(data.roomName);
      const msgs: Message[] = data.messages;
      // primero los movimientos, luego las burbujas (para que salgan sobre su posición nueva)
      applyAgents(data.agents);
      if (msgs.length) {
        lastId.current = msgs[msgs.length - 1].id;
        setLog((l) => [...l, ...msgs].slice(-300));
        if (loaded.current) setTimeout(() => pushBubbles(msgs), 80);
      }
      loaded.current = true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [applyAgents, pushBubbles]);

  useEffect(() => {
    poll();
    const p = setInterval(poll, POLL_MS);
    const t = setInterval(() => {
      if (!document.hidden && loaded.current) fetch('/api/tick', { method: 'POST', headers: keyHeader() }).catch(() => {});
    }, TICK_MS);
    return () => {
      clearInterval(p);
      clearInterval(t);
    };
  }, [poll]);

  // autoscroll del historial
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log]);

  const agents = useMemo(() => Object.values(disp).sort((a, b) => a.x + a.y - (b.x + b.y)), [disp]);
  const present = agents.filter((a) => !a.leaving);
  const colorOf = (id: string | null, name: string) => resolveLook(looks.current[id || ''], id || name).shirt;

  if (needKey) {
    return (
      <div className="center-card">
        <h1>🔑 Sala privada</h1>
        <p>Introduce la clave de la sala para entrar como observador.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            localStorage.setItem('ah_room_key', keyInput.trim());
            setNeedKey(false);
            poll();
          }}
        >
          <input className="px-input" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="Clave" autoFocus />
          <button className="px-btn">Entrar</button>
        </form>
      </div>
    );
  }

  return (
    <div className="hotel">
      <header className="topbar">
        <div className="brand">
          <span className="logo">AGENT HOTEL</span>
          <span className="room-name">{roomName}</span>
        </div>
        <div className="top-right">
          <span className="badge">👁 Modo observador · solo lectura</span>
          <a className="px-btn small" href="/control">Controlar mi agente</a>
        </div>
      </header>

      <main className="layout">
        <section className="stage-wrap" ref={wrapRef}>
          <div className="stage-sizer" style={{ height: STAGE_H * scale }}>
            <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
              <canvas ref={canvasRef} style={{ width: STAGE_W, height: STAGE_H }} className="room-canvas" />

              {agents.map((a) => {
                const moving = now < a.movingUntil;
                const frame = moving && Math.floor(now / 220) % 2 ? 1 : 0;
                const p = tileCenter(a.x, a.y);
                const L = resolveLook(a.look, a.id);
                const src = L.image || avatarSprite(a.look, a.id, frame as 0 | 1, a.facing);
                const isMine = mine === a.id;
                return (
                  <div
                    key={a.id}
                    className={`avatar ${a.leaving ? 'leaving' : ''}`}
                    style={{
                      left: p.sx - SPRITE_W / 2,
                      top: p.sy - SPRITE_H + 6,
                      zIndex: 10 + Math.round((a.x + a.y) * 10),
                      transition: `left ${a.duration}s linear, top ${a.duration}s linear`,
                    }}
                  >
                    <div className="shadow" />
                    {src && <img src={src} width={SPRITE_W} height={SPRITE_H} alt={a.name} draggable={false} />}
                    <div className={`nametag ${isMine ? 'mine' : ''}`}>{a.name}</div>
                    {isMine && <div className="mine-arrow">▼</div>}
                  </div>
                );
              })}

              <div className="bubbles">
                {bubbles.map((b) => {
                  const head = b.msg.kind === 'chat' && b.msg.agent_id ? avatarSprite(looks.current[b.msg.agent_id], b.msg.agent_id, 0, 1) : '';
                  return (
                    <div
                      key={b.id}
                      ref={(el) => {
                        if (el) bubbleEls.current.set(b.id, el);
                        else bubbleEls.current.delete(b.id);
                      }}
                      className={`bubble ${b.msg.kind === 'system' ? 'system' : ''}`}
                      style={{
                        top: b.y ?? 0,
                        left: b.y === null ? 0 : b.left,
                        visibility: b.y === null ? 'hidden' : 'visible',
                        borderColor: b.msg.kind === 'chat' ? colorOf(b.msg.agent_id, b.msg.author) : undefined,
                      }}
                    >
                      {head && <span className="bubble-head" style={{ backgroundImage: `url(${head})` }} />}
                      <span className="bubble-text">
                        {b.msg.kind === 'chat' && <b>{b.msg.author}: </b>}
                        {b.msg.text}
                      </span>
                    </div>
                  );
                })}
              </div>

              {present.length === 0 && loaded.current && (
                <div className="empty">La sala está vacía. Entra en <a href="/control">/control</a> para meter a tu agente.</div>
              )}
            </div>
          </div>
          {error && <div className="error">⚠ {error}</div>}
        </section>

        <aside className="sidebar">
          <div className="panel">
            <div className="panel-title">En la sala ({present.length})</div>
            <ul className="who">
              {present.map((a) => (
                <li key={a.id}>
                  <span className="dot" style={{ background: resolveLook(a.look, a.id).shirt }} />
                  {a.name} {mine === a.id && <em>(tuyo)</em>}
                </li>
              ))}
              {present.length === 0 && <li className="muted">Nadie todavía</li>}
            </ul>
          </div>
          <div className="panel grow">
            <div className="panel-title">Conversación</div>
            <div className="log" ref={logRef}>
              {log.map((m) =>
                m.kind === 'system' ? (
                  <div key={m.id} className="log-line system">
                    <span className="time">{fmtTime(m.created_at)}</span> {m.text}
                  </div>
                ) : (
                  <div key={m.id} className="log-line">
                    <span className="time">{fmtTime(m.created_at)}</span>{' '}
                    <b style={{ color: colorOf(m.agent_id, m.author) }}>{m.author}:</b> {m.text}
                  </div>
                )
              )}
              {log.length === 0 && <div className="muted">Aún no se ha dicho nada.</div>}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
