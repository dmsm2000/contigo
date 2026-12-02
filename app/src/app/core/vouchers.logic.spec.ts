import { describe, expect, it } from 'vitest';
import {
  activeVouchers,
  availableToMe,
  cleanVoucherText,
  doneVouchers,
  expiresSoon,
  formatVoucherDate,
  heldBy,
  afterDone,
  usesLeft,
  isExpired,
  pendingForMe,
  toVoucher,
  Voucher,
  VoucherRow,
} from './vouchers.logic';

const EU = 'eu';
const ELA = 'ela';

function v(partial: Partial<Voucher> & { id: string }): Voucher {
  return {
    createdBy: EU,
    forUser: ELA,
    title: 'Vale',
    details: null,
    emoji: '🎟️',
    status: 'open',
    validUntil: null,
    uses: 1,
    used: 0,
    requestedAt: null,
    doneAt: null,
    createdAt: '2026-12-01T10:00:00Z',
    ...partial,
  };
}

describe('toVoucher', () => {
  it('passa os nomes da base de dados para os da app', () => {
    const row: VoucherRow = {
      id: '1',
      created_by: EU,
      for_user: ELA,
      title: 'Massagem',
      details: '20 minutos',
      emoji: '💆',
      status: 'requested',
      valid_until: '2027-01-01',
      uses: 3,
      used: 1,
      requested_at: '2026-12-02T10:00:00Z',
      done_at: null,
      created_at: '2026-12-01T10:00:00Z',
    };
    expect(toVoucher(row)).toEqual({
      id: '1',
      createdBy: EU,
      forUser: ELA,
      title: 'Massagem',
      details: '20 minutos',
      emoji: '💆',
      status: 'requested',
      validUntil: '2027-01-01',
      uses: 3,
      used: 1,
      requestedAt: '2026-12-02T10:00:00Z',
      doneAt: null,
      createdAt: '2026-12-01T10:00:00Z',
    });
  });
});

describe('cleanVoucherText', () => {
  it('tira espaços a mais e linhas em branco seguidas', () => {
    expect(cleanVoucherText('  Uma   massagem  \n\n\n\n de 20 min ', 80)).toBe('Uma massagem\n\nde 20 min');
  });
  it('diz quando fica vazio ou passa do limite', () => {
    expect(cleanVoucherText('   \n ', 80)).toBe('empty');
    expect(cleanVoucherText('x'.repeat(81), 80)).toBe('tooLong');
  });
});

describe('validade', () => {
  it('o último dia ainda vale; o dia seguinte já não', () => {
    expect(isExpired({ validUntil: '2026-12-02' }, '2026-12-02')).toBe(false);
    expect(isExpired({ validUntil: '2026-12-02' }, '2026-12-03')).toBe(true);
    expect(isExpired({ validUntil: null }, '2099-01-01')).toBe(false);
  });
  it('acaba em breve até 7 dias antes, e nunca depois de acabar', () => {
    expect(expiresSoon({ validUntil: '2026-12-09' }, '2026-12-02')).toBe(true);
    expect(expiresSoon({ validUntil: '2026-12-10' }, '2026-12-02')).toBe(false);
    expect(expiresSoon({ validUntil: '2026-12-01' }, '2026-12-02')).toBe(false);
    expect(expiresSoon({ validUntil: null }, '2026-12-02')).toBe(false);
  });
});

