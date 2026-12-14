import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { inPeriod, periodFor, shareReport } from '../data/calc';
import { DataStore, errorText } from '../data/store';
import { shareLabel } from '../models';
import { Money } from '../shared/money';
import { ToastService } from '../shared/toast';

@Component({
  selector: 'app-partners',
  imports: [RouterLink, Money],
  template: `
    <header class="page-head">
      <h1>الشركاء</h1>
      @if (!adding()) {
        <button type="button" class="btn big primary" (click)="adding.set(true)">➕ ضيف شريك</button>
      }
    </header>
    <p class="sub">سجل كل شريك ونصيبه في كل معدة (ربع حفار، نص عربية…)، والبرنامج يحسب له الدخل والمصاريف والصافي.</p>

    @if (adding()) {
      <form class="panel form-panel" (submit)="$event.preventDefault(); add()" novalidate>
        <h2>شريك جديد</h2>
        <div class="fields">
          <label class="field">
            <span>الاسم</span>
            <input [value]="name()" (input)="name.set($any($event.target).value)" placeholder="مثلاً: الحاج محمود" />
          </label>
          <label class="field">
            <span>التليفون <small class="muted">(اختياري)</small></span>
            <input type="tel" dir="ltr" [value]="phone()" (input)="phone.set($any($event.target).value)" />
          </label>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn big primary" [disabled]="saving()">احفظ وحدد نصيبه</button>
          <button type="button" class="btn big" (click)="adding.set(false)">إلغاء</button>
        </div>
      </form>
    }

    @if (store.partners().length === 0 && !adding()) {
      <p class="empty panel">لسه مفيش شركاء.</p>
    }

    <ul class="partner-list">
      @for (p of rows(); track p.partner.id) {
        <li>
          <a [routerLink]="['/partners', p.partner.id]" class="partner-row">
            <span class="avatar" aria-hidden="true">{{ p.partner.name.charAt(0) }}</span>
            <span class="partner-info">
              <strong>{{ p.partner.name }}</strong>
              <small>{{ p.summary || 'لسه ماتحددش نصيبه في أي معدة' }}</small>
            </span>
            <span class="machine-fig net"><small>صافيه الشهر ده</small><app-money [value]="p.net" [tone]="true" /></span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class Partners {
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly adding = signal(false);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly saving = signal(false);

  protected readonly rows = computed(() => {
    const month = periodFor('month');
    const entries = this.store.entries().filter((e) => inPeriod(e, month));
    return this.store.partners().map((partner) => {
      const lines = this.store.shares().filter((s) => s.partner_id === partner.id);
      const summary = lines
        .map((s) => `${shareLabel(s.share)} ${this.store.equipmentMap().get(s.equipment_id)?.name ?? ''}`)
        .join(' + ');
      const net = shareReport(lines, entries, this.store.equipmentMap(), month).total.net;
      return { partner, summary, net };
    });
  });

  protected async add() {
    if (!this.name().trim()) {
      this.toast.error('اكتب اسم الشريك');
      return;
    }
    this.saving.set(true);
    try {
      const p = await this.store.savePartner({ name: this.name().trim(), phone: this.phone().trim() || null, notes: null });
      this.toast.ok('اتضاف الشريك، حدد نصيبه دلوقتي');
      this.router.navigate(['/partners', p.id]);
    } catch (e) {
      this.toast.error('ماتحفظش: ' + errorText(e));
    } finally {
      this.saving.set(false);
    }
  }
}
