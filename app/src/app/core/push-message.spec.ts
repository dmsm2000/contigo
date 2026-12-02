import { describe, expect, it } from 'vitest';
import { messageFor, shortDate } from '../../../supabase/functions/_shared/push-message';

describe('shortDate', () => {
  it('um dia, vários dias e meses diferentes', () => {
    expect(shortDate('2026-12-14', null, 'pt')).toBe('14 dez');
    expect(shortDate('2026-12-14', '2026-12-16', 'pt')).toBe('14–16 dez');
    expect(shortDate('2026-12-30', '2027-01-02', 'es')).toBe('30 dic – 2 ene');
    expect(shortDate(undefined, null, 'pt')).toBe('');
  });
});

describe('messageFor', () => {
  it('um vale dado', () => {
    expect(messageFor({ kind: 'voucher_added', data: { title: 'Massagem', emoji: '💆' } }, 'Lucía', 'pt')).toEqual({
      topic: 'vouchers',
      title: 'Vales',
      body: 'Lucía deu-te um vale: 💆 Massagem',
      url: 'us/vouchers',
    });
  });
  it('um vale pedido, na língua de quem recebe', () => {
    expect(messageFor({ kind: 'voucher_requested', data: { title: 'Jantar', emoji: '🍝' } }, 'Diogo', 'es')?.body).toBe('Diogo quiere usar el vale: 🍝 Jantar');
  });
  it('um encontro marcado e cancelado', () => {
    expect(messageFor({ kind: 'meeting_added', data: { start: '2026-12-14', end: '2026-12-16' } }, 'Lucía', 'pt')?.body).toBe('Lucía marcou um encontro: 14–16 dez');
    expect(messageFor({ kind: 'meeting_cancelled', data: { start: '2026-12-14', end: null } }, 'Lucía', 'en')?.body).toBe('Lucía cancelled the meet-up on 14 Dec');
  });
  it('uma despesa, com o valor à portuguesa', () => {
    expect(messageFor({ kind: 'expense', data: { amount: 12.5 } }, 'Lucía', 'pt')?.body).toBe('Lucía registou uma despesa de 12,50 €');
    expect(messageFor({ kind: 'expense', data: { amount: 30 } }, 'Lucía', 'en')?.body).toBe('Lucía logged an expense of €30');
  });
  it('sem nome, usa "o teu amor"', () => {
    expect(messageFor({ kind: 'voucher_done', data: { title: 'X', emoji: '🎁' } }, '', 'pt')?.body).toBe('O teu amor deu o vale como cumprido: 🎁 X');
  });
  it('as novidades sem aviso (viagens, ideias…) dão null', () => {
    expect(messageFor({ kind: 'trip_planned', data: {} }, 'Lucía', 'pt')).toBeNull();
    expect(messageFor({ kind: 'idea_added', data: {} }, 'Lucía', 'pt')).toBeNull();
  });
});
