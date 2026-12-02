// Carimba a versão da app: src/app/core/version.ts (o que está dentro da app) e public/version.json (o que está no
// servidor, para a app saber se há uma versão mais nova). Corre no deploy. A versão é "<maior>.<menor>.<número do deploy>":
// o maior.menor vem do package.json (muda-se à mão numa novidade grande) e o número sobe sozinho a cada deploy.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [major, minor] = JSON.parse(readFileSync('package.json', 'utf8')).version.split('.');

function git(command) {
  try {
    return execSync(`git ${command}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

const build = Number(process.env.GITHUB_RUN_NUMBER || git('rev-list --count HEAD') || 0);
const sha = (process.env.GITHUB_SHA || git('rev-parse HEAD') || 'local').slice(0, 7);
const info = { version: `${major}.${minor}.${build}`, build, sha, builtAt: new Date().toISOString() };

writeFileSync(
  'src/app/core/version.ts',
  `// Carimbado no deploy por scripts/write-version.mjs. Em desenvolvimento fica o valor de "dev".
export const APP_VERSION = ${JSON.stringify(info, null, 2)};
`,
);
writeFileSync('public/version.json', JSON.stringify(info) + '\n');
console.log(`Versão ${info.version} (${info.sha})`);
