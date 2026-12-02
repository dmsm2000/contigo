// Gera supabase/functions/_shared/push-texts.ts a partir das traduções da app (public/i18n), para os avisos do telemóvel
// dizerem exatamente o que diz o sininho. Corre a partir de app/:  node scripts/make-push-texts.mjs
// Depois de mudar uma frase das novidades, corre-o e gera outra vez os ficheiros do painel (node scripts/bundle-functions.mjs).
import { readFileSync, writeFileSync } from 'node:fs';

const langs = ['pt', 'es', 'en'];
const out = {};
for (const lang of langs) {
  const d = JSON.parse(readFileSync(`public/i18n/${lang}.json`, 'utf8'));
  const kinds = {};
  for (const [key, text] of Object.entries(d.activity.kind)) {
    // O aviso é de uma novidade de cada vez: usa-se a frase do singular.
    if (key.endsWith('_other')) continue;
    kinds[key.replace(/_one$/, '')] = text.replace(/\{\{(\w+)\}\}/g, '{$1}');
  }
  out[lang] = {
    kinds,
    category: d.expenses.category,
    mode: d.plan.legs.modes,
    status: d.activity.status,
    direction: d.activity.direction,
    at: d.meeting.at,
    aTrip: d.activity.aTrip,
    theOther: d.activity.theOther,
  };
}
writeFileSync(
  'supabase/functions/_shared/push-texts.ts',
  `// GERADO por scripts/make-push-texts.mjs a partir de public/i18n. Não editar à mão.\nexport const PUSH_TEXTS = ${JSON.stringify(out, null, 2)} as const;\n`,
);
console.log('supabase/functions/_shared/push-texts.ts');
