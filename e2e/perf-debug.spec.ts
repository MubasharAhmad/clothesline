import { expect, test } from '@playwright/test';

async function fps(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = (): void => {
          frames += 1;
          if (performance.now() - start < 2000) requestAnimationFrame(tick);
          else resolve(frames / 2);
        };
        requestAnimationFrame(tick);
      }),
  );
}

for (const [name, url, scene] of [
  ['grid', '/?demo=grid&test', 'GridTest'],
  ['home', '/?test', 'Home'],
  ['layout', '/?demo=layout&test', 'LayoutDemo'],
] as const) {
  test(`perf ${name}`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator(`body[data-scene="${scene}"]`)).toBeAttached();
    const f = await fps(page);
    const t0 = Date.now();
    await page.setViewportSize({ width: 600, height: 400 });
    const t1 = Date.now();
    await page.setViewportSize({ width: 610, height: 400 });
    const t2 = Date.now();
    const loop = await page.evaluate(() => {
      const t = performance.now();
      let n = 0;
      while (performance.now() - t < 200) n += 1;
      return n;
    });
    console.log(`PERF ${name}: fps=${String(f)} resize1=${String(t1 - t0)}ms resize2=${String(t2 - t1)}ms loop=${String(loop)}`);
  });
}
