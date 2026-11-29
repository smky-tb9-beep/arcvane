import { test, expect } from '@playwright/test';

// Cumulative Layout Shift budget (Core Web Vitals "good" = 0.1).
for (const path of ['/contact', '/work', '/']) {
  test(`layout stays stable while ${path} loads`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
      try { sessionStorage.setItem('av-loaded', '1'); } catch {}
    });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    const cls = await page.evaluate(() => (window as any).__cls);
    expect(cls).toBeLessThan(0.1);
  });
}
