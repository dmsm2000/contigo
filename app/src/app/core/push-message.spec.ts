import { describe, expect, it } from 'vitest';
import { messageFor, shortDate, unreadFor } from '../../../supabase/functions/_shared/push-message';

describe('shortDate', () => {
  it('um dia, vários dias e meses diferentes', () => {
    expect(shortDate('2026-12-14', null, 'pt')).toBe('14 dez');
    expect(shortDate('2026-12-14', '2026-12-16', 'pt')).toBe('14–16 dez');
    expect(shortDate('2026-12-30', '2027-01-02', 'es')).toBe('30 dic – 2 ene');
    expect(shortDate(undefined, null, 'pt')).toBe('');
  });
});

describe('messageFor', () => {
  const ctx = { actorName: 'Lucía', tripName: 'Salamanca' };

  it('vales: com a mesma frase do sininho', () => {
    expect(messageFor({ kind: 'voucher_added', data: { title: 'Massagem', emoji: '💆' } }, ctx, 'pt')).toEqual({
      topic: 'vouchers',
      title: 'Vales',
      body: 'Lucía deu-te um vale: 💆 «Massagem»',
      url: 'us/vouchers',
    });
    expect(messageFor({ kind: 'voucher_used', data: { title: 'X', emoji: '🎁', uses: 3, used: 1 } }, ctx, 'pt')?.body).toBe('Lucía usou uma vez o vale 🎁 «X» (faltam 2)');
  });
  it('na língua de quem recebe', () => {
    expect(messageFor({ kind: 'voucher_requested', data: { title: 'Jantar', emoji: '🍝' } }, { actorName: 'Diogo' }, 'es')?.body).toBe('Diogo quiere usar el vale 🍝 «Jantar»');
  });
  it('encontros', () => {
    expect(messageFor({ kind: 'meeting_added', data: { start: '2026-12-14', end: '2026-12-16', place: 'madrid' } }, ctx, 'pt')?.body).toBe('Lucía marcou um encontro: Em Madrid, 14–16 dez');
    expect(messageFor({ kind: 'meeting_cancelled', data: { start: '2026-12-14' } }, ctx, 'pt')?.body).toBe('Lucía cancelou o encontro de 14 dez');
  });
  it('despesas e coco, com o valor e a categoria', () => {
    expect(messageFor({ kind: 'expense', data: { amount: 12.5, category: 'food' } }, ctx, 'pt')?.body).toBe('Lucía registou 12,50 € em comida (Salamanca)');
    expect(messageFor({ kind: 'house_in', data: { amount: 50 } }, ctx, 'pt')).toMatchObject({ topic: 'expenses', body: 'Lucía regou o Coqueiro com 50,00 €', url: 'us/house' });
    expect(messageFor({ kind: 'house_out', data: { amount: 5 } }, ctx, 'es')).toMatchObject({ body: 'Lucía sacó 5,00 € del Cocotero' });
    expect(messageFor({ kind: 'deposit', data: { amount: 30 } }, ctx, 'pt')).toMatchObject({ topic: 'expenses', body: 'Lucía pôs 30,00 € no coco', url: 'us/expenses' });
  });
  it('viagens: o sítio, o estado, o transporte e a direção', () => {
    expect(messageFor({ kind: 'trip_planned', data: {} }, ctx, 'pt')).toMatchObject({ topic: 'trips', title: 'Viagens', body: 'Lucía começou a planear Salamanca', url: 'us/trips' });
    expect(messageFor({ kind: 'trip_status', data: { status: 'prepared' } }, ctx, 'pt')?.body).toBe('Lucía passou Salamanca a «preparada»');
    expect(messageFor({ kind: 'leg_added', data: { mode: 'train', direction: 'back' } }, ctx, 'pt')?.body).toBe('Lucía juntou a volta de comboio a Salamanca');
    expect(messageFor({ kind: 'stay_added', data: { name: 'Hotel Mercado' } }, ctx, 'pt')?.body).toBe('Lucía juntou um alojamento a Salamanca: Hotel Mercado');
  });
  it('sem o sítio da viagem, diz "a viagem"', () => {
    expect(messageFor({ kind: 'plan_approved', data: {} }, { actorName: 'Lucía' }, 'pt')?.body).toBe('Lucía aprovou o plano de a viagem');
  });
  it('ideias e sítios por ir', () => {
    expect(messageFor({ kind: 'idea_added', data: { body: 'Ir de comboio' } }, ctx, 'pt')).toMatchObject({ topic: 'ideas', body: 'Lucía deixou uma ideia: «Ir de comboio»', url: 'us/tasks' });
    expect(messageFor({ kind: 'wish_added', data: { name: 'Lisboa' } }, ctx, 'pt')).toMatchObject({ topic: 'ideas', url: 'us/wishlist' });
  });
  it('um toque "estou a pensar em ti"', () => {
    expect(messageFor({ kind: 'thought', data: {} }, ctx, 'pt')).toEqual({ topic: 'thoughts', title: 'Um toque 💗', body: 'Lucía está a pensar em ti 💗', url: 'home' });
    expect(messageFor({ kind: 'thought', data: {} }, ctx, 'en')?.body).toBe('Lucía is thinking of you 💗');
  });
  it('momentos: um novo e um coração', () => {
    expect(messageFor({ kind: 'moment_added', data: {} }, ctx, 'pt')).toEqual({ topic: 'moments', title: 'Momentos 📸', body: 'Lucía partilhou um momento 📸', url: 'home' });
    expect(messageFor({ kind: 'moment_replied', data: { body: '😂' } }, ctx, 'pt')).toMatchObject({ topic: 'moments', body: 'Lucía respondeu a um momento: «😂»', url: 'home' });
    expect(messageFor({ kind: 'moment_loved', data: {} }, ctx, 'pt')?.body).toBe('Lucía adorou o teu momento 💗');
    expect(messageFor({ kind: 'moment_loved', data: {} }, ctx, 'es')?.body).toBe('A Lucía le encanta tu momento 💗');
  });
  it('sem nome, usa "A outra pessoa"', () => {
    expect(messageFor({ kind: 'voucher_done', data: { title: 'X', emoji: '🎁' } }, '', 'pt')?.body).toBe('A outra pessoa deu como cumprido o vale 🎁 «X»');
  });
  it('um tipo que não existe não dá aviso', () => {
    expect(messageFor({ kind: 'qualquer_coisa', data: {} }, ctx, 'pt')).toBeNull();
  });
});

