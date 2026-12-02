// Junta cada Edge Function com o que importa de functions/_shared num só ficheiro, para colar no editor do painel do
// Supabase (que só aceita um ficheiro). Corre a partir de app/:  node scripts/bundle-functions.mjs
// Escreve supabase/manual/<função>.painel.ts. Os originais são os de supabase/functions: não se edita o gerado.
import { readFileSync, writeFileSync } from 'node:fs';

const FUNCTIONS = {
  'send-push': ['push-texts', 'push-message'],
  'daily-countdown': ['countdown'],
};

for (const [name, shared] of Object.entries(FUNCTIONS)) {
  const index = readFileSync(`supabase/functions/${name}/index.ts`, 'utf8');
  const lines = index.split('\n');
  const imports = lines.filter((l) => l.startsWith('import ') && !l.includes('_shared/'));
  const header = lines.filter((l, i) => l.startsWith('//') && i < 6);
  const body = lines.filter((l) => !(l.startsWith('import ') || (l.startsWith('//') && lines.indexOf(l) < 6))).join('\n').trim();
  const parts = shared.map((file) => readFileSync(`supabase/functions/_shared/${file}.ts`, 'utf8').replace(/^import .*from '\.\/.*';\n/gm, '').replace(/^export /gm, '').trim());
  const out =
    `// FICHEIRO GERADO por scripts/bundle-functions.mjs (a partir de functions/${name}/index.ts e functions/_shared). Para colar\n` +
    `// no editor do painel do Supabase. Não editar aqui: muda-se nos originais e gera-se outra vez.\n` +
    header.join('\n') + '\n' + imports.join('\n') + '\n\n' + parts.join('\n\n') + '\n\n' + body + '\n';
  writeFileSync(`supabase/manual/${name}.painel.ts`, out);
  console.log(`supabase/manual/${name}.painel.ts`);
}
