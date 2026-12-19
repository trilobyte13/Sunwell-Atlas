// Offline integration check. Use --require-gpu to disallow the CPU fallback.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function test() {
  const browser = await chromium.launch({
    channel: process.env.ATLAS_BROWSER || 'msedge', headless: true,
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(60000);
    await page.context().setOffline(true);
    // Observe the public worker messages without exposing debug state in the app.
    await page.addInitScript(() => {
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener('message', ({ data }) => {
            window.lastFrame = data;
          });
        }
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../origins.html')).href);
    async function ready(age) {
      await page.waitForFunction(age => window.lastFrame?.error ||
        (window.lastFrame?.model?.s.age === age && document.getElementById('busy').hidden), age);
      const frame = await page.evaluate(() => ({
        error: window.lastFrame.error, backend: window.lastFrame.model?.backend,
        time: window.lastFrame.ms, reason: window.lastFrame.model?.fallback,
      }));
      assert(!frame.error, frame.error);
      console.log(age, frame);
      return frame;
    }
    await ready(0);
    assert.match(await page.innerText('#stats'), /100%/);
    await page.click('[data-age="160"]');
    const first = await ready(160);
    if (process.argv.includes('--require-gpu'))
      assert.match(first.backend, /^WebGPU/, first.reason || 'No hardware acceleration');
    await page.evaluate(() => { window.firstState = window.lastFrame.model.state; });
    await page.uncheck('#gpu');
    assert.equal((await ready(160)).backend, 'CPU');
    const diff = await page.evaluate(() => {
      const { state, water } = window.lastFrame.model;
      let peak = 0, total = 0;
      for (let i=0; i<state.length; i++) {
        const delta = Math.abs(window.firstState[i]-state[i]);
        total += delta;
        peak = Math.max(peak, delta);
      }
      return { peak, relative: total / water.source };
    });
    console.log('Water field differences in mm and relative to the source', diff);
    assert(diff.relative < 0.001 && diff.peak < 0.001);
    await page.check('#gpu');
    await ready(160);
    await page.click('[data-mode="high"]');
    await page.focus('#ratio');
    await page.keyboard.press('End');
    await page.waitForFunction(() => window.lastFrame.model.s.ratio === 2);
    const mid = await page.evaluate(() => {
      const { s, dominance } = window.lastFrame.model;
      return dominance[Math.floor(s.height/2)*s.width + Math.floor(s.width/2)];
    });
    assert(mid > 0);
    for(const mode of ['surface','rock','frost','low','high','rain']) {
      await page.click('[data-mode="'+mode+'"]');
      assert(await page.innerText('#caption'));
    }
    await page.click('[data-age="295"]');
    await ready(295);
    await page.click('#guide');
    await page.keyboard.press('Escape');
    for (const width of [320, 390, 768, 1040, 1280]) {
      await page.setViewportSize({ width, height: 880 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
