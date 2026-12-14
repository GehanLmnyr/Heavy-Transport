import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { periodFor, ShareInput } from '../data/calc';
import { DataStore } from '../data/store';
import { PeriodPicker } from '../shared/period-picker';
import { SharePicker } from '../shared/share-picker';
import { ShareReport } from '../shared/share-report';

/** حاسبة سريعة: لو حد عنده ربع حفار ونص عربية… يطلع كام؟ */
@Component({
  selector: 'app-calculator',
  imports: [RouterLink, PeriodPicker, SharePicker, ShareReport],
  template: `
    <header class="page-head">
      <h1>الحاسبة</h1>
    </header>
    <p class="sub">احسب نصيب أي حد من غير ما تسجله كشريك. مثلاً: ربع حفار + نص عربية نقل.</p>

    @if (store.equipment().length === 0) {
      <p class="empty panel">ضيف معدات الأول من صفحة <a routerLink="/equipment">المعدات</a>.</p>
    } @else {
      <section class="panel">
        @if (store.partners().length) {
          <label class="field load-partner">
            <span>هات نصيب شريك متسجل <small class="muted">(اختياري)</small></span>
            <select (change)="loadPartner($any($event.target).value); $any($event.target).value = ''">
              <option value="">اختار شريك…</option>
              @for (p of store.partners(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
            </select>
          </label>
        }

        <ol class="calc-rows">
          @for (row of rows(); track $index; let i = $index) {
            <li>
              <select [value]="row.equipment_id" (change)="setEquipment(i, $any($event.target).value)" aria-label="المعدة">
                @for (eq of store.equipment(); track eq.id) { <option [value]="eq.id" [selected]="eq.id === row.equipment_id">{{ eq.name }}</option> }
              </select>
              <app-share-picker [value]="row.share" (valueChange)="setShare(i, $event)" />
              <button type="button" class="btn danger-ghost" (click)="removeRow(i)" aria-label="شيل السطر ده">✕</button>
            </li>
          }
        </ol>
        <button type="button" class="btn" (click)="addRow()">➕ ضيف معدة تانية</button>
      </section>

      <section class="panel">
        <h2>النتيجة</h2>
        <app-period [(value)]="period" />
        <app-share-report [lines]="rows()" [period]="period()" />
      </section>
    }
  `,
})
export class Calculator {
  protected readonly store = inject(DataStore);
  protected readonly period = signal(periodFor('month'));
  protected readonly rows = signal<ShareInput[]>([]);

  private readonly firstId = computed(() => this.store.equipment()[0]?.id ?? '');

  constructor() {
    const eq = this.store.equipment();
    const excavator = eq.find((e) => e.type === 'excavator');
    const truck = eq.find((e) => e.type === 'truck');
    const start: ShareInput[] = [];
    if (excavator) start.push({ equipment_id: excavator.id, share: 0.25 });
    if (truck) start.push({ equipment_id: truck.id, share: 0.5 });
    if (!start.length && eq[0]) start.push({ equipment_id: eq[0].id, share: 0.5 });
    this.rows.set(start);
  }

  protected addRow() {
    this.rows.update((r) => [...r, { equipment_id: this.firstId(), share: 0.5 }]);
  }

  protected removeRow(i: number) {
    this.rows.update((r) => r.filter((_, j) => j !== i));
  }

  protected setEquipment(i: number, id: string) {
    this.rows.update((r) => r.map((x, j) => (j === i ? { ...x, equipment_id: id } : x)));
  }

  protected setShare(i: number, share: number) {
    this.rows.update((r) => r.map((x, j) => (j === i ? { ...x, share } : x)));
  }

  protected loadPartner(id: string) {
    if (!id) return;
    this.rows.set(
      this.store
        .shares()
        .filter((s) => s.partner_id === id)
        .map((s) => ({ equipment_id: s.equipment_id, share: s.share })),
    );
  }
}
