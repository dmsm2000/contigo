import { inject, Injectable } from '@angular/core';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

const KEY = 'contigo.guide';

/**
 * Diz se a conta que entrou é a do guia (a conta só para o puzzle): essa abre o guia em vez da app dos dois.
 * A resposta fica guardada no telemóvel, para abrir no sítio certo mesmo sem rede.
 */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private checked: { userId: string; result: Promise<boolean> } | null = null;

  /** Verdadeiro se a conta de agora é a do guia. Pergunta uma vez por conta. */
  isGuide(): Promise<boolean> {
    const userId = this.auth.userId();
    if (!userId) return Promise.resolve(false);
    if (this.checked?.userId !== userId) this.checked = { userId, result: this.ask(userId) };
    return this.checked.result;
  }

  /**
   * A pista do ecrã de entrada para este email: só existe se for o email da conta do guia (para os outros vem vazia).
   * `fails` são as tentativas falhadas até agora: as pistas seguintes chegam com elas. Sem rede, sem pista.
   */
  async loginHint(email: string, fails: number): Promise<string | null> {
    const { data, error } = await this.supabase.rpc('guide_login_hint', { p_email: email, p_fails: fails });
    return error || typeof data !== 'string' || !data ? null : data;
  }

  /** Este email é o da conta do guia? Sem rede (ou em caso de dúvida), não. */
  async isGuideEmail(email: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('is_guide_email', { p_email: email });
    return !error && data === true;
  }

  private async ask(userId: string): Promise<boolean> {
    const remembered = this.remembered(userId);
    // Sem a sessão renovada (sem rede) um pedido iria como anónimo: vale o que ficou guardado.
    if (this.auth.stale()) return remembered ?? false;
    const { data, error } = await this.supabase.from('guide_accounts').select('user_id').eq('user_id', userId).maybeSingle();
    if (error) return remembered ?? false;
    const guide = !!data;
    try {
      localStorage.setItem(`${KEY}:${userId}`, guide ? '1' : '0');
    } catch {
      // Sem armazenamento: só não fica lembrado.
    }
    return guide;
  }

  private remembered(userId: string): boolean | null {
    try {
      const value = localStorage.getItem(`${KEY}:${userId}`);
      return value === null ? null : value === '1';
    } catch {
      return null;
    }
  }
}
