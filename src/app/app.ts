import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './data/auth';
import { DataStore } from './data/store';
import { Toast } from './shared/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Toast],
  template: `
    @if (isLogin()) {
      <router-outlet />
    } @else {
      <div class="shell">
        <aside class="side no-print">
          <a routerLink="/" class="brand">
            <span class="brand-mark" aria-hidden="true"></span>
            <span><strong>حسابات المعدات</strong><small>نقل تقيل، جوه وبره مصر</small></span>
          </a>
          <a routerLink="/new" class="nav-cta">➕ سجل دخل أو مصروف</a>
          <nav aria-label="القائمة">
            @for (n of nav; track n.path) {
              <a [routerLink]="n.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: n.path === '/' }">
                <span class="ic" aria-hidden="true">{{ n.icon }}</span>{{ n.label }}
              </a>
            }
          </nav>
          <div class="side-foot">
            @if (store.mode === 'local') {
              <p class="mode-note">وضع التجربة: البيانات محفوظة على الجهاز ده بس. اربط قاعدة البيانات عشان تتحفظ أونلاين.</p>
            } @else {
              <button type="button" class="btn ghost-light" (click)="logout()">خروج</button>
            }
          </div>
        </aside>

        <main class="main">
          @if (store.error(); as err) {
            <div class="alert" role="alert">
              <p>{{ err }}</p>
              <button type="button" class="btn" (click)="store.load()">حاول تاني</button>
            </div>
          }
          @if (store.loaded()) {
            <router-outlet />
          } @else if (store.loading()) {
            <p class="loading">بنحمّل البيانات…</p>
          }
        </main>

        <nav class="bottom-nav no-print" aria-label="القائمة">
          @for (n of mobileNav; track n.path) {
            <a [routerLink]="n.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: n.path === '/' }" [class.cta]="n.path === '/new'">
              <span class="ic" aria-hidden="true">{{ n.icon }}</span><span>{{ n.short }}</span>
            </a>
          }
        </nav>
      </div>
    }
    <app-toast />
  `,
})
export class App {
  protected readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly nav = [
    { path: '/', icon: '🏠', label: 'الرئيسية', short: 'الرئيسية' },
    { path: '/entries', icon: '📒', label: 'كل الحسابات', short: 'الحسابات' },
    { path: '/equipment', icon: '🚜', label: 'المعدات', short: 'المعدات' },
    { path: '/partners', icon: '🤝', label: 'الشركاء', short: 'الشركاء' },
    { path: '/calculator', icon: '🧮', label: 'الحاسبة', short: 'الحاسبة' },
  ];
  protected readonly mobileNav = [
    this.nav[0],
    this.nav[1],
    { path: '/new', icon: '➕', label: 'سجل', short: 'سجل' },
    this.nav[2],
    this.nav[3],
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: '' },
  );
  protected readonly isLogin = computed(() => this.url().startsWith('/login'));

  constructor() {
    effect(() => {
      if (this.auth.canUseData() && !this.store.loaded() && !this.store.loading() && !this.store.error()) {
        untracked(() => this.store.load());
      }
    });
  }

  protected async logout() {
    await this.auth.logout();
    this.store.reset();
    this.router.navigateByUrl('/login');
  }
}