describe('listas', () => {
  const all = [
    v({ id: 'a', createdBy: ELA, forUser: EU, createdAt: '2026-12-01T10:00:00Z' }),
    v({ id: 'b', createdBy: ELA, forUser: EU, createdAt: '2026-12-03T10:00:00Z' }),
    v({ id: 'c', createdBy: ELA, forUser: EU, status: 'requested', createdAt: '2026-11-01T10:00:00Z' }),
    v({ id: 'd', createdBy: ELA, forUser: EU, validUntil: '2026-12-20', createdAt: '2026-11-02T10:00:00Z' }),
    v({ id: 'e', createdBy: ELA, forUser: EU, status: 'done', doneAt: '2026-12-02T10:00:00Z' }),
    v({ id: 'f', createdBy: EU, forUser: ELA }),
    v({ id: 'g', createdBy: EU, forUser: ELA, status: 'requested' }),
    v({ id: 'h', createdBy: EU, forUser: ELA, status: 'done', doneAt: '2026-12-04T10:00:00Z' }),
  ];

  it('"os meus" são os que me deram, sem os cumpridos: pedidos primeiro, depois os que acabam primeiro, depois os novos', () => {
    expect(activeVouchers(all, EU, 'mine').map((x) => x.id)).toEqual(['c', 'd', 'b', 'a']);
  });
  it('"que dei" são os que eu dei, sem os cumpridos', () => {
    expect(activeVouchers(all, EU, 'given').map((x) => x.id)).toEqual(['g', 'f']);
  });
  it('o histórico tem os cumpridos dos dois, do mais recente para o mais antigo', () => {
    expect(doneVouchers(all).map((x) => x.id)).toEqual(['h', 'e']);
  });
  it('conta os pedidos que tenho de cumprir e os vales que posso usar', () => {
    expect(pendingForMe(all, EU)).toBe(1);
    expect(availableToMe(all, EU, '2026-12-02')).toBe(4);
    expect(availableToMe(all, EU, '2026-12-25')).toBe(3);
  });
  it('sem sessão, não há nada de ninguém', () => {
    expect(activeVouchers(all, null, 'mine')).toEqual([]);
    expect(pendingForMe(all, null)).toBe(0);
  });
});

describe('formatVoucherDate', () => {
  const now = new Date('2026-12-02T10:00:00');
  it('este ano: só o dia e o mês, com o mês em letras', () => {
    expect(formatVoucherDate('2026-12-07', 'pt', now)).toBe('7 dez');
  });
  it('outro ano: junta o ano, sem trocar o mês por números', () => {
    expect(formatVoucherDate('2027-02-14', 'pt', now)).toBe('14 fev 2027');
  });
});

describe('heldBy', () => {
  it('os vales que a pessoa tem: sem os cumpridos nem os fora de prazo, os pedidos primeiro', () => {
    const all = [
      v({ id: 'a', forUser: ELA, createdAt: '2026-12-01T10:00:00Z' }),
      v({ id: 'b', forUser: ELA, createdAt: '2026-12-03T10:00:00Z' }),
      v({ id: 'c', forUser: ELA, status: 'requested', createdAt: '2026-11-01T10:00:00Z' }),
      v({ id: 'd', forUser: ELA, status: 'done' }),
      v({ id: 'e', forUser: ELA, validUntil: '2026-12-01' }),
      v({ id: 'f', forUser: EU }),
    ];
    expect(heldBy(all, ELA, '2026-12-02').map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(heldBy(all, EU, '2026-12-02').map((x) => x.id)).toEqual(['f']);
  });
});

describe('vales de várias vezes', () => {
  it('conta o que falta', () => {
    expect(usesLeft({ uses: 3, used: 1 })).toBe(2);
    expect(usesLeft({ uses: 1, used: 1 })).toBe(0);
  });
  it('cumprir conta uma vez e volta a "por usar" enquanto faltarem vezes', () => {
    const next = afterDone(v({ id: 'a', uses: 3, used: 1, status: 'requested', requestedAt: '2026-12-02T10:00:00Z' }));
    expect(next).toMatchObject({ used: 2, status: 'open', requestedAt: null });
  });
  it('na última vez fica cumprido', () => {
    const next = afterDone(v({ id: 'a', uses: 3, used: 2, status: 'requested' }));
    expect(next.used).toBe(3);
    expect(next.status).toBe('done');
    expect(next.doneAt).not.toBeNull();
  });
  it('um vale normal fica cumprido à primeira', () => {
    expect(afterDone(v({ id: 'a' })).status).toBe('done');
  });
});
