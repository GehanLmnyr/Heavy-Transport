import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { periodFor } from '../data/calc';
import { DataStore, errorText } from '../data/store';
import { Equipment, equipmentIcon, sharePercent } from '../models';
import { PeriodPicker } from '../shared/period-picker';
import { SharePicker } from '../shared/share-picker';
import { ShareReport } from '../shared/share-report';
import { ToastService } from '../shared/toast';

@Component({
  selector: 'app-partner-detail',
  imports: [RouterLink, PeriodPicker, SharePicker, ShareReport],
  template: `
    @if (partner(); as p) {
      <header class="page-head">
        <h1>{{ p.name }}</h1>
        <span class="head-actions no-print">
          <button type="button" class="btn" (click)="print()">🖨️ اطبع الحساب</button>
          <button type="button" class="btn danger-ghost" (click)="remove()">مسح الشريك</button>
        </span>
      </header>
      @if (p.phone) { <p class="sub" dir="ltr">{{ p.phone }}</p> }

      <section class="panel no-print">
        <h2>نصيبه في كل معدة</h2>
        <p class="hint">دوس على النصيب جنب كل معدة. لو مالوش فيها حاجة سيبها على "مالوش".</p>
        <ul class="share-editor">
          @for (eq of store.equipment(); track eq.id) {
            <li>
              <span class="share-eq">
                <strong>{{ icon(eq.type) }} {{ eq.name }}</strong>
                <small class="muted">متاح لسه: {{ pct(available(eq)) }}</small>
              </span>
              <app-share-picker [value]="shareOf(eq.id)" (valueChange)="setShare(eq, $event)" [allowNone]="true" />
            </li>
          } @empty {
            <li class="empty">ضيف معدات الأول من صفحة <a routerLink="/equipment">المعدات</a>.</li>
          }
        </ul>
      </section>

      <section class="panel report">
        <h2>حساب {{ p.name }}</h2>
        <div class="no-print"><app-period [(value)]="period" /></div>
        <p class="print-only">الفترة: {{ period().from ?? 'من الأول' }} لحد {{ period().to ?? 'النهارده' }}</p>
        <app-share-report [lines]="lines()" [period]="period()" />
      </section>
    } @else {
      <p class="empty panel">الشريك ده مش موجود. <a routerLink="/partners">ارجع للشركاء</a></p>
    }
  `,
})
export class PartnerDetail {
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();

  protected readonly period = signal(periodFor('month'));
  protected readonly icon = equipmentIcon;
  protected readonly pct = sharePercent;

  protected readonly partner = computed(() => this.store.partnerMap().get(this.id()));
  protected readonly lines = computed(() => this.store.shares().filter((s) => s.partner_id === this.id()));

  protected shareOf(equipmentId: string) {
    return this.lines().find((s) => s.equipment_id === equipmentId)?.share ?? 0;
  }

  protected available(eq: Equipment) {
    return Math.max(0, 1 - this.store.sharedTotal(eq.id));
  }

  protected async setShare(eq: Equipment, share: number) {
    const others = this.store.sharedTotal(eq.id, this.id());
    if (others + share > 1.0001) {
      const ok = confirm(
        `كده مجموع الأنصبة في "${eq.name}" هيبقى ${sharePercent(others + share)} (أكتر من 100%). تحفظ برضه؟`,
      );
      if (!ok) return;
    }
    try {
      await this.store.setShare(this.id(), eq.id, share);
      this.toast.ok(share > 0 ? 'اتحفظ النصيب' : 'اتشال النصيب');
    } catch (e) {
      this.toast.error('ماتحفظش: ' + errorText(e));
    }
  }

  protected print() {
    window.print();
  }

  protected async remove() {
    const p = this.partner();
    if (!p || !confirm(`متأكد إنك عايز تمسح "${p.name}" وكل أنصبته؟ (الدخل والمصاريف بتاعة المعدات مش هتتمسح)`)) return;
    try {
      await this.store.deletePartner(p.id);
      this.toast.ok('اتمسح الشريك');
      this.router.navigateByUrl('/partners');
    } catch (e) {
      this.toast.error('ماتمسحش: ' + errorText(e));
    }
  }
}
