import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Location } from '@angular/common';
import { RouterLink } from '@angular/router';
import { today } from '../data/calc';
import { DataStore, errorText } from '../data/store';
import { EntryKind, equipmentIcon, EXPENSE_CATEGORIES } from '../models';
import { formatMoney } from '../shared/money';
import { ToastService } from '../shared/toast';

@Component({
  selector: 'app-entry-form',
  imports: [RouterLink],
  template: `
    <header class="page-head">
      <h1>{{ id() ? 'تعديل عملية' : 'سجل دخل أو مصروف' }}</h1>
    </header>

    @if (store.equipment().length === 0) {
      <section class="panel welcome">
        <p>لازم تضيف معدة الأول عشان تسجل عليها دخل أو مصروف.</p>
        <a routerLink="/equipment" [queryParams]="{ add: 1 }" class="btn big primary">🚜 ضيف معدة</a>
      </section>
    } @else {
      <form class="steps" (submit)="$event.preventDefault(); save()" novalidate>
        <fieldset class="step">
          <legend><span class="step-no">1</span> الفلوس دي داخلة ولا خارجة؟</legend>
          <div class="tiles two">
            <button type="button" class="tile income" [class.on]="kind() === 'income'" (click)="kind.set('income')">
              <span class="tile-icon">💰</span>
              <strong>دخل</strong>
              <small>شغلانة أو نقلة أو إيجار معدة</small>
            </button>
            <button type="button" class="tile expense" [class.on]="kind() === 'expense'" (click)="kind.set('expense')">
              <span class="tile-icon">💸</span>
              <strong>مصروف</strong>
              <small>وقود، تصليح، أجرة سواق…</small>
            </button>
          </div>
        </fieldset>

        <fieldset class="step">
          <legend><span class="step-no">2</span> على أنهي معدة؟</legend>
          <div class="tiles">
            @for (eq of store.equipment(); track eq.id) {
              <button type="button" class="tile small" [class.on]="equipmentId() === eq.id" (click)="equipmentId.set(eq.id)">
                <span class="tile-icon">{{ icon(eq.type) }}</span>
                <strong>{{ eq.name }}</strong>
                @if (eq.code) { <small>{{ eq.code }}</small> }
              </button>
            }
          </div>
          @if (tried() && !equipmentId()) { <p class="field-error">اختار المعدة</p> }
        </fieldset>

        @if (kind() === 'expense') {
          <fieldset class="step">
            <legend><span class="step-no">3</span> المصروف ده على إيه؟</legend>
            <div class="tiles">
              @for (c of categories; track c.value) {
                <button type="button" class="tile small" [class.on]="category() === c.value" (click)="category.set(c.value)">
                  <span class="tile-icon">{{ c.icon }}</span>
                  <strong>{{ c.label }}</strong>
                </button>
              }
            </div>
            @if (tried() && !category()) { <p class="field-error">اختار نوع المصروف</p> }
          </fieldset>
        }

        <fieldset class="step">
          <legend><span class="step-no">{{ kind() === 'expense' ? 4 : 3 }}</span> المبلغ والتاريخ</legend>
          <div class="fields">
            <label class="field">
              <span>{{ kind() === 'income' ? 'المبلغ المتفق عليه' : 'المبلغ اللي اتصرف' }}</span>
              <span class="money-input">
                <input type="number" inputmode="decimal" min="0" step="any" [value]="amount()" (input)="amount.set($any($event.target).value)" placeholder="0" />
                <span>ج.م</span>
              </span>
              @if (tried() && !(amountNum() > 0)) { <span class="field-error">اكتب المبلغ</span> }
            </label>

            @if (kind() === 'income') {
              <label class="field">
                <span>اتقبض منه كام لحد دلوقتي؟</span>
                <span class="money-input">
                  <input type="number" inputmode="decimal" min="0" step="any" [value]="paid()" (input)="paid.set($any($event.target).value)" placeholder="0" />
                  <span>ج.م</span>
                </span>
                <span class="inline-actions">
                  <button type="button" class="chip" (click)="paid.set(amount())">اتقبض كله</button>
                  <button type="button" class="chip" (click)="paid.set('0')">لسه ماتقبضش حاجة</button>
                </span>
                @if (paidNum() > amountNum()) { <span class="field-error">المقبوض أكتر من المتفق عليه</span> }
                @else if (amountNum() > 0 && paidNum() < amountNum()) {
                  <span class="hint">الباقي عند العميل: {{ money(amountNum() - paidNum()) }} ج.م</span>
                }
              </label>
            }

            <label class="field">
              <span>التاريخ</span>
              <input type="date" [value]="date()" (change)="date.set($any($event.target).value)" />
            </label>

            <label class="field wide">
              <span>تفاصيل <small class="muted">(اختياري)</small></span>
              <textarea rows="2" [value]="description()" (input)="description.set($any($event.target).value)"
                [placeholder]="kind() === 'income' ? 'مثلاً: نقل حفار من السخنة لأسوان، شركة النور' : 'مثلاً: تغيير كاوتش، 200 لتر سولار'"></textarea>
            </label>
          </div>
        </fieldset>

        <div class="form-actions">
          <button type="submit" class="btn big primary" [disabled]="saving()">{{ saving() ? 'بنحفظ…' : id() ? 'احفظ التعديل' : 'احفظ' }}</button>
          @if (id()) { <button type="button" class="btn big" (click)="location.back()">رجوع من غير حفظ</button> }
        </div>
      </form>
    }
  `,
})
export class EntryForm {
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  protected readonly location = inject(Location);

