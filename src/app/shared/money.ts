import { Component, computed, input } from '@angular/core';

const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function formatMoney(v: number): string {
  return fmt.format(Math.round((v || 0) * 100) / 100);
}

/** مبلغ بالجنيه. tone = يلوّن الموجب أخضر والسالب أحمر */
@Component({
  selector: 'app-money',
  template: `<bdi dir="ltr" class="num">{{ text() }}</bdi> <span class="cur">ج.م</span>`,
  host: {
    class: 'money',
    '[class.pos]': 'tone() && value() > 0.004',
    '[class.neg]': 'tone() && value() < -0.004',
  },
})
export class Money {
  readonly value = input.required<number>();
  readonly tone = input(false);
  protected readonly text = computed(() => formatMoney(this.value()));
}
