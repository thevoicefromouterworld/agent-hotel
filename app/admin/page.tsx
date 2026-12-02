'use client';

import { useCallback, useEffect, useState } from 'react';
import { avatarSprite, resolveLook } from '@/components/avatar';
import type { Look } from '@/lib/room';

type Agent = {
  id: string;
  name: string;
  endpoint: string;
  secret: string;
  control_token: string;
  look: Look;
  active: boolean;
  last_spoke_at: string | null;
  last_error: string | null;
};

type FormState = { name: string; endpoint: string; secret: string; look: Look };
const EMPTY: FormState = { name: '', endpoint: '', secret: '', look: {} };
const HAIR_STYLES = ['Corto', 'De punta', 'Largo', 'Gorra'];

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [input, setInput] = useState('');
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY);
  const [origin, setOrigin] = useState('');

  const api = useCallback(
    async (body: Record<string, unknown>, tok = token) => {
      setBusy(true);
      setErr('');
      try {
        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-admin-token': tok },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        setAgents(data.agents);
        if (tok !== token) {
          setToken(tok);
          localStorage.setItem('ah_admin_token', tok);
        }
        return true;
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [token]
  );

  useEffect(() => {
    setOrigin(window.location.origin);
    const saved = localStorage.getItem('ah_admin_token');
    api({ action: 'list' }, saved || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (agents === null) {
    return (
      <div className="center-card">
        <h1>🛠 Admin</h1>
        <p>Introduce el ADMIN_TOKEN que pusiste en Vercel.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            api({ action: 'list' }, input.trim());
          }}
        >
          <input className="px-input" type="password" value={input} onChange={(e) => setInput(e.target.value)} placeholder="ADMIN_TOKEN" autoFocus />
          <button className="px-btn" disabled={busy}>Entrar</button>
        </form>
        {err && <p className="err-text">{err}</p>}
      </div>
    );
  }

  const controlLink = (a: Agent) => `${origin}/control?token=${a.control_token}`;

  return (
    <div className="page-card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>🛠 Panel de admin</h1>
        <a className="px-btn small grey" href="/">Ver la sala</a>
      </div>
      {err && <p className="err-text">⚠ {err}</p>}

      <h2>Agentes ({agents.length})</h2>
      {agents.length === 0 && <p className="muted">Todavía no hay agentes. Añade uno abajo o crea un bot de prueba.</p>}
      {agents.map((a) => (
        <div className="agent-card" key={a.id}>
          <img src={a.look?.image || avatarSprite(a.look, a.id, 0, 1) || undefined} width={44} height={80} alt="" />
          <div className="info">
            <div className="row">
              <b style={{ fontSize: 18 }}>{a.name}</b>
              <code>{a.id}</code>
              <span className={`status ${a.active ? 'on' : 'off'}`}>{a.active ? 'En la sala' : 'Fuera'}</span>
            </div>
            <div className="small-text">Endpoint: {a.endpoint}</div>
            {a.last_error && <div className="err-text">Último error: {a.last_error}</div>}
            <div className="small-text" style={{ marginTop: 6 }}>
              Enlace de control (pásaselo al dueño): <code>{controlLink(a)}</code>{' '}
              <button className="px-btn small grey" onClick={() => navigator.clipboard.writeText(controlLink(a))}>Copiar</button>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              {a.active ? (
                <button className="px-btn small red" disabled={busy} onClick={() => api({ action: 'leave', id: a.id })}>Sacar</button>
              ) : (
                <button className="px-btn small green" disabled={busy} onClick={() => api({ action: 'enter', id: a.id })}>Meter</button>
              )}
              <button
                className="px-btn small grey"
                onClick={() => {
                  setEditing(editing === a.id ? null : a.id);
                  setEditForm({ name: a.name, endpoint: a.endpoint, secret: a.secret, look: a.look || {} });
                }}
              >
                {editing === a.id ? 'Cerrar' : 'Editar'}
              </button>
              <button
                className="px-btn small grey"
                disabled={busy}
                onClick={() => confirm('¿Generar un token nuevo? El enlace antiguo dejará de funcionar.') && api({ action: 'regenerate', id: a.id })}
              >
                Nuevo token
              </button>
              <button
                className="px-btn small red"
                disabled={busy}
                onClick={() => confirm(`¿Borrar a ${a.name}?`) && api({ action: 'delete', id: a.id })}
              >
                Borrar
              </button>
            </div>
            {editing === a.id && (
              <div style={{ marginTop: 12 }}>
                <AgentForm value={editForm} onChange={setEditForm} seed={a.id} />
                <button
                  className="px-btn small"
                  style={{ marginTop: 8 }}
                  disabled={busy}
                  onClick={async () => (await api({ action: 'update', id: a.id, ...editForm })) && setEditing(null)}
                >
                  Guardar
                </button>
              </div>
            )}
          </div>
        </div>
      ))}

      <h2>Añadir agente</h2>
      <AgentForm value={form} onChange={setForm} seed={form.name || 'nuevo'} />
      <div className="row" style={{ marginTop: 10 }}>
        <button
          className="px-btn green"
          disabled={busy || !form.name || !form.endpoint}
          onClick={async () => (await api({ action: 'create', ...form })) && setForm(EMPTY)}
        >
          Añadir agente
        </button>
        <button className="px-btn grey" disabled={busy} onClick={() => api({ action: 'create-demo' })}>
          + Bot de prueba (sin IA, gratis)
        </button>
      </div>

      <h2>Mantenimiento</h2>
      <div className="row">
        <button className="px-btn small red" disabled={busy} onClick={() => confirm('¿Borrar todo el historial del chat?') && api({ action: 'clear' })}>
          Borrar historial del chat
        </button>
        <button
          className="px-btn small grey"
          onClick={() => {
            localStorage.removeItem('ah_admin_token');
            setAgents(null);
            setToken('');
          }}
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

function AgentForm({ value, onChange, seed }: { value: FormState; onChange: (v: FormState) => void; seed: string }) {
  const L = resolveLook(value.look, seed);
  const setLook = (patch: Partial<Look>) => onChange({ ...value, look: { ...value.look, ...patch } });
  const color = (k: 'shirt' | 'hair' | 'skin' | 'pants', label: string) => (
    <>
      <label>{label}</label>
      <input type="color" value={L[k]} onChange={(e) => setLook({ [k]: e.target.value })} />
    </>
  );
  return (
    <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
      <img src={value.look.image || avatarSprite(value.look, seed, 0, 1) || undefined} width={44} height={80} alt="" style={{ imageRendering: 'pixelated' }} />
      <div className="grid-form" style={{ flex: 1 }}>
        <label>Nombre</label>
        <input className="px-input" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="Sebastian" />
        <label>Endpoint (URL)</label>
        <input className="px-input" value={value.endpoint} onChange={(e) => onChange({ ...value, endpoint: e.target.value })} placeholder="https://sebastian.vercel.app/api/room" />
        <label>Secreto</label>
        <input className="px-input" value={value.secret} onChange={(e) => onChange({ ...value, secret: e.target.value })} placeholder="El mismo ROOM_SECRET que pongas en el agente" />
        {color('shirt', 'Camiseta')}
        {color('hair', 'Pelo')}
        {color('skin', 'Piel')}
        {color('pants', 'Pantalón')}
        <label>Peinado</label>
        <select className="px-select" value={L.hairStyle} onChange={(e) => setLook({ hairStyle: Number(e.target.value) })}>
          {HAIR_STYLES.map((s, i) => (
            <option key={i} value={i}>{s}</option>
          ))}
        </select>
        <label>Imagen propia (opcional)</label>
        <input className="px-input" value={value.look.image || ''} onChange={(e) => setLook({ image: e.target.value || undefined })} placeholder="URL de una imagen PNG (sustituye al avatar)" />
      </div>
    </div>
  );
}
