import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGES = ['/', '/work', '/work/smk-residence', '/services/web', '/studio', '/contact'];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const summarise = (r: Awaited<ReturnType<AxeBuilder['analyze']>>) =>
  r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);

for (const path of PAGES) {
  test(`no accessibility violations on ${path}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    // Toned sections are only seen over their own backdrop (it fades in as they scroll into view),
    // so they are checked one by one in that state, and the rest of the page at the top.
    const toned = await page.locator('main [data-tone]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.section ?? ''));
    const results = await new AxeBuilder({ page }).withTags(TAGS).exclude('[data-tone]').exclude('.footer').analyze();
    const summary = summarise(results);
    for (const name of toned) {
      const sel = `[data-section="${name}"]`;
      const tone = await page.locator(sel).getAttribute('data-tone');
      await page.locator(sel).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await expect(page.locator('html')).toHaveAttribute('data-backdrop', tone!);
      await page.waitForTimeout(2400); // backdrop colour fade, and prints being dealt onto the IN*DETAIL table
      summary.push(...summarise(await new AxeBuilder({ page }).withTags(TAGS).include(sel).analyze()));
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(1200);
    summary.push(...summarise(await new AxeBuilder({ page }).withTags(TAGS).include('.footer').analyze()));
    expect(summary).toEqual([]);
  });
}
