import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Period, ShareInput, shareReport } from '../data/calc';
import { DataStore } from '../data/store';
import { equipmentIcon, shareLabel, sharePercent } from '../models';
import { formatMoney, Money } from './money';

/** جدول نصيب شخص في كذا معدة */
@Component({
  selector: 'app-share-report',
  imports: [Money, RouterLink],
  template: `
    @if (report().rows.length === 0) {
      <p class="empty">اختار معدة ونصيب عشان يظهر الحساب.</p>
    } @else {
      <div class="table-wrap">
        <table class="table cards">
          <thead>
            <tr>
              <th>المعدة</th>
              <th>النصيب</th>
              <th>نصيبه من الدخل (اللي اتقبض)</th>
              <th>نصيبه من المصاريف</th>
              <th>صافي نصيبه</th>
            </tr>
          </thead>
          <tbody>
            @for (r of report().rows; track r.equipment.id) {
              <tr>
                <td>
                  <a [routerLink]="['/equipment', r.equipment.id]">{{ icon(r.equipment.type) }} {{ r.equipment.name }}</a>
                  <small class="muted block">صافي المعدة كلها {{ money(r.full.net) }} ج.م</small>
                </td>
                <td class="nowrap" data-label="النصيب"><span><strong>{{ label(r.share) }}</strong> <small class="muted">({{ pct(r.share) }})</small></span></td>
                <td data-label="نصيبه من الدخل"><app-money [value]="r.part.income" /></td>
                <td data-label="نصيبه من المصاريف"><app-money [value]="r.part.expense" /></td>
                <td class="strong" data-label="صافي نصيبه"><app-money [value]="r.part.net" [tone]="true" /></td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2">الإجمالي</td>
              <td data-label="نصيبه من الدخل"><app-money [value]="report().total.income" /></td>
              <td data-label="نصيبه من المصاريف"><app-money [value]="report().total.expense" /></td>
              <td class="strong" data-label="صافي نصيبه"><app-money [value]="report().total.net" [tone]="true" /></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="result-band">
        <div>
          <span>صافي النصيب (الفعلي)</span>
          <strong><app-money [value]="report().total.net" [tone]="true" /></strong>
        </div>
        <div>
          <span>نصيبه من فلوس لسه مستحقة عند العملاء</span>
          <strong class="warn-text"><app-money [value]="report().total.due" /></strong>
        </div>
        <div>
          <span>صافيه لو العملاء دفعوا الباقي</span>
          <strong><app-money [value]="report().total.expectedNet" [tone]="true" /></strong>
        </div>
      </div>
      <p class="hint">
        طريقة الحساب: (الفلوس اللي اتقبضت فعلاً للمعدة − مصاريف المعدة) × نصيبه فيها، وبعدين بنجمع كل المعدات.
        الفلوس اللي لسه مستحقة مش بتدخل في الصافي لحد ما تتقبض.
      </p>
    }
  `,
})
export class ShareReport {
  private readonly store = inject(DataStore);
  readonly lines = input.required<ShareInput[]>();
  readonly period = input.required<Period>();

  protected readonly report = computed(() =>
    shareReport(this.lines(), this.store.entries(), this.store.equipmentMap(), this.period()),
  );
  protected readonly icon = equipmentIcon;
  protected readonly label = shareLabel;
  protected readonly pct = sharePercent;
  protected readonly money = formatMoney;
}
