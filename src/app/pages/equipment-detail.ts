import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { inPeriod, periodFor, totals } from '../data/calc';
import { DataStore, errorText } from '../data/store';
import { categoryOf, EXPENSE_CATEGORIES, equipmentIcon, equipmentTypeLabel, shareLabel, sharePercent } from '../models';
import { Money } from '../shared/money';
import { PeriodPicker } from '../shared/period-picker';
import { ToastService } from '../shared/toast';
import { EquipmentForm } from './equipment-form';

@Component({
  selector: 'app-equipment-detail',
  imports: [RouterLink, Money, PeriodPicker, EquipmentForm],
  template: `
    @if (eq(); as eq) {
      <header class="page-head">
        <h1><span aria-hidden="true">{{ icon(eq.type) }}</span> {{ eq.name }}</h1>
        <span class="head-actions">
          <button type="button" class="btn" (click)="editing.set(!editing())">✏️ تعديل البيانات</button>
          <button type="button" class="btn danger-ghost" (click)="remove()">مسح المعدة</button>
        </span>
      </header>
      <p class="sub">{{ typeLabel(eq.type) }}@if (eq.code) { ، {{ eq.code }} }@if (eq.notes) { ، {{ eq.notes }} }</p>

      @if (editing()) {
        <app-equipment-form [item]="eq" (done)="editing.set(false)" />
      }

      <div class="quick">
        <a routerLink="/new" [queryParams]="{ kind: 'income', equipment: eq.id }" class="btn big income">💰 سجل دخل للمعدة دي</a>
        <a routerLink="/new" [queryParams]="{ kind: 'expense', equipment: eq.id }" class="btn big expense">💸 سجل مصروف للمعدة دي</a>
      </div>

      <app-period [(value)]="period" />

      <dl class="summary-strip">
        <div><dt>الدخل (اللي اتقبض)</dt><dd><app-money [value]="t().income" /></dd></div>
        <div><dt>المصاريف</dt><dd><app-money [value]="t().expense" /></dd></div>
        <div><dt>لسه مستحق عند العملاء</dt><dd class="warn-text"><app-money [value]="t().due" /></dd></div>
        <div class="big"><dt>الصافي</dt><dd><app-money [value]="t().net" [tone]="true" /></dd></div>
      </dl>

      <div class="two-col">
        <section class="panel">
          <h2>تفاصيل المصاريف</h2>
          <table class="table compact">
            <tbody>
              @for (c of categories; track c.value) {
                <tr>
                  <td>{{ c.icon }} {{ c.label }}</td>
                  <td><app-money [value]="t().byCategory[c.value] ?? 0" /></td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr><td>الإجمالي</td><td><app-money [value]="t().expense" /></td></tr>
            </tfoot>
          </table>
        </section>

        <section class="panel">
          <h2>مين شريك في المعدة دي؟</h2>
          @if (owners().length === 0) {
            <p class="empty">مفيش شركاء متسجلين. المعدة كلها للشركة.</p>
          } @else {
            <table class="table compact">
              <thead><tr><th>الشريك</th><th>نصيبه</th><th>صافي نصيبه</th></tr></thead>
              <tbody>
                @for (o of owners(); track o.id) {
                  <tr>
                    <td><a [routerLink]="['/partners', o.partner_id]">{{ partnerName(o.partner_id) }}</a></td>
                    <td>{{ shareLabel(o.share) }} <small class="muted">({{ pct(o.share) }})</small></td>
                    <td><app-money [value]="t().net * o.share" [tone]="true" /></td>
                  </tr>
                }
                @if (rest() > 0.0001) {
                  <tr>
                    <td>الباقي (الشركة)</td>
                    <td>{{ pct(rest()) }}</td>
                    <td><app-money [value]="t().net * rest()" [tone]="true" /></td>
                  </tr>
                }
              </tbody>
            </table>
            @if (rest() < -0.0001) {
              <p class="field-error">⚠ مجموع الأنصبة أكتر من 100%. راجع أنصبة الشركاء.</p>
            }
          }
        </section>
      </div>

      <section class="panel">
        <h2>آخر العمليات</h2>
        @if (list().length === 0) {
          <p class="empty">مفيش عمليات في الفترة دي.</p>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>التاريخ</th><th>النوع</th><th>التفاصيل</th><th>المبلغ</th><th>الباقي</th><th></th></tr></thead>
              <tbody>
                @for (e of list().slice(0, 15); track e.id) {
                  <tr>
                    <td>{{ e.date }}</td>
                    <td>{{ e.kind === 'income' ? '💰 دخل' : categoryOf(e.category).icon + ' ' + categoryOf(e.category).label }}</td>
                    <td>{{ e.description }}</td>
                    <td><app-money [value]="e.kind === 'income' ? e.amount : -e.amount" [tone]="true" /></td>
                    <td>@if (e.kind === 'income' && e.paid < e.amount) { <span class="warn-text"><app-money [value]="e.amount - e.paid" /></span> }</td>
                    <td><a [routerLink]="['/entries', e.id, 'edit']" class="btn small">تعديل</a></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (list().length > 15) {
            <a routerLink="/entries" [queryParams]="{ equipment: eq.id }" class="btn">شوف كل العمليات ({{ list().length }})</a>
          }
        }
      </section>
    } @else {
      <p class="empty panel">المعدة دي مش موجودة. <a routerLink="/equipment">ارجع للمعدات</a></p>
    }
  `,
})
export class EquipmentDetail {
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();

  protected readonly period = signal(periodFor('month'));
  protected readonly editing = signal(false);
  protected readonly icon = equipmentIcon;
  protected readonly typeLabel = equipmentTypeLabel;
  protected readonly categories = EXPENSE_CATEGORIES;
  protected readonly categoryOf = categoryOf;
  protected readonly shareLabel = shareLabel;
  protected readonly pct = sharePercent;

  protected readonly eq = computed(() => this.store.equipmentMap().get(this.id()));
  protected readonly list = computed(() =>
    this.store.entries().filter((e) => e.equipment_id === this.id() && inPeriod(e, this.period())),
  );
  protected readonly t = computed(() => totals(this.list()));
  protected readonly owners = computed(() => this.store.shares().filter((s) => s.equipment_id === this.id()));
  protected readonly rest = computed(() => 1 - this.owners().reduce((s, o) => s + o.share, 0));

  protected partnerName(id: string) {
    return this.store.partnerMap().get(id)?.name ?? '';
  }

  protected async remove() {
    const eq = this.eq();
    if (!eq) return;
    const count = this.store.entries().filter((e) => e.equipment_id === eq.id).length;
    const msg = count
      ? `لو مسحت "${eq.name}" هيتمسح معاها ${count} عملية (دخل ومصاريف) وأنصبة الشركاء فيها. مش هينفع ترجعهم. متأكد؟`
      : `متأكد إنك عايز تمسح "${eq.name}"؟`;
    if (!confirm(msg)) return;
    try {
      await this.store.deleteEquipment(eq.id);
      this.toast.ok('اتمسحت المعدة');
      this.router.navigateByUrl('/equipment');
    } catch (e) {
      this.toast.error('ماتمسحتش: ' + errorText(e));
    }
  }
}
