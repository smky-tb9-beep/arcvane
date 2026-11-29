import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Guards CI: a package that is installed locally but not declared in package.json
// makes `npm ci` on GitHub skip it and the build fail.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const declared = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
const BUILTIN = /^(node:|astro:|virtual:)/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|mjs|astro)$/.test(p) ? [p] : [];
  });
}

const packageOf = (spec: string) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);

describe('declared dependencies', () => {
  it('every imported package is listed in package.json', () => {
    const sources = [...files('src'), ...files('tests'), ...files('scripts'), 'astro.config.mjs', 'playwright.config.ts', 'vitest.config.ts'];
    const missing = new Set<string>();
    for (const f of sources) {
      const code = readFileSync(f, 'utf8');
      for (const m of code.matchAll(/(?:import|from)\s*\(?\s*['"]([^'"./][^'"]*)['"]/g)) {
        const spec = m[1];
        if (BUILTIN.test(spec)) continue;
        const name = packageOf(spec);
        if (name === 'astro' || declared.has(name)) continue;
        missing.add(`${name} (in ${f})`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
