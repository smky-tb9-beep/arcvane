// Generates cover + gallery images for the clearly-labelled concept projects (until real work replaces them).
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';

const inter = readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64');
const css = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:1600px;height:1000px;font-family:Inter;overflow:hidden}`;

const concepts = [
  { slug: 'lumen-assist', bg: '#0b0f14', fg: '#e8f0ff', accent: '#6ea8ff', kicker: 'AI ASSISTANT · CONCEPT', title: 'Lumen<br>Assist', lines: ['Answers patients 24/7', 'Books appointments', 'Hands off to staff'] },
  { slug: 'northline-seo', bg: '#f2efe8', fg: '#141414', accent: '#ff5a1f', kicker: 'SEO · CONCEPT', title: 'North<br>line', lines: ['Technical audit', 'Local search', 'Content engine'] },
  { slug: 'pulse-social', bg: '#14081f', fg: '#fbefff', accent: '#ff4fd8', kicker: 'SOCIAL · CONCEPT', title: 'Pulse<br>Social', lines: ['Short-form video', 'Paid campaigns', 'Community'] },
];

const page = (c, variant) => `<html><head><style>${css}
body{background:${c.bg};color:${c.fg};padding:80px;display:grid;grid-template-columns:1.2fr 1fr;gap:60px}
.k{font-family:monospace;letter-spacing:.2em;font-size:20px;color:${c.accent}}
h1{font-size:${variant === 0 ? 190 : 120}px;line-height:.86;letter-spacing:-.05em;font-weight:800;margin-top:40px}
.card{border-radius:28px;background:${c.fg}10;border:1px solid ${c.fg}22;padding:40px;display:flex;flex-direction:column;gap:22px;align-self:center}
.row{display:flex;justify-content:space-between;font-size:30px;padding-bottom:18px;border-bottom:1px solid ${c.fg}22}
.dot{width:18px;height:18px;border-radius:9px;background:${c.accent};display:inline-block;margin-right:14px}
.bar{height:14px;border-radius:7px;background:${c.accent}}
.tag{position:absolute;left:80px;bottom:60px;font-family:monospace;font-size:18px;letter-spacing:.15em;opacity:.6}
</style></head><body>
<div><p class="k">${c.kicker}</p><h1>${c.title}</h1></div>
<div class="card">${variant === 2
    ? [80, 55, 92, 40, 70].map((w) => `<div class="bar" style="width:${w}%"></div>`).join('')
    : c.lines.map((l, i) => `<div class="row"><span><i class="dot"></i>${l}</span><span>0${i + 1}</span></div>`).join('')}</div>
<p class="tag">ARCSTEAD STUDIO CONCEPT — NOT A CLIENT PROJECT</p>
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
for (const c of concepts) {
  const dir = `src/assets/work/${c.slug}`;
  await mkdir(dir, { recursive: true });
  for (const [i, name] of ['cover', 'shot-1', 'shot-2'].entries()) {
    await p.setContent(page(c, i));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 });
  }
}
await browser.close();
console.log('concept images written');
