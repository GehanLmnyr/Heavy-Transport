import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inPeriod, periodFor, totals } from '../data/calc';
import { DataStore, errorText } from '../data/store';
import { categoryOf, Entry, equipmentIcon } from '../models';
import { Money } from '../shared/money';
import { PeriodPicker } from '../shared/period-picker';
import { ToastService } from '../shared/toast';

@Component({
  selector: 'app-entries',
  imports: [RouterLink, Money, PeriodPicker],
  template: `
    <header class="page-head">
      <h1>كل الحسابات</h1>
      <app-period [(value)]="period" [start]="unpaidParam() ? 'all' : 'month'" />
    </header>

    <div class="filters panel">
      <label class="field">
        <span>المعدة</span>
        <select [value]="equipmentFilter()" (change)="equipmentFilter.set($any($event.target).value)">
          <option value="" [selected]="!equipmentFilter()">كل المعدات</option>
          @for (eq of store.equipment(); track eq.id) {
            <option [value]="eq.id" [selected]="eq.id === equipmentFilter()">{{ eq.name }}</option>
          }
        </select>
      </label>
      <div class="field">
        <span>النوع</span>
        <div class="seg">
          <button type="button" class="chip" [class.on]="kindFilter() === ''" (click)="kindFilter.set('')">الكل</button>
          <button type="button" class="chip" [class.on]="kindFilter() === 'income'" (click)="kindFilter.set('income')">دخل</button>
          <button type="button" class="chip" [class.on]="kindFilter() === 'expense'" (click)="kindFilter.set('expense')">مصاريف</button>
          <button type="button" class="chip" [class.on]="kindFilter() === 'unpaid'" (click)="kindFilter.set('unpaid')">لسه ماتقبضش</button>
        </div>
      </div>
      <a routerLink="/new" class="btn primary">➕ سجل جديد</a>
    </div>

    <dl class="summary-strip">
      <div><dt>الدخل (اللي اتقبض)</dt><dd><app-money [value]="sum().income" /></dd></div>
      <div><dt>مصاريف</dt><dd><app-money [value]="sum().expense" /></dd></div>
      <div><dt>لسه مستحق عند العملاء</dt><dd class="warn-text"><app-money [value]="sum().due" /></dd></div>
      <div><dt>الصافي</dt><dd><app-money [value]="sum().net" [tone]="true" /></dd></div>
    </dl>

    @if (rows().length === 0) {
      <p class="empty panel">مفيش عمليات بالشروط دي. جرب تغير الفترة أو المعدة.</p>
    } @else {
      <ul class="entry-list">
        @for (e of rows(); track e.id) {
          <li class="entry" [class.income]="e.kind === 'income'" [class.expense]="e.kind === 'expense'">
            <div class="entry-main">
              <span class="entry-badge">{{ e.kind === 'income' ? '💰 دخل' : categoryOf(e.category).icon + ' ' + categoryOf(e.category).label }}</span>
              <strong>{{ e.description || (e.kind === 'income' ? 'شغلانة' : categoryOf(e.category).label) }}</strong>
              <span class="entry-meta">
                <span>{{ icon(eq(e)?.type) }} {{ eq(e)?.name }}</span>
                <span>{{ e.date }}</span>
              </span>
            </div>
            <div class="entry-amount">
              <app-money [value]="e.kind === 'income' ? e.paid : -e.amount" [tone]="true" />
              @if (e.kind === 'income' && e.paid < e.amount) {
                <small class="muted">من أصل {{ fmt(e.amount) }} متفق عليه</small>
                <small class="warn-text">باقي مستحق {{ fmt(e.amount - e.paid) }}</small>
              } @else if (e.kind === 'income') {
                <small class="muted">اتقبض كامل</small>
              }
            </div>
            <div class="entry-actions">
              @if (e.kind === 'income' && e.paid < e.amount) {
                @if (payingId() === e.id) {
                  <span class="pay-box">
                    <input type="number" inputmode="decimal" min="0" step="any" [value]="payAmount()" (input)="payAmount.set($any($event.target).value)" aria-label="المبلغ اللي اتقبض" />
                    <button type="button" class="btn primary" (click)="pay(e)">تأكيد</button>
                    <button type="button" class="btn" (click)="payingId.set(null)">إلغاء</button>
                  </span>
                } @else {
                  <button type="button" class="btn income" (click)="startPay(e)">سجل دفعة</button>
                }
              }
              <a [routerLink]="['/entries', e.id, 'edit']" class="btn">تعديل</a>
              <button type="button" class="btn danger-ghost" (click)="remove(e)">مسح</button>
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class Entries {
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);

  readonly unpaidParam = input<string>(undefined, { alias: 'unpaid' });
  readonly equipmentParam = input<string>(undefined, { alias: 'equipment' });

  protected readonly period = signal(periodFor('month'));
  protected readonly equipmentFilter = signal('');
  protected readonly kindFilter = signal<'' | 'income' | 'expense' | 'unpaid'>('');
  protected readonly payingId = signal<string | null>(null);
  protected readonly payAmount = signal('');

  protected readonly icon = equipmentIcon;
  protected readonly categoryOf = categoryOf;

  constructor() {
    effect(() => {
      const unpaid = this.unpaidParam();
      const eq = this.equipmentParam();
      untracked(() => {
        if (unpaid) this.kindFilter.set('unpaid');
        if (eq) this.equipmentFilter.set(eq);
      });
    });
  }

  private readonly filtered = computed(() => {
    const eq = this.equipmentFilter();
    return this.store
      .entries()
      .filter((e) => inPeriod(e, this.period()) && (!eq || e.equipment_id === eq));
  });

  protected readonly rows = computed(() => {
    const k = this.kindFilter();
    return this.filtered().filter((e) =>
      k === '' ? true : k === 'unpaid' ? e.kind === 'income' && e.paid < e.amount : e.kind === k,
    );
  });

  protected readonly sum = computed(() => totals(this.filtered()));

  protected eq(e: Entry) {
    return this.store.equipmentMap().get(e.equipment_id);
  }

  protected fmt(v: number) {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v);
  }

  protected startPay(e: Entry) {
    this.payingId.set(e.id);
    this.payAmount.set(String(e.amount - e.paid));
  }

  protected async pay(e: Entry) {
    const add = Number(this.payAmount());
    if (!(add > 0)) {
      this.toast.error('اكتب المبلغ اللي اتقبض');
      return;
    }
    const paid = Math.min(e.amount, e.paid + add);
    try {
      await this.store.saveEntry({ ...e, paid });
      this.payingId.set(null);
      this.toast.ok(paid >= e.amount ? 'اتقبضت الشغلانة كاملة' : 'اتسجلت الدفعة');
    } catch (err) {
      this.toast.error('ماتسجلتش الدفعة: ' + errorText(err));
    }
  }

  protected async remove(e: Entry) {
    const what = e.kind === 'income' ? 'الدخل' : 'المصروف';
    if (!confirm(`متأكد إنك عايز تمسح ${what} ده (${this.fmt(e.amount)} ج.م)؟ مش هينفع ترجعه.`)) return;
    try {
      await this.store.deleteEntry(e.id);
      this.toast.ok('اتمسح');
    } catch (err) {
      this.toast.error('ماتمسحش: ' + errorText(err));
    }
  }
}
