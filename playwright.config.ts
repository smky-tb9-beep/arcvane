import { defineConfig, devices } from '@playwright/test';

// Uses the locally installed Chrome (no Playwright browser download).
// SwiftShader gives headless Chrome a software WebGL2 so 3D scenes can be tested.
const chrome = { channel: 'chrome' as const, launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  // Software-rendered WebGL is CPU heavy; more workers starve each other.
  workers: 3,
  // One retry absorbs SwiftShader/emulation stalls; retried passes are reported as 'flaky', not hidden.
  retries: 1,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-1440', testIgnore: /base-path/, use: { ...chrome, viewport: { width: 1440, height: 900 }, baseURL: 'http://localhost:4321' } },
    { name: 'mobile-390', testIgnore: /base-path/, use: { ...devices['iPhone 13'], ...chrome, defaultBrowserType: 'chromium', baseURL: 'http://localhost:4321' } },
    { name: 'base-path', testMatch: /base-path\.spec\.ts/, use: { ...chrome, baseURL: 'http://localhost:4322/arcvane-website/' } },
  ],
  webServer: [
    { command: 'npm run build && npx astro preview --port 4321', url: 'http://localhost:4321', reuseExistingServer: false, timeout: 180_000, env: { PUBLIC_FORM_ENDPOINT: 'https://forms.example.test/submit' } },
    {
      command: 'node scripts/serve-base.mjs',
      url: 'http://localhost:4322/arcvane-website/',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
