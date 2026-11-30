import { inject, Injectable, signal } from '@angular/core';
import { GuideState } from './guide.logic';
import { SupabaseService } from './supabase.service';

const BUCKET = 'guide';
const URL_TTL_SECONDS = 60 * 60;

/**
 * O puzzle do guia: o passo de agora vem do servidor, que também confere as respostas (nunca estão no telemóvel).
 * Cada resposta devolve o estado novo.
 */
@Injectable({ providedIn: 'root' })
export class GuidePuzzleService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly urls = new Map<string, string>();

  readonly state = signal<GuideState | null>(null);
  /** O último pedido não chegou ao servidor (sem rede). */
  readonly offline = signal(false);
  readonly busy = signal(false);

  async load(): Promise<void> {
    await this.call('guide_state');
  }

  /** Responde ao passo de agora. Devolve se estava certa, ou nulo se o pedido falhou. */
  async answer(value: string | string[]): Promise<boolean | null> {
    const state = await this.call('guide_answer', { p_answer: value });
    return state ? state.correct === true : null;
  }

  /** Um toque (ou o dedo mantido) nos passos que só pedem isso. */
  async advance(): Promise<boolean> {
    return !!(await this.call('guide_advance'));
  }

  /** Salta o passo de agora com o código secreto. Devolve se o código estava certo. */
  async skip(code: string): Promise<boolean> {
    const state = await this.call('guide_skip', { p_code: code });
    return state?.skipped === true;
  }

  /** No fim do puzzle, volta ao princípio. Devolve se voltou. */
  async restart(): Promise<boolean> {
    return !!(await this.call('guide_restart'));
  }

  /** O link temporário de uma imagem do guia. */
  async imageUrl(path: string): Promise<string | null> {
    const cached = this.urls.get(path);
    if (cached) return cached;
    const { data, error } = await this.supabase.storage.from(BUCKET).createSignedUrl(path, URL_TTL_SECONDS);
    if (error || !data) return null;
    this.urls.set(path, data.signedUrl);
    return data.signedUrl;
  }

  private async call(fn: string, args?: Record<string, unknown>): Promise<GuideState | null> {
    if (this.busy()) return null;
    this.busy.set(true);
    try {
      const { data, error } = await this.supabase.rpc(fn, args);
      if (error || !data) {
        this.offline.set(true);
        return null;
      }
      this.offline.set(false);
      const state = data as GuideState;
      this.state.set(state);
      return state;
    } catch {
      this.offline.set(true);
      return null;
    } finally {
      this.busy.set(false);
    }
  }
}
