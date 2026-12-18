import { defineConfig } from '@playwright/test';
import { deviceMatrix } from './e2e/devices.ts';

const port = 4173;
const inCi = process.env.CI !== undefined;
/** Device pixels above which software WebGL on CI needs longer per test (4K, ultrawide). */
const largeScreenPixels = 4_000_000;
const largeScreenTimeout = 180_000;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  forbidOnly: inCi,
  // Software WebGL on CI is slow at 4K (a 7680 × 4320 canvas), so allow time to boot.
  timeout: 60_000,
  expect: {
    timeout: 20_000,
    // Screenshot baselines (RESPONSIVE.md section 10.1, check 2): CSS-size
    // pictures with a small tolerance. Update them only on purpose (D14).
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, scale: 'css', animations: 'disabled' },
  },
  snapshotPathTemplate: '{testDir}/baselines/{projectName}/{arg}{ext}',
  retries: inCi ? 1 : 0,
  reporter: inCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(port)}`,
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
  // Tests run against the production build, as players get it.
  webServer: {
    command: `npm run build && npx vite preview --port ${String(port)} --strictPort`,
    url: `http://localhost:${String(port)}`,
    reuseExistingServer: !inCi,
    timeout: 120_000,
  },
  projects: deviceMatrix.map((device) => ({
    name: device.id,
    ...(device.width * device.height * device.scale ** 2 > largeScreenPixels
      ? { timeout: largeScreenTimeout }
      : {}),
    use: {
      viewport: { width: device.width, height: device.height },
      deviceScaleFactor: device.scale,
      hasTouch: device.touch,
      isMobile: device.touch,
    },
  })),
});
