import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inPeriod, periodFor, totals } from '../data/calc';
import { DataStore } from '../data/store';
import { equipmentIcon, equipmentTypeLabel } from '../models';
import { Money } from '../shared/money';
import { EquipmentForm } from './equipment-form';

@Component({
  selector: 'app-equipment-list',
  imports: [RouterLink, Money, EquipmentForm],
  template: `
    <header class="page-head">
      <h1>المعدات</h1>
      @if (!adding()) {
        <button type="button" class="btn big primary" (click)="adding.set(true)">➕ ضيف معدة</button>
      }
    </header>

    @if (adding()) {
      <app-equipment-form (done)="adding.set(false)" />
    }

    @if (store.equipment().length === 0 && !adding()) {
      <p class="empty panel">لسه مفيش معدات. دوس على "ضيف معدة" فوق.</p>
    }

    <ul class="equipment-grid">
      @for (row of rows(); track row.eq.id) {
        <li>
          <a [routerLink]="['/equipment', row.eq.id]" class="equipment-card">
            <span class="equipment-icon" aria-hidden="true">{{ icon(row.eq.type) }}</span>
            <strong>{{ row.eq.name }}</strong>
            <small>{{ typeLabel(row.eq.type) }}@if (row.eq.code) { ، {{ row.eq.code }} }</small>
            <span class="equipment-net">
              <small>صافي الشهر ده</small>
              <app-money [value]="row.net" [tone]="true" />
            </span>
            @if (row.owners > 0) {
              <small class="muted">{{ row.owners }} شريك</small>
            }
          </a>
        </li>
      }
    </ul>
  `,
})
export class EquipmentList implements OnInit {
  readonly addParam = input<string>(undefined, { alias: 'add' });
  ngOnInit() {
    if (this.addParam()) this.adding.set(true);
  }
  protected readonly store = inject(DataStore);
  protected readonly adding = signal(false);
  protected readonly icon = equipmentIcon;
  protected readonly typeLabel = equipmentTypeLabel;

  protected readonly rows = computed(() => {
    const month = periodFor('month');
    const entries = this.store.entries().filter((e) => inPeriod(e, month));
    return this.store.equipment().map((eq) => ({
      eq,
      net: totals(entries.filter((e) => e.equipment_id === eq.id)).net,
      owners: this.store.shares().filter((s) => s.equipment_id === eq.id).length,
    }));
  });
}
