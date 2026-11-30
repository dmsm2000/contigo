import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { addIcons } from 'ionicons';
import { eyeOffOutline, eyeOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { guidePassword } from '../../core/guide-password.logic';
import { GuideService } from '../../core/guide.service';
import { Language, LANGUAGES, LanguageService } from '../../core/language.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-login',
  imports: [IonContent, IonIcon, FormsModule, TranslocoPipe],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly guide = inject(GuideService);
  protected readonly language = inject(LanguageService);

  protected readonly languages = LANGUAGES;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  /** A pista por cima da palavra-passe (só aparece com o email da conta do guia). */
  protected readonly hint = signal<string | null>(null);
  /** Quantas vezes falhou a palavra-passe com cada email: as pistas seguintes chegam com isso. */
  private readonly fails = new Map<string, number>();
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private hintRequest = 0;

  protected email = '';
  protected password = '';

  constructor() {
    addIcons({ eyeOffOutline, eyeOutline });
  }

  protected setLanguage(language: Language): void {
    this.language.set(language);
  }

  protected clearError(): void {
    this.error.set(null);
  }

  /** O email mudou: vê, pouco depois de parar de escrever, se há uma pista para ele. */
  protected emailChanged(): void {
    this.clearError();
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => void this.refreshHint(), 400);
  }

  /** Procura a pista que corresponde ao email e às tentativas falhadas até agora. */
  protected async refreshHint(): Promise<void> {
    clearTimeout(this.hintTimer);
    const email = this.email.trim().toLowerCase();
    const request = ++this.hintRequest;
    if (!EMAIL_PATTERN.test(email)) {
      this.hint.set(null);
      return;
    }
    const hint = await this.guide.loginHint(email, this.fails.get(email) ?? 0);
    // Uma resposta antiga (o email já mudou entretanto) não pode apagar a nova.
    if (request === this.hintRequest) this.hint.set(hint);
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected async signIn(): Promise<void> {
    const email = this.email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      this.error.set('login.errors.invalidEmail');
      return;
    }
    if (!this.password) {
      this.error.set('login.errors.passwordRequired');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      // A conta do guia entra com a palavra-passe curta: a app completa-a antes de a enviar (as outras vão como estão).
      const password = (await this.guide.isGuideEmail(email)) ? guidePassword(this.password) : this.password;
      await this.auth.signIn(email, password);
      this.password = '';
      await this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error) {
      if (isWrongCredentials(error) && !isNetworkError(error)) {
        this.fails.set(email, (this.fails.get(email) ?? 0) + 1);
        void this.refreshHint();
      }
      this.error.set(
        isNetworkError(error)
          ? 'login.errors.offline'
          : isWrongCredentials(error)
            ? 'login.errors.wrongCredentials'
            : 'login.errors.generic',
      );
    } finally {
      this.busy.set(false);
    }
  }
}

/** Não houve resposta do Supabase (sem rede, ou sem internet no wifi): a palavra-passe nem chegou a ser vista. */
function isNetworkError(error: unknown): boolean {
  return !navigator.onLine || isAuthRetryableFetchError(error);
}

function isWrongCredentials(error: unknown): boolean {
  const details = error as { code?: string; message?: string; status?: number } | null;
  return (
    details?.code === 'invalid_credentials' ||
    /invalid login credentials/i.test(details?.message ?? '') ||
    details?.status === 400
  );
}
