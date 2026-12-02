// Lógica pura da versão: sem Angular nem rede, para se testar facilmente.

export interface VersionInfo {
  version: string;
  build: number;
  sha: string;
  builtAt: string;
}

/**
 * dev: versão de desenvolvimento · checking: ainda a perguntar ao servidor · latest: é a mais recente ·
 * outdated: há uma mais nova no servidor · unknown: sem rede, não deu para saber.
 */
export type VersionStatus = 'dev' | 'checking' | 'latest' | 'outdated' | 'unknown';

/** Lê a resposta do servidor (version.json); null se não for uma versão válida. */
export function parseVersion(raw: unknown): VersionInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const { version, build, sha, builtAt } = raw as Record<string, unknown>;
  if (typeof version !== 'string' || typeof build !== 'number' || !Number.isFinite(build)) return null;
  return { version, build, sha: typeof sha === 'string' ? sha : '', builtAt: typeof builtAt === 'string' ? builtAt : '' };
}

/** Compara a versão que está a correr com a do servidor (`latest`: null enquanto se pergunta, 'offline' se falhou). */
export function versionStatus(current: VersionInfo, latest: VersionInfo | 'offline' | null): VersionStatus {
  if (current.build === 0) return 'dev';
  if (latest === null) return 'checking';
  if (latest === 'offline') return 'unknown';
  return latest.build > current.build ? 'outdated' : 'latest';
}
