import { describe, expect, it } from 'vitest';
import {
  activeMoments,
  checkVideo,
  isVideoFile,
  videoExtension,
  cleanCaption,
  Moment,
  momentPaths,
  MomentView,
  timeLeft,
  toMoment,
  unseenMoments,
  viewOf,
  videoType,
  unseenFirst,
  isOnline,
  shortAgo,
  MomentReply,
  repliesOf,
  unreadReplies,
  cleanReply,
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
  it('o tipo gravado sai da extensão, nunca de um que o armazenamento recuse', () => {
    expect(videoType(videoExtension('', 'IMG_1.MOV'))).toBe('video/quicktime');
    expect(videoType(videoExtension('video/x-m4v', 'a.m4v'))).toBe('video/mp4');
    expect(videoType(videoExtension('video/webm'))).toBe('video/webm');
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
  it('na barra, os por ver vêm primeiro', () => {
    const dela = activeMoments(all, NOW, ELA);
    expect(unseenFirst(dela, views, EU).map((x) => x.id)).toEqual(['b', 'a']);
    expect(unseenFirst(dela, [], EU).map((x) => x.id)).toEqual(['a', 'b']);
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
  it('há quanto tempo, em curto', () => {
    const ago = (minutes: number) => shortAgo(new Date(NOW - minutes * 60_000).toISOString(), NOW);
    expect(ago(0)).toEqual({ unit: 'now', n: 0 });
    expect(ago(59)).toEqual({ unit: 'min', n: 59 });
    expect(ago(150)).toEqual({ unit: 'hour', n: 2 });
    expect(ago(60 * 24 * 3)).toEqual({ unit: 'day', n: 3 });
    expect(ago(-5)).toEqual({ unit: 'now', n: 0 });
  });
  it('online só com notícias dos últimos dois minutos', () => {
    expect(isOnline(new Date(NOW - 90_000).toISOString(), NOW)).toBe(true);
    expect(isOnline(new Date(NOW - 130_000).toISOString(), NOW)).toBe(false);
    expect(isOnline(null, NOW)).toBe(false);
  });
});

describe('cleanCaption', () => {
  it('tira espaços; vazia fica sem legenda; comprida demais é recusada', () => {
    expect(cleanCaption('  olá   amor  ')).toBe('olá amor');
    expect(cleanCaption('   ')).toBeNull();
    expect(cleanCaption('x'.repeat(81))).toBe('tooLong');
  });
});

describe('respostas', () => {
  const r = (id: string, author: string, createdAt: string, momentId = 'a'): MomentReply => ({ id, momentId, author, body: id, createdAt });
  const all = [r('2', ELA, '2026-12-06T11:00:00Z'), r('1', EU, '2026-12-06T10:00:00Z'), r('3', ELA, '2026-12-06T11:30:00Z', 'b')];
  it('as de um momento, por ordem', () => {
    expect(repliesOf(all, 'a').map((x) => x.id)).toEqual(['1', '2']);
  });
  it('por ler: só as do outro, depois da última que li', () => {
    expect(unreadReplies(all, 'a', EU, undefined)).toBe(1);
    expect(unreadReplies(all, 'a', EU, '2026-12-06T11:00:00Z')).toBe(0);
    expect(unreadReplies(all, 'a', ELA, '2026-12-06T09:00:00Z')).toBe(1);
  });
  it('limpa espaços; vazia não se envia', () => {
    expect(cleanReply('  que   lindo ')).toBe('que lindo');
    expect(cleanReply('  ')).toBeNull();
    expect(cleanReply('x'.repeat(400))).toHaveLength(300);
  });
});
