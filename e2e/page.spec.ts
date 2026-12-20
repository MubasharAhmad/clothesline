import { expect, type Page, test } from '@playwright/test';
import { deviceMatrix } from './devices.ts';
import { callHook } from './hooks.ts';

// Step 2.2: on a phone, scrolling, pinching and double-tapping the canvas do nothing.

async function pageState(page: Page) {
  return page.evaluate(() => ({
    zoom: window.visualViewport?.scale ?? 1,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    offsetTop: window.visualViewport?.offsetTop ?? 0,
  }));
}

test('the canvas ignores scroll, pinch and double-tap on a touch screen', async ({
  page,
}, testInfo) => {
  const device = deviceMatrix.find((entry) => entry.id === testInfo.project.name);
  test.skip(device?.touch !== true, 'Touch gestures are for phones and tablets');

  await page.goto('/?home');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  const canvas = page.locator('#game canvas');

  const styles = await canvas.evaluate((element) => {
    const style = getComputedStyle(element);
    const html = getComputedStyle(document.documentElement);
    return {
      touchAction: style.touchAction,
      userSelect: style.userSelect,
      overscroll: html.overscrollBehaviorY,
      background: getComputedStyle(document.body).backgroundColor,
    };
  });
  expect(styles.touchAction).toBe('none');
  expect(styles.userSelect).toBe('none');
  expect(styles.overscroll).toBe('none');
  expect(styles.background).toBe('rgb(142, 202, 230)');

  const before = await pageState(page);
  expect(before.zoom).toBe(1);

  const box = await canvas.boundingBox();
  if (box === null) throw new Error('No canvas');
  const x = Math.round(box.width / 2);
  const y = Math.round(box.height / 2);
  const cdp = await page.context().newCDPSession(page);

  await cdp.send('Input.synthesizeScrollGesture', {
    x,
    y,
    yDistance: -300,
    xDistance: -100,
    speed: 2000,
  });
  await cdp.send('Input.synthesizePinchGesture', { x, y, scaleFactor: 2.5, relativeSpeed: 800 });
  await cdp.send('Input.synthesizeTapGesture', { x, y, tapCount: 2, duration: 50 });
  await page.waitForTimeout(400);

  expect(await pageState(page)).toEqual(before);

  // The browser's own context menu is turned off on the canvas only.
  const menuBlocked = await canvas.evaluate((element) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(menuBlocked).toBe(true);
});

test('the ?insets= override sets the safe area', async ({ page }) => {
  await page.goto('/?test&home');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  // Desktop Chromium reports no safe area of its own.
  expect(await callHook(page, 'safeArea')).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  await page.goto('/?test&home&insets=47,0,34,0');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  expect(await callHook(page, 'safeArea')).toEqual({ top: 47, right: 0, bottom: 34, left: 0 });
});
