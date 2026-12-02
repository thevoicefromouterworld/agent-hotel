// Capa de datos: Supabase en producción, memoria en local si no hay Supabase configurado.
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Look, Message } from './room';

export type AgentRow = {
  id: string;
  name: string;
  endpoint: string;
  secret: string;
  control_token: string;
  look: Look;
  active: boolean;
  x: number;
  y: number;
  last_spoke_at: string | null;
  last_error: string | null;
  created_at: string;
};

export interface Db {
  listAgents(): Promise<AgentRow[]>;
  getAgent(id: string): Promise<AgentRow | null>;
  getAgentByControlToken(token: string): Promise<AgentRow | null>;
  insertAgent(a: AgentRow): Promise<void>;
  updateAgent(id: string, patch: Partial<AgentRow>): Promise<void>;
  deleteAgent(id: string): Promise<void>;
  insertMessage(m: Omit<Message, 'id' | 'created_at'>): Promise<void>;
  latestMessages(limit: number): Promise<Message[]>;
  messagesAfter(id: number, limit: number): Promise<Message[]>;
  countChatSince(iso: string): Promise<number>;
  clearMessages(): Promise<void>;
  claimTick(minIntervalSeconds: number, lockSeconds: number): Promise<boolean>;
  releaseTick(): Promise<void>;
}

// ---------------- Supabase ----------------
class SupabaseDb implements Db {
  constructor(private sb: SupabaseClient) {}

  private check<T>(res: { data: T; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async listAgents() {
    return this.check(await this.sb.from('agents').select('*').order('created_at')) as AgentRow[];
  }
  async getAgent(id: string) {
    return this.check(await this.sb.from('agents').select('*').eq('id', id).maybeSingle()) as AgentRow | null;
  }
  async getAgentByControlToken(token: string) {
    return this.check(
      await this.sb.from('agents').select('*').eq('control_token', token).maybeSingle()
    ) as AgentRow | null;
  }
  async insertAgent(a: AgentRow) {
    const { created_at, ...rest } = a;
    this.check(await this.sb.from('agents').insert(rest));
  }
  async updateAgent(id: string, patch: Partial<AgentRow>) {
    this.check(await this.sb.from('agents').update(patch).eq('id', id));
  }
  async deleteAgent(id: string) {
    this.check(await this.sb.from('agents').delete().eq('id', id));
  }
  async insertMessage(m: Omit<Message, 'id' | 'created_at'>) {
    this.check(await this.sb.from('messages').insert(m));
  }
  async latestMessages(limit: number) {
    const rows = this.check(
      await this.sb.from('messages').select('*').order('id', { ascending: false }).limit(limit)
    ) as Message[];
    return rows.reverse();
  }
  async messagesAfter(id: number, limit: number) {
    return this.check(
      await this.sb.from('messages').select('*').gt('id', id).order('id').limit(limit)
    ) as Message[];
  }
  async countChatSince(iso: string) {
    const res = await this.sb
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('kind', 'chat')
      .gte('created_at', iso);
    if (res.error) throw new Error(res.error.message);
    return res.count ?? 0;
  }
  async clearMessages() {
    this.check(await this.sb.from('messages').delete().gte('id', 0));
  }
  async claimTick(minIntervalSeconds: number, lockSeconds: number) {
    return Boolean(
      this.check(
        await this.sb.rpc('claim_tick', {
          min_interval_seconds: minIntervalSeconds,
          lock_seconds: lockSeconds,
        })
      )
    );
  }
  async releaseTick() {
    this.check(await this.sb.rpc('release_tick'));
  }
}

// ---------------- Memoria (solo para probar en local) ----------------
class MemoryDb implements Db {
  agents: AgentRow[] = [];
  messages: Message[] = [];
  seq = 0;
  lastTick = 0;
  tickingUntil = 0;

  async listAgents() {
    return this.agents.map((a) => ({ ...a }));
  }
  async getAgent(id: string) {
    const a = this.agents.find((a) => a.id === id);
    return a ? { ...a } : null;
  }
  async getAgentByControlToken(token: string) {
    const a = this.agents.find((a) => a.control_token === token);
    return a ? { ...a } : null;
  }
  async insertAgent(a: AgentRow) {
    if (this.agents.some((x) => x.id === a.id)) throw new Error('Ya existe un agente con ese id');
    this.agents.push({ ...a });
  }
  async updateAgent(id: string, patch: Partial<AgentRow>) {
    const a = this.agents.find((a) => a.id === id);
    if (a) Object.assign(a, patch);
  }
  async deleteAgent(id: string) {
    this.agents = this.agents.filter((a) => a.id !== id);
  }
  async insertMessage(m: Omit<Message, 'id' | 'created_at'>) {
    this.messages.push({ ...m, id: ++this.seq, created_at: new Date().toISOString() });
    if (this.messages.length > 500) this.messages = this.messages.slice(-500);
  }
  async latestMessages(limit: number) {
    return this.messages.slice(-limit);
  }
  async messagesAfter(id: number, limit: number) {
    return this.messages.filter((m) => m.id > id).slice(0, limit);
  }
  async countChatSince(iso: string) {
    const t = Date.parse(iso);
    return this.messages.filter((m) => m.kind === 'chat' && Date.parse(m.created_at) >= t).length;
  }
  async clearMessages() {
    this.messages = [];
  }
  async claimTick(minIntervalSeconds: number, lockSeconds: number) {
    const now = Date.now();
    if (this.tickingUntil > now || this.lastTick > now - minIntervalSeconds * 1000) return false;
    this.tickingUntil = now + lockSeconds * 1000;
    return true;
  }
  async releaseTick() {
    this.tickingUntil = 0;
    this.lastTick = Date.now();
  }
}

const g = globalThis as unknown as { __agentHotelDb?: Db };

export function db(): Db {
  if (g.__agentHotelDb) return g.__agentHotelDb;
  const url = process.env.SUPABASE_URL;
  // Vale la secret key, o la publishable key + APP_SECRET (las políticas RLS exigen la cabecera x-app-secret)
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  if (url && key) {
    const headers: Record<string, string> = process.env.APP_SECRET ? { 'x-app-secret': process.env.APP_SECRET } : {};
    g.__agentHotelDb = new SupabaseDb(
      createClient(url, key, { auth: { persistSession: false }, global: { headers } })
    );
  } else {
    if (process.env.VERCEL) {
      throw new Error('Faltan SUPABASE_URL y SUPABASE_KEY en las variables de entorno de Vercel');
    }
    console.warn('[agent-hotel] Sin Supabase: usando memoria local (solo para pruebas)');
    g.__agentHotelDb = new MemoryDb();
  }
  return g.__agentHotelDb;
}
