import { Component, computed, input, model } from '@angular/core';
import { SHARE_PRESETS } from '../models';

/** اختيار النصيب: ربع / تلت / نص ... أو نسبة مكتوبة */
@Component({
  selector: 'app-share-picker',
  template: `
    <div class="share-picker" role="group" aria-label="النصيب">
      @for (p of presets; track p.label) {
        <button type="button" class="chip" [class.on]="matches(p.value)" (click)="value.set(p.value)">{{ p.label }}</button>
      }
      <label class="pct-input">
        <input
          type="number"
          inputmode="decimal"
          min="0"
          max="100"
          step="any"
          [value]="percentText()"
          (input)="onPercent($any($event.target).value)"
          aria-label="النسبة المئوية"
        />
        %
      </label>
      @if (allowNone()) {
        <button type="button" class="chip ghost" [class.on]="value() === 0" (click)="value.set(0)">مالوش</button>
      }
    </div>
  `,
})
export class SharePicker {
  readonly value = model(0);
  readonly allowNone = input(false);
  protected readonly presets = SHARE_PRESETS;
  protected readonly percentText = computed(() => (this.value() > 0 ? String(Math.round(this.value() * 10000) / 100) : ''));

  protected matches(v: number) {
    return Math.abs(this.value() - v) < 0.0001;
  }

  protected onPercent(text: string) {
    const n = Number(text);
    if (!isFinite(n) || n < 0) return;
    this.value.set(Math.min(n, 100) / 100);
  }
}
