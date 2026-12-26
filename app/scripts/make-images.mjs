// Gera os ícones PNG (public/icons) e as imagens de arranque do iOS (public/splash) a partir dos SVG.
// Corre a partir de app/, com o Playwright instalado (não é dependência do projeto):  node scripts/make-images.mjs
// O nome e o lema vêm de scripts/splash-word.svg (letras em curvas): são os mesmos do #splash do index.html, com as mesmas
// proporções, para a passagem da imagem do iOS para a página não saltar. Mudar um obriga a mudar o outro.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const icon = readFileSync('public/icons/icon.svg', 'utf8');
const favicon = readFileSync('public/favicon.svg', 'utf8');
const word = readFileSync('scripts/splash-word.svg', 'utf8');
// Os ícones instalados vão em quadrado (o sistema arredonda) e com folga, para o recorte redondo do Android.
const square = icon.replace('rx="28"', 'rx="0"').replace(/translate\([^)]*\) scale\([^)]*\)/, 'translate(16.8 13.9) scale(0.72)');

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(width, height, html, path, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<!doctype html><style>*{box-sizing:border-box}body{margin:0;width:${width}px;height:${height}px}svg{display:block}</style>${html}`);
  await page.screenshot({ path, omitBackground: transparent });
  console.log(path);
}
const sized = (svg, px) => svg.replace(/width="512" height="512"/, `width="${px}" height="${px}"`);

for (const px of [72, 96, 128, 144, 152, 192, 384, 512]) await shot(px, px, sized(square, px), `public/icons/icon-${px}x${px}.png`);
await shot(180, 180, sized(square, 180), 'public/icons/apple-touch-icon.png');
for (const px of [16, 32, 48]) await shot(px, px, sized(favicon, px), `public/icons/favicon-${px}.png`, true);

const sizes = '1260x2736 1080x2340 1320x2868 1206x2622 1290x2796 1179x2556 1284x2778 1170x2532 1125x2436 1242x2688 828x1792 1242x2208 750x1334';
for (const size of sizes.split(' ')) {
  const [w, h] = size.split('x').map(Number);
  const css = `<style>body{background:#120d0b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
    .icon svg{width:${w * 0.3}px;height:${w * 0.3}px}.word{width:${w * 0.5}px;margin-top:${w * 0.06}px}.motto{fill:#b8a79d}</style>`;
  await shot(w, h, `${css}<div class="icon">${icon}</div>${word}`, `public/splash/splash-dark-${size}.png`);
}
await browser.close();
