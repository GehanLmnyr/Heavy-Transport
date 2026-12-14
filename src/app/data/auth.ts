import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { Session } from '@supabase/supabase-js';
import { backend, supabase } from './backend';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly mode = backend.mode;
  readonly session = signal<Session | null>(null);
  readonly canUseData = computed(() => this.mode === 'local' || !!this.session());
  readonly ready: Promise<void>;

  constructor() {
    if (!supabase) {
      this.ready = Promise.resolve();
      return;
    }
    this.ready = supabase.auth.getSession().then(({ data }) => this.session.set(data.session));
    supabase.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  async login(email: string, password: string): Promise<string | null> {
    if (!supabase) return null;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) return null;
    if (/invalid login/i.test(error.message)) return 'الإيميل أو كلمة السر غلط.';
    if (/email not confirmed/i.test(error.message)) return 'الإيميل ده لسه ماتأكدش. أكّده من Supabase الأول.';
    return 'مش قادرين ندخل: ' + error.message;
  }

  async logout(): Promise<void> {
    await supabase?.auth.signOut();
  }
}

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  if (auth.mode === 'local') return true;
  await auth.ready;
  return auth.session() ? true : inject(Router).parseUrl('/login');
};
