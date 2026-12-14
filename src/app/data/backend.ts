import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';

export type Table = 'equipment' | 'entries' | 'partners' | 'shares';
type Row = { id: string } & Record<string, unknown>;

export interface Backend {
  readonly mode: 'local' | 'supabase';
  list<T>(table: Table): Promise<T[]>;
  insert<T>(table: Table, row: object): Promise<T>;
  update<T>(table: Table, id: string, patch: object): Promise<T>;
  remove(table: Table, id: string): Promise<void>;
}

function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function clean(row: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && k !== 'id' && k !== 'created_at') out[k] = v;
  }
  return out;
}

/** تخزين على المتصفح (للتجربة لحد ما تربط Supabase) */
class LocalBackend implements Backend {
  readonly mode = 'local' as const;

  private read(table: Table): Row[] {
    try {
      return JSON.parse(localStorage.getItem('ht_' + table) ?? '[]');
    } catch {
      return [];
    }
  }

  private write(table: Table, rows: Row[]): void {
    localStorage.setItem('ht_' + table, JSON.stringify(rows));
  }

  async list<T>(table: Table): Promise<T[]> {
    return this.read(table) as T[];
  }

  async insert<T>(table: Table, row: object): Promise<T> {
    const created = { ...clean(row), id: newId(), created_at: new Date().toISOString() } as Row;
    this.write(table, [...this.read(table), created]);
    return created as T;
  }

  async update<T>(table: Table, id: string, patch: object): Promise<T> {
    const rows = this.read(table);
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) throw new Error('السجل ده مش موجود');
    rows[i] = { ...rows[i], ...clean(patch) };
    this.write(table, rows);
    return rows[i] as T;
  }

  async remove(table: Table, id: string): Promise<void> {
    this.write(table, this.read(table).filter((r) => r.id !== id));
    // نفس اللي قاعدة البيانات بتعمله (on delete cascade)
    if (table === 'equipment') {
      this.write('entries', this.read('entries').filter((r) => r['equipment_id'] !== id));
      this.write('shares', this.read('shares').filter((r) => r['equipment_id'] !== id));
    }
    if (table === 'partners') {
      this.write('shares', this.read('shares').filter((r) => r['partner_id'] !== id));
    }
  }
}

class SupabaseBackend implements Backend {
  readonly mode = 'supabase' as const;
  constructor(private readonly client: SupabaseClient) {}

  async list<T>(table: Table): Promise<T[]> {
    const pageSize = 1000;
    const all: T[] = [];
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await this.client
        .from(table)
        .select('*')
        .order('id')
        .range(from, from + pageSize - 1);
      if (error) throw error;
      all.push(...(data as T[]));
      if (data.length < pageSize) break;
    }
    return all;
  }

  async insert<T>(table: Table, row: object): Promise<T> {
    const { data, error } = await this.client.from(table).insert(clean(row)).select().single();
    if (error) throw error;
    return data as T;
  }

  async update<T>(table: Table, id: string, patch: object): Promise<T> {
    const { data, error } = await this.client.from(table).update(clean(patch)).eq('id', id).select().single();
    if (error) throw error;
    return data as T;
  }

  async remove(table: Table, id: string): Promise<void> {
    const { error } = await this.client.from(table).delete().eq('id', id);
    if (error) throw error;
  }
}

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

export const backend: Backend = supabase ? new SupabaseBackend(supabase) : new LocalBackend();
