import { describe, expect, it } from 'vitest';
import {
  activeMoments,
  checkVideo,
  formatClip,
  isVideoFile,
  videoExtension,
  cleanCaption,
  firstUnseenIndex,
  lastExpiry,
  Moment,
  momentPaths,
  MomentView,
  timeLeft,
  toMoment,
  unseenMoments,
  viewOf,
} from './moments.logic';

const EU = 'eu';
const ELA = 'ela';
const NOW = Date.parse('2026-12-06T12:00:00Z');

function m(id: string, createdBy: string, createdAt: string, expiresAt = '2026-12-07T10:00:00Z'): Moment {
  return { id, createdBy, path: `${createdBy}/${id}.jpg`, thumbPath: `${createdBy}/${id}_t.jpg`, width: 10, height: 10, caption: null, createdAt, expiresAt, kind: 'photo', durationMs: null };
}
const v = (momentId: string, viewer: string, lovedAt: string | null = null): MomentView => ({ momentId, viewer, viewedAt: '2026-12-06T11:00:00Z', lovedAt });

describe('toMoment', () => {
  it('passa os nomes da base de dados para os da app', () => {
    expect(
      toMoment({ id: '1', created_by: EU, path: 'p', thumb_path: 't', width: 4, height: 3, caption: 'olá', created_at: 'c', expires_at: 'e' }),
    ).toEqual({ id: '1', createdBy: EU, path: 'p', thumbPath: 't', width: 4, height: 3, caption: 'olá', createdAt: 'c', expiresAt: 'e', kind: 'photo', durationMs: null });
  });
});

describe('momentPaths', () => {
  it('na pasta de quem partilha; um vídeo guarda a extensão e a miniatura é sempre jpg', () => {
    expect(momentPaths('u1', 'm1')).toEqual({ path: 'u1/m1.jpg', thumbPath: 'u1/m1_t.jpg' });
    expect(momentPaths('u1', 'm1', 'mov')).toEqual({ path: 'u1/m1.mov', thumbPath: 'u1/m1_t.jpg' });
  });
});

describe('vídeos', () => {
  it('reconhece vídeos pelo tipo ou pelo nome', () => {
    expect(isVideoFile({ type: 'video/quicktime', name: 'IMG_1.MOV' })).toBe(true);
    expect(isVideoFile({ type: '', name: 'clip.mp4' })).toBe(true);
    expect(isVideoFile({ type: 'image/jpeg', name: 'IMG_1.JPG' })).toBe(false);
  });
  it('a extensão a guardar', () => {
    expect(videoExtension('video/quicktime')).toBe('mov');
    expect(videoExtension('', 'IMG_2.MOV')).toBe('mov');
    expect(videoExtension('video/webm')).toBe('webm');
    expect(videoExtension('video/mp4')).toBe('mp4');
  });
  it('até 30 s (com meio segundo de folga) e até 50 MB', () => {
    expect(checkVideo(20 * 1024 * 1024, 30_200)).toBe('ok');
    expect(checkVideo(20 * 1024 * 1024, 31_000)).toBe('videoTooLong');
    expect(checkVideo(60 * 1024 * 1024, 10_000)).toBe('videoTooBig');
  });
  it('a duração como "0:23"', () => {
    expect(formatClip(23_400)).toBe('0:23');
    expect(formatClip(30_000)).toBe('0:30');
    expect(formatClip(800)).toBe('0:01');
  });
});

describe('activeMoments', () => {
  const all = [
    m('b', ELA, '2026-12-06T10:00:00Z'),
    m('a', ELA, '2026-12-06T09:00:00Z'),
    m('x', ELA, '2026-12-05T09:00:00Z', '2026-12-06T09:00:00Z'),
    m('c', EU, '2026-12-06T08:00:00Z'),
  ];
  it('só os vivos, do mais antigo para o mais recente', () => {
    expect(activeMoments(all, NOW).map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });
  it('de uma pessoa', () => {
    expect(activeMoments(all, NOW, ELA).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('vistos', () => {
  const all = [m('a', ELA, '2026-12-06T09:00:00Z'), m('b', ELA, '2026-12-06T10:00:00Z'), m('c', EU, '2026-12-06T08:00:00Z')];
  const views = [v('a', EU)];
  it('os do outro que ainda não vi (nunca os meus)', () => {
    expect(unseenMoments(all, views, EU, NOW).map((x) => x.id)).toEqual(['b']);
    expect(unseenMoments(all, [], ELA, NOW).map((x) => x.id)).toEqual(['c']);
    expect(unseenMoments(all, views, null, NOW)).toEqual([]);
  });
  it('começa no primeiro por ver; se já vi tudo, no primeiro', () => {
    const dela = activeMoments(all, NOW, ELA);
    expect(firstUnseenIndex(dela, views, EU)).toBe(1);
    expect(firstUnseenIndex(dela, [v('a', EU), v('b', EU)], EU)).toBe(0);
  });
  it('quem viu o quê', () => {
    expect(viewOf(views, 'a', EU)).toEqual(v('a', EU));
    expect(viewOf(views, 'a', ELA)).toBeNull();
  });
});

describe('tempo', () => {
  it('quanto falta para desaparecer', () => {
    expect(timeLeft('2026-12-06T14:30:00Z', NOW)).toEqual({ h: 2, m: 30 });
    expect(timeLeft('2026-12-06T11:00:00Z', NOW)).toEqual({ h: 0, m: 0 });
  });
  it('o que desaparece mais tarde', () => {
    expect(lastExpiry([m('a', EU, 'x', '2026-12-07T01:00:00Z'), m('b', EU, 'x', '2026-12-07T05:00:00Z')])).toBe('2026-12-07T05:00:00Z');
    expect(lastExpiry([])).toBeNull();
  });
});

describe('cleanCaption', () => {
  it('tira espaços; vazia fica sem legenda; comprida demais é recusada', () => {
    expect(cleanCaption('  olá   amor  ')).toBe('olá amor');
    expect(cleanCaption('   ')).toBeNull();
    expect(cleanCaption('x'.repeat(81))).toBe('tooLong');
  });
});
