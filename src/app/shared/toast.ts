import { Component, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly current = signal<{ text: string; kind: 'ok' | 'error' } | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  ok(text: string) {
    this.show(text, 'ok');
  }

  error(text: string) {
    this.show(text, 'error');
  }

  private show(text: string, kind: 'ok' | 'error') {
    clearTimeout(this.timer);
    this.current.set({ text, kind });
    this.timer = setTimeout(() => this.current.set(null), kind === 'error' ? 7000 : 3000);
  }
}

@Component({
  selector: 'app-toast',
  template: `
    @if (toast.current(); as t) {
      <div class="toast" [class.error]="t.kind === 'error'" role="status" aria-live="polite" (click)="toast.current.set(null)">
        {{ t.kind === 'ok' ? '✓' : '⚠' }} {{ t.text }}
      </div>
    }
  `,
})
export class Toast {
  protected readonly toast = inject(ToastService);
}
