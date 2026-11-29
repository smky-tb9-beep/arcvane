// Lighthouse audit of key pages against a running preview (default http://localhost:4321).
// Usage: npm run build && npx astro preview   (in another terminal)   then: npm run lh
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const BASE = process.env.LH_BASE ?? 'http://localhost:4321';
const PAGES = ['/', '/work', '/work/smk-residence', '/contact'];
const TARGET = { performance: 0.9, accessibility: 1, 'best-practices': 1, seo: 1 };

const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--enable-unsafe-swiftshader'] });
let failed = false;
for (const formFactor of ['mobile', 'desktop']) {
  for (const p of PAGES) {
    const settings = formFactor === 'desktop'
      ? { formFactor, screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate' }
      : { formFactor, throttlingMethod: 'simulate' };
    const r = await lighthouse(BASE + p, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: Object.keys(TARGET) }, { extends: 'lighthouse:default', settings });
    const c = r.lhr.categories;
    const row = Object.keys(TARGET).map((k) => `${k}=${Math.round(c[k].score * 100)}`).join(' ');
    const bad = Object.entries(TARGET).filter(([k, t]) => c[k].score < t).map(([k]) => k);
    if (bad.length) failed = true;
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${formFactor.padEnd(7)} ${p.padEnd(22)} ${row}`);
    for (const k of bad) {
      const audits = r.lhr.categories[k].auditRefs.map((a) => r.lhr.audits[a.id]).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable').slice(0, 6);
      for (const a of audits) console.log(`       - [${k}] ${a.id}: ${a.displayValue ?? ''} ${a.title}`);
    }
  }
}
await chrome.kill();
process.exit(failed ? 1 : 0);
