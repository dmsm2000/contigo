import { describe, expect, it } from 'vitest';
import { parseVersion, VersionInfo, versionStatus } from './version.logic';

const v = (build: number): VersionInfo => ({ version: `1.0.${build}`, build, sha: 'abc1234', builtAt: '2026-12-02T14:00:00Z' });

describe('versionStatus', () => {
  it('em desenvolvimento não compara', () => {
    expect(versionStatus(v(0), v(50))).toBe('dev');
  });
  it('enquanto pergunta ao servidor, está a verificar; sem rede, não sabe', () => {
    expect(versionStatus(v(10), null)).toBe('checking');
    expect(versionStatus(v(10), 'offline')).toBe('unknown');
  });
  it('é a mais recente quando o servidor não tem número maior', () => {
    expect(versionStatus(v(10), v(10))).toBe('latest');
    expect(versionStatus(v(11), v(10))).toBe('latest');
  });
  it('há uma mais nova quando o servidor tem número maior', () => {
    expect(versionStatus(v(10), v(11))).toBe('outdated');
  });
});

describe('parseVersion', () => {
  it('lê o que o servidor devolve', () => {
    expect(parseVersion({ version: '1.0.7', build: 7, sha: 'abc', builtAt: 'x' })).toEqual({ version: '1.0.7', build: 7, sha: 'abc', builtAt: 'x' });
  });
  it('recusa o que não é uma versão (por exemplo, o index.html do 404)', () => {
    expect(parseVersion(null)).toBeNull();
    expect(parseVersion('<html>')).toBeNull();
    expect(parseVersion({ version: '1', build: 'x' })).toBeNull();
  });
});
