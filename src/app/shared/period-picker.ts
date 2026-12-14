import { Component, input, model, OnInit, signal } from '@angular/core';
import { Period, PeriodKey, periodFor } from '../data/calc';

@Component({
  selector: 'app-period',
  template: `
    <div class="period" role="group" aria-label="اختار الفترة">
      <span class="period-label">الفترة</span>
      @for (p of presets; track p.key) {
        <button type="button" class="chip" [class.on]="key() === p.key" [attr.aria-pressed]="key() === p.key" (click)="pick(p.key)">
          {{ p.label }}
        </button>
      }
      @if (key() === 'custom') {
        <span class="period-custom">
          <label>من <input type="date" [value]="value().from ?? ''" (change)="setEdge('from', $any($event.target).value)" /></label>
          <label>لحد <input type="date" [value]="value().to ?? ''" (change)="setEdge('to', $any($event.target).value)" /></label>
        </span>
      }
    </div>
  `,
})
export class PeriodPicker implements OnInit {
  readonly value = model<Period>(periodFor('month'));
  readonly start = input<PeriodKey>('month');
  protected readonly key = signal<PeriodKey>('month');

  protected readonly presets: { key: PeriodKey; label: string }[] = [
    { key: 'month', label: 'الشهر ده' },
    { key: 'lastMonth', label: 'الشهر اللي فات' },
    { key: 'year', label: 'السنة دي' },
    { key: 'all', label: 'من الأول' },
    { key: 'custom', label: 'تواريخ أختارها' },
  ];

  ngOnInit() {
    this.pick(this.start());
  }

  protected pick(key: PeriodKey) {
    this.key.set(key);
    if (key !== 'custom') this.value.set(periodFor(key));
  }

  protected setEdge(edge: 'from' | 'to', v: string) {
    this.value.update((p) => ({ ...p, [edge]: v || null }));
  }
}
