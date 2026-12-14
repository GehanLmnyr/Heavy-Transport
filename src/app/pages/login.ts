import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../data/auth';

@Component({
  selector: 'app-login',
  template: `
    <main class="login">
      <form class="login-card" (submit)="$event.preventDefault(); submit()" novalidate>
        <span class="brand-mark" aria-hidden="true"></span>
        <h1>حسابات المعدات</h1>
        <p class="sub">ادخل بالإيميل وكلمة السر</p>
        <label class="field">
          <span>الإيميل</span>
          <input type="email" dir="ltr" autocomplete="username" [value]="email()" (input)="email.set($any($event.target).value)" />
        </label>
        <label class="field">
          <span>كلمة السر</span>
          <input type="password" dir="ltr" autocomplete="current-password" [value]="password()" (input)="password.set($any($event.target).value)" />
        </label>
        @if (error()) { <p class="field-error">{{ error() }}</p> }
        <button type="submit" class="btn big primary" [disabled]="busy()">{{ busy() ? 'بندخل…' : 'دخول' }}</button>
      </form>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected async submit() {
    if (!this.email() || !this.password()) {
      this.error.set('اكتب الإيميل وكلمة السر.');
      return;
    }
    this.busy.set(true);
    this.error.set(await this.auth.login(this.email().trim(), this.password()));
    this.busy.set(false);
    if (!this.error()) this.router.navigateByUrl('/');
  }
}