describe('a caminho', () => {
  const ctx = { actorName: 'Diogo' };

  it('cada passo tem aviso, no assunto "journeys", e a volta diz "a casa"', () => {
    const out = messageFor({ kind: 'journey_departed', data: { direction: 'out' } }, ctx, 'pt');
    expect(out).toMatchObject({ topic: 'journeys', title: 'A caminho 🧳', url: 'home', body: 'Diogo vai a caminho 🧳💗' });
    expect(messageFor({ kind: 'journey_landed', data: {} }, ctx, 'pt')?.body).toBe('Diogo já chegou à cidade 📍');
    expect(messageFor({ kind: 'journey_arrived', data: {} }, ctx, 'en')?.body).toBe('Diogo has arrived! 💗');
    expect(messageFor({ kind: 'journey_departed_back', data: {} }, ctx, 'pt')?.body).toBe('Diogo vai a caminho de casa 🧳');
    expect(messageFor({ kind: 'journey_arrived_back', data: {} }, ctx, 'es')?.body).toBe('Diogo ya ha llegado a casa 🏠');
  });

  it('o atraso diz quanto: minutos, horas, horas e minutos', () => {
    const late = (delay: number) => messageFor({ kind: 'journey_delayed', data: { delay } }, ctx, 'pt')?.body;
    expect(late(30)).toBe('Diogo vai atrasado 30 min ⏱️');
    expect(late(60)).toBe('Diogo vai atrasado 1 h ⏱️');
    expect(late(105)).toBe('Diogo vai atrasado 1 h 45 min ⏱️');
  });
});

describe('unreadFor', () => {
  const items = [
    { actor: 'ela', created_at: '2026-12-02T10:00:00Z' },
    { actor: 'ela', created_at: '2026-12-02T09:00:00Z' },
    { actor: 'eu', created_at: '2026-12-02T09:30:00Z' },
    { actor: 'ela', created_at: '2026-12-01T09:00:00Z' },
  ];
  it('conta as dos outros desde a última vez que abriu as novidades', () => {
    expect(unreadFor(items, 'eu', '2026-12-02T08:00:00Z')).toBe(2);
    expect(unreadFor(items, 'eu', '2026-12-02T09:30:00Z')).toBe(1);
  });
  it('sem nunca ter aberto, conta todas as dos outros', () => {
    expect(unreadFor(items, 'eu', null)).toBe(3);
  });
});

describe('messageFor: tarefas', () => {
  it('dada, para os dois e concluída, a abrir o quadro', () => {
    const data = { title: 'Reservar o jantar', task: 'x' };
    expect(messageFor({ kind: 'task_assigned', data }, 'Diogo', 'pt')).toEqual({
      topic: 'tasks',
      title: 'Tarefas ✅',
      body: 'Diogo deu-te uma tarefa: «Reservar o jantar»',
      url: 'us/tasks',
    });
    expect(messageFor({ kind: 'task_shared', data }, 'Diogo', 'es')?.body).toBe('Diogo ha puesto una tarea para los dos: «Reservar o jantar»');
    expect(messageFor({ kind: 'task_done', data }, 'Lucía', 'en')?.body).toBe('Lucía finished the task «Reservar o jantar»');
    expect(messageFor({ kind: 'idea_added', data: { body: 'x' } }, 'Lucía', 'pt')?.url).toBe('us/tasks');
    expect(messageFor({ kind: 'wish_added', data: { name: 'Sintra' } }, 'Lucía', 'pt')?.url).toBe('us/wishlist');
  });
});

