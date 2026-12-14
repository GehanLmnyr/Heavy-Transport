import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inPeriod, periodFor, totals } from '../data/calc';
import { DataStore } from '../data/store';
import { EXPENSE_CATEGORIES, equipmentIcon } from '../models';
import { Money } from '../shared/money';
import { PeriodPicker } from '../shared/period-picker';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Money, PeriodPicker],
  template: `
    <header class="page-head">
      <h1>الرئيسية</h1>
      @if (store.equipment().length) { <app-period [(value)]="period" /> }
    </header>

    @if (store.equipment().length === 0) {
      <section class="welcome panel">
        <h2>أهلاً بيك</h2>
        <p>أول خطوة: ضيف المعدات اللي عندك (الحفارات وعربيات النقل). بعد كده سجل الدخل والمصاريف لكل معدة، والبرنامج هيحسب كل حاجة لوحده.</p>
        <a routerLink="/equipment" [queryParams]="{ add: 1 }" class="btn big primary">🚜 ضيف أول معدة</a>
      </section>
    } @else {
      <section class="hero">
        <div class="hero-net" [class.loss]="all().net < 0">
          <span class="hero-label">{{ all().net < 0 ? 'خسارة الفترة دي' : 'صافي الربح للفترة دي' }}</span>
          <strong class="hero-value"><app-money [value]="all().net" /></strong>
          <span class="hero-sub">الفلوس اللي اتقبضت فعلاً − المصاريف</span>
        </div>
        <dl class="hero-figures">
          <div><dt>الدخل (اللي اتقبض فعلاً)</dt><dd class="pos"><app-money [value]="all().income" /></dd></div>
          <div><dt>المصاريف</dt><dd class="neg"><app-money [value]="all().expense" /></dd></div>
          <div><dt>لسه مستحق عند العملاء</dt><dd class="warn-text"><app-money [value]="all().due" /></dd></div>
          <div><dt>الصافي لو العملاء دفعوا الباقي</dt><dd><app-money [value]="all().expectedNet" [tone]="true" /></dd></div>
        </dl>
      </section>

      <div class="quick">
        <a routerLink="/new" [queryParams]="{ kind: 'income' }" class="btn big income">💰 سجل دخل</a>
        <a routerLink="/new" [queryParams]="{ kind: 'expense' }" class="btn big expense">💸 سجل مصروف</a>
      </div>

      <section class="panel">
        <h2>كل معدة لوحدها</h2>
        <ul class="machine-list">
          @for (row of perEquipment(); track row.eq.id) {
            <li>
              <a [routerLink]="['/equipment', row.eq.id]" class="machine-row">
                <span class="machine-icon" aria-hidden="true">{{ icon(row.eq.type) }}</span>
                <span class="machine-name">
                  <strong>{{ row.eq.name }}</strong>
                  @if (row.eq.code) { <small>{{ row.eq.code }}</small> }
                </span>
                <span class="machine-bars" aria-hidden="true">
                  <span class="bar income" [style.width.%]="pct(row.t.income)"></span>
                  <span class="bar expense" [style.width.%]="pct(row.t.expense)"></span>
                </span>
                <span class="machine-fig"><small>دخل اتقبض</small><app-money [value]="row.t.income" /></span>
                <span class="machine-fig"><small>مصاريف</small><app-money [value]="row.t.expense" /></span>
                <span class="machine-fig net"><small>الصافي</small><app-money [value]="row.t.net" [tone]="true" /></span>
              </a>
            </li>
          }
        </ul>
      </section>

      <div class="two-col">
        <section class="panel">
          <h2>المصاريف راحت فين؟</h2>
          @if (all().expense === 0) {
            <p class="empty">مفيش مصاريف متسجلة في الفترة دي.</p>
          } @else {
            <ul class="cat-bars">
              @for (c of categories(); track c.value) {
                <li>
                  <span>{{ c.icon }} {{ c.label }}</span>
                  <span class="cat-track"><span class="cat-fill" [style.width.%]="(c.total / all().expense) * 100"></span></span>
                  <app-money [value]="c.total" />
                </li>
              }
            </ul>
          }
        </section>

        <section class="panel">
          <h2>فلوس لسه ماتقبضتش</h2>
          @if (unpaid().length === 0) {
            <p class="empty">كل الشغلانات اتقبضت كاملة 👍</p>
          } @else {
            <ul class="unpaid">
              @for (e of unpaid().slice(0, 6); track e.id) {
                <li>
                  <span>
                    <strong>{{ e.description || 'شغلانة' }}</strong>
                    <small>{{ store.equipmentMap().get(e.equipment_id)?.name }}</small><small>{{ e.date }}</small>
                  </span>
                  <span class="warn-text"><app-money [value]="e.amount - e.paid" /></span>
                </li>
              }
            </ul>
            <a routerLink="/entries" [queryParams]="{ unpaid: 1 }" class="btn">شوف الكل وسجل الدفعات ({{ unpaid().length }})</a>
          }
        </section>
      </div>
    }
  `,
})
export class Dashboard {
  protected readonly store = inject(DataStore);
  protected readonly period = signal(periodFor('month'));
  protected readonly icon = equipmentIcon;

  private readonly inRange = computed(() => this.store.entries().filter((e) => inPeriod(e, this.period())));
  protected readonly all = computed(() => totals(this.inRange()));

  protected readonly perEquipment = computed(() => {
    const list = this.inRange();
    return this.store
      .equipment()
      .map((eq) => ({ eq, t: totals(list.filter((e) => e.equipment_id === eq.id)) }))
      .sort((a, b) => b.t.net - a.t.net);
  });

  private readonly maxValue = computed(() =>
    Math.max(1, ...this.perEquipment().flatMap((r) => [r.t.income, r.t.expense])),
  );

  protected pct(v: number) {
    return (v / this.maxValue()) * 100;
  }

  protected readonly categories = computed(() =>
    EXPENSE_CATEGORIES.map((c) => ({ ...c, total: this.all().byCategory[c.value] ?? 0 }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total),
  );

  protected readonly unpaid = computed(() =>
    this.store.entries().filter((e) => e.kind === 'income' && e.paid < e.amount),
  );
}
