import { computed, Injectable, signal, WritableSignal } from '@angular/core';
import { Entry, Equipment, Partner, Share } from '../models';
import { backend, Table } from './backend';

type New<T> = Omit<T, 'id' | 'created_at'> & { id?: string };

function errorText(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}

function byName<T extends { name: string }>(a: T, b: T) {
  return a.name.localeCompare(b.name, 'ar');
}

function byDateDesc(a: Entry, b: Entry) {
  return b.date.localeCompare(a.date) || (b.created_at ?? '').localeCompare(a.created_at ?? '');
}

function normEntry(e: Entry): Entry {
  return { ...e, amount: Number(e.amount) || 0, paid: Number(e.paid) || 0 };
}

/** كل البيانات في مكان واحد، وأي صفحة بتقرا منه */
@Injectable({ providedIn: 'root' })
export class DataStore {
  readonly mode = backend.mode;
  readonly equipment = signal<Equipment[]>([]);
  readonly entries = signal<Entry[]>([]);
  readonly partners = signal<Partner[]>([]);
  readonly shares = signal<Share[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  readonly equipmentMap = computed(() => new Map(this.equipment().map((e) => [e.id, e])));
  readonly partnerMap = computed(() => new Map(this.partners().map((p) => [p.id, p])));

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [eq, en, pa, sh] = await Promise.all([
        backend.list<Equipment>('equipment'),
        backend.list<Entry>('entries'),
        backend.list<Partner>('partners'),
        backend.list<Share>('shares'),
      ]);
      this.equipment.set(eq.sort(byName));
      this.entries.set(en.map(normEntry).sort(byDateDesc));
      this.partners.set(pa.sort(byName));
      this.shares.set(sh.map((s) => ({ ...s, share: Number(s.share) })));
      this.loaded.set(true);
    } catch (e) {
      this.error.set('مش قادرين نوصل لقاعدة البيانات: ' + errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  reset(): void {
    this.equipment.set([]);
    this.entries.set([]);
    this.partners.set([]);
    this.shares.set([]);
    this.loaded.set(false);
    this.error.set(null);
  }

  private async save<T extends { id: string }>(
    table: Table,
    list: WritableSignal<T[]>,
    data: New<T>,
    sort: (a: T, b: T) => number,
    norm: (x: T) => T = (x) => x,
  ): Promise<T> {
    const saved = norm(data.id ? await backend.update<T>(table, data.id, data) : await backend.insert<T>(table, data));
    list.update((rows) => [...rows.filter((r) => r.id !== saved.id), saved].sort(sort));
    return saved;
  }

  saveEquipment(data: New<Equipment>) {
    return this.save('equipment', this.equipment, data, byName);
  }

  saveEntry(data: New<Entry>) {
    return this.save('entries', this.entries, data, byDateDesc, normEntry);
  }

  savePartner(data: New<Partner>) {
    return this.save('partners', this.partners, data, byName);
  }

  async deleteEquipment(id: string) {
    await backend.remove('equipment', id);
    this.equipment.update((r) => r.filter((x) => x.id !== id));
    this.entries.update((r) => r.filter((x) => x.equipment_id !== id));
    this.shares.update((r) => r.filter((x) => x.equipment_id !== id));
  }

  async deleteEntry(id: string) {
    await backend.remove('entries', id);
    this.entries.update((r) => r.filter((x) => x.id !== id));
  }

  async deletePartner(id: string) {
    await backend.remove('partners', id);
    this.partners.update((r) => r.filter((x) => x.id !== id));
    this.shares.update((r) => r.filter((x) => x.partner_id !== id));
  }

  /** يحدد نصيب شريك في معدة. صفر = يشيل النصيب */
  async setShare(partnerId: string, equipmentId: string, share: number) {
    const existing = this.shares().find((s) => s.partner_id === partnerId && s.equipment_id === equipmentId);
    if (share <= 0) {
      if (existing) {
        await backend.remove('shares', existing.id);
        this.shares.update((r) => r.filter((x) => x.id !== existing.id));
      }
      return;
    }
    const row = { partner_id: partnerId, equipment_id: equipmentId, share };
    const saved = existing
      ? await backend.update<Share>('shares', existing.id, row)
      : await backend.insert<Share>('shares', row);
    const norm = { ...saved, share: Number(saved.share) };
    this.shares.update((r) => [...r.filter((x) => x.id !== norm.id), norm]);
  }

  /** مجموع الأنصبة المسجلة لمعدة (ممكن نستثني شريك) */
  sharedTotal(equipmentId: string, exceptPartner?: string): number {
    return this.shares()
      .filter((s) => s.equipment_id === equipmentId && s.partner_id !== exceptPartner)
      .reduce((sum, s) => sum + s.share, 0);
  }
}

export { errorText };