  /** من الرابط: /entries/:id/edit أو /new?kind=expense&equipment=... */
  readonly id = input<string>();
  readonly kindParam = input<string>(undefined, { alias: 'kind' });
  readonly equipmentParam = input<string>(undefined, { alias: 'equipment' });

  protected readonly kind = signal<EntryKind>('income');
  protected readonly equipmentId = signal<string | null>(null);
  protected readonly category = signal<string | null>(null);
  protected readonly amount = signal('');
  protected readonly paid = signal('');
  protected readonly date = signal(today());
  protected readonly description = signal('');
  protected readonly saving = signal(false);
  protected readonly tried = signal(false);

  protected readonly amountNum = computed(() => Number(this.amount()) || 0);
  protected readonly paidNum = computed(() => Number(this.paid()) || 0);

  protected readonly categories = EXPENSE_CATEGORIES;
  protected readonly icon = equipmentIcon;
  protected readonly money = formatMoney;

  constructor() {
    effect(() => {
      const id = this.id();
      const kind = this.kindParam();
      const eq = this.equipmentParam();
      const entries = this.store.entries();
      untracked(() => {
        if (id) {
          const e = entries.find((x) => x.id === id);
          if (!e) return;
          this.kind.set(e.kind);
          this.equipmentId.set(e.equipment_id);
          this.category.set(e.category);
          this.amount.set(String(e.amount));
          this.paid.set(e.kind === 'income' ? String(e.paid) : '');
          this.date.set(e.date);
          this.description.set(e.description ?? '');
        } else {
          if (kind === 'income' || kind === 'expense') this.kind.set(kind);
          if (eq) this.equipmentId.set(eq);
          else if (this.store.equipment().length === 1) this.equipmentId.set(this.store.equipment()[0].id);
        }
      });
    });
  }

  protected async save() {
    this.tried.set(true);
    const isIncome = this.kind() === 'income';
    if (!this.equipmentId() || !(this.amountNum() > 0) || (!isIncome && !this.category())) {
      this.toast.error('في حاجة ناقصة، بص على الكلام اللي باللون الأحمر.');
      return;
    }
    if (isIncome && this.paidNum() > this.amountNum()) {
      this.toast.error('المقبوض مينفعش يكون أكتر من المتفق عليه.');
      return;
    }
    this.saving.set(true);
    try {
      await this.store.saveEntry({
        id: this.id(),
        kind: this.kind(),
        equipment_id: this.equipmentId()!,
        category: isIncome ? null : this.category(),
        amount: this.amountNum(),
        paid: isIncome ? this.paidNum() : this.amountNum(),
        date: this.date() || today(),
        description: this.description().trim() || null,
      });
      if (this.id()) {
        this.toast.ok('اتحفظ التعديل');
        this.location.back();
      } else {
        this.toast.ok(isIncome ? 'اتسجل الدخل' : 'اتسجل المصروف');
        // نسيب نوع العملية والمعدة زي ما هم عشان لو هتسجل كذا حاجة ورا بعض
        this.amount.set('');
        this.paid.set('');
        this.description.set('');
        this.tried.set(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (e) {
      this.toast.error('ماتحفظش: ' + errorText(e));
    } finally {
      this.saving.set(false);
    }
  }
}
