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
            if (data.progress) window.lastProgress=data.progress;
            else window.lastFrame=data;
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
    await page.click('[data-mode="rain"]');
    // Select the West shoreline at 61.5 mi west, 19.5 mi north.
    const selectShore=()=>page.locator('#map').evaluate(canvas=>{
      const r=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('click',{clientX:r.left+r.width*35.5/112,clientY:r.top+r.height*28.5/70}));
    });
    await selectShore();
    const sample=await page.innerText('#sample');
    assert.match(sample,/Mean temperature\s*\d+.*°F/);
    const rain=await page.evaluate(()=>window.lastFrame.model.sky.rain[28*112+35]);
    assert(rain>0.1 && sample.includes(rain.toFixed(3)+' mm'));
    assert.match(sample,/Snow · water equivalent\s*0 mm/);
    assert.match(sample,/Virga/);
    await page.click('[data-mode="cloud"]');
    assert(await page.isVisible('#record'));
    await page.click('[data-period="mean"]');
    assert.match(await page.innerText('#periodLabel'),/Mean of 2 days/);
    await page.click('[data-mode="pressure"]');
    assert.match(await page.innerText('#sample'),/Thermal anomaly/);
    await page.click('[data-mode="water"]');
    assert.match(await page.innerText('#sample'),/Groundwater/);
    assert.match(await page.innerText('#waterTotals'),/Returned to sea/);
    await page.selectOption('#waterLayer','snow');
    assert.match(await page.innerText('#caption'),/Snowpack/);
    await page.selectOption('#waterLayer','ice');
    assert.match(await page.innerText('#caption'),/30 years/);
    await page.selectOption('#focusWater','east');
    assert.match(await page.innerText('#coords'),/ E/);
    await page.selectOption('#focusWater','west');
    await page.selectOption('#waterLayer','rivers');
    await page.click('[data-mode="ocean"]');
    assert.match(await page.innerText('#sample'),/Heat from currents/);
    await page.check('#gpu');
    await ready(160);
    await page.click('[data-mode="rain"]');
    await page.selectOption('#days','7');
    await ready(160);
    const week=await page.evaluate(()=>{
      const {weather,s,backend}=window.lastFrame.model;
      const k=28*112+35;
      return {days:s.days,backend,progress:window.lastProgress?.day,
        first:weather.daily[k],totalError:weather.totals.relativeError};
    });
    console.log('Week',week);
    assert.equal(week.days,7);
    assert.equal(week.progress,6);
    assert(week.totalError<0.00002);
    if (process.argv.includes('--require-gpu')) assert.match(week.backend,/^WebGPU/);
    await page.click('[data-mode="water"]');
    for (const width of [320,768,1360]) {
      await page.setViewportSize({width,height:1020});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.evaluate(()=>{
      const m=window.lastFrame.model;
      window.gpuWeek=m.weather.daily;
      window.gpuSoil=m.hydrology.soil;
      window.gpuTemp=m.sky.airWarming;
    });
    await page.click('[data-mode="rain"]');
    await page.uncheck('#gpu');
    assert.equal((await ready(160)).backend,'CPU');
    const peakWeek=await page.evaluate(()=>{
      const field=window.lastFrame.model.weather.daily;
      let peak=0;
      for(let k=0;k<field.length;k++) peak=Math.max(peak,Math.abs(field[k]-window.gpuWeek[k]));
      return peak;
    });
    const hydro=await page.evaluate(()=>{
      const m=window.lastFrame.model;
      const maxDiff=(a,b)=>a.reduce((mx,x,i)=>Math.max(mx,Math.abs(x-b[i])),0);
      return {soil:maxDiff(window.gpuSoil,m.hydrology.soil),
        warming:maxDiff(window.gpuTemp,m.sky.airWarming),balance:m.hydrology.budget.coupledError};
    });
    console.log('Peak seven-day precipitation difference (mm)',peakWeek,hydro);
    assert(hydro.soil<0.001 && hydro.warming<0.001 && hydro.balance<0.00002);
    assert(peakWeek<0.001);
    await selectShore();
    await page.focus('#recordDay');
    await page.keyboard.press('Home');
    assert.match(await page.innerText('#reading'),/Day 1 ·/);
    assert((await page.innerText('#reading')).includes(week.first.toFixed(3)));
    for (const width of [320,768,1280]) {
      await page.setViewportSize({width,height:920});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.selectOption('#days','90');
    await page.selectOption('#days','2');
    await ready(160);
    assert.equal(await page.evaluate(()=>window.lastFrame.model.s.days),2);
    await page.check('#gpu');
    await ready(160);
    await page.click('#play');
    assert.equal(await page.innerText('#play'),'Pause');
    await ready(165);
    await page.click('#play');
    assert.equal(await page.innerText('#play'),'Play');
    await page.waitForTimeout(750);
    assert.equal(await page.inputValue('#age'),'165');
    await page.click('#play');
    await page.click('#back');
    await ready(160);
    assert.equal(await page.innerText('#play'),'Play');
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
    await page.locator('#age').focus();
    await page.keyboard.press('End');
    await ready(350);
    await page.click('#play');
    await ready(0);
    await page.click('#guide');
    assert.equal(await page.innerText('#play'),'Play');
    await page.keyboard.press('Escape');
    for (const width of [320, 390, 768, 1040, 1280]) {
      await page.setViewportSize({ width, height: 880 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    // Switch grids, zoom to an off-axis well and compare GPU replay with
    // a fresh CPU reference. Reuse the same worker throughout.
    await page.click('#reset');
    await ready(0);
    await page.click('[data-count="19"]');
    await ready(0);
    await page.click('[data-age="160"]');
    const regional=await ready(160);
    const info=await page.evaluate(()=>{
      const m=window.lastFrame.model;
      window.regional=m;
      return {engines:m.engines,count:m.s.count,active:m.sky.wells.filter(w=>w.power).length};
    });
    assert.equal(info.count,19);
    assert.equal(info.active,19);
    if (process.argv.includes('--require-gpu')) {
      assert.equal(regional.reason,'');
      assert.equal(info.engines.geology,'WebGPU');
      assert.equal(info.engines.ocean,'WebGPU');
    }
    assert.match(await page.innerText('#survey'),/\d+.*mi\/cell/i);
    await page.selectOption('#focusWater','18');
    assert.match(await page.innerText('#wellReadout'),/Well 19/);
    await page.click('[data-mode="high"]');
    await page.click('#map');
    assert.match(await page.innerText('#wellReadout'),/Well 19/);
    await page.click('[data-mode="water"]');
    assert.equal(await page.inputValue('#focusWater'),'18');
    await page.click('#near');
    assert.equal(await page.inputValue('#focusWater'),'all');
    await page.click('[data-mode="surface"]');
    await page.click('#next');
    await ready(165);
    await page.click('#back');
    await ready(160);
    const replay=await page.evaluate(()=>window.lastFrame.model.ground.z.every((v,k)=>
      v===window.regional.ground.z[k]));
    assert(replay);
    await page.uncheck('#gpu');
    await ready(160);
    const peaks=await page.evaluate(()=>{
      const cpu=window.lastFrame.model, gpu=window.regional;
      const peak=(a,b)=>a.reduce((mx,v,i)=>Math.max(mx,Math.abs(v-b[i])),0);
      return {elevation:peak(cpu.ground.z,gpu.ground.z),
        temperature:peak(cpu.sky.temperature,gpu.sky.temperature),
        current:peak(cpu.ocean.velocity,gpu.ocean.velocity),
        rain:peak(cpu.weather.daily,gpu.weather.daily)};
    });
    console.log('Regional peak differences',peaks);
    assert(peaks.elevation<0.02 && peaks.temperature<0.01 && peaks.current<0.0001 && peaks.rain<0.001);
    await page.click('[data-age="0"]');
    await ready(0);
    await page.click('[data-count="400"]');
    await ready(0);
    assert.equal(await page.locator('#focusWater option').count(),401);
    await page.selectOption('#focusWater','399');
    assert.match(await page.innerText('#wellReadout'),/Well 400/);
    for (const width of [320,768,1280]) {
      await page.setViewportSize({width,height:880});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.fill('#count','1');
    await page.press('#count','Enter');
    await page.locator('#count').blur();
    await ready(0);
    assert(await page.isDisabled('#separation'));
    assert.equal(await page.locator('#focusWater option').count(),2);
    await page.click('#reset');
    await ready(0);
    assert.equal(await page.inputValue('#count'),'2');
    assert(await page.isVisible('#ratio'));
    // Deep time reuses the current landscape for optional short weather.
    await page.click('#study');
    await page.waitForFunction(()=>document.body.classList.contains('history'));
    await ready(160);
    assert.equal(await page.inputValue('#separation'),'500');
    assert.equal(await page.inputValue('#count'),'2');
    assert(await page.isHidden('[data-mode="rain"]'));
    await page.selectOption('#detail','192');
    await ready(160);
    assert.equal(await page.evaluate(()=>window.lastFrame.model.s.width),192);
    await page.selectOption('#focusWater','0');
    await page.click('[data-mode="exposure"]');
    await page.click('[data-age="350"]');
    await ready(350);
    assert(await page.evaluate(()=>window.lastFrame.model.history.former>0));
    assert.match(await page.innerText('#sample'),/First emergence/);
    assert.match(await page.innerText('#wellReadout'),/West.*Cooled/);
    await page.evaluate(()=>{ window.geologicalBed=window.lastFrame.model.ground.z; });
    await page.check('#weather');
    const forecast=await ready(350);
    if (process.argv.includes('--require-gpu')) assert.match(forecast.backend,/WebGPU/);
    assert(await page.evaluate(()=>window.geologicalBed.every((z,k)=>z===window.lastFrame.model.ground.z[k])));
    await page.click('[data-mode="rain"]');
    assert(await page.isVisible('#record'));
    await page.uncheck('#weather');
    await ready(350);
    assert(await page.isHidden('#record'));
    assert.equal(await page.getAttribute('[data-mode="relief"]','aria-pressed'),'true');
    await page.click('[data-age="2000"]');
    await ready(2000);
    assert.match(await page.innerText('#life'),/Generation [2-9]/);
    await page.click('[data-age="500"]');
    await ready(500);
    await page.focus('#separation');
    await page.keyboard.press('End');
    await ready(500);
    assert.equal(await page.evaluate(()=>window.lastFrame.model.s.separation),3000);
    await page.click('[data-count="7"]');
    await ready(500);
    await page.selectOption('#focusWater','6');
    assert.match(await page.innerText('#wellReadout'),/Well 7/);
    for (const mode of ['rock','drift','load','lava','relief']) {
      await page.click('[data-mode="'+mode+'"]');
      assert(await page.innerText('#caption'));
    }
    for (const width of [320,768,1280]) {
      await page.setViewportSize({width,height:880});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.click('#reset');
    await ready(0);
    assert.equal(await page.inputValue('#count'),'2');
    assert.equal(await page.inputValue('#detail'),'384');
    await page.click('#study');
    await page.waitForFunction(()=>!document.body.classList.contains('history') && document.getElementById('age')?.max==='350');
    await ready(0);
    console.log('Geological history, cell inspection, weather replay and spacing checks passed');
    // The full atlas advances by the same increment as the + button.
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.selectOption('#sample','fading');
    const atlasReady = () => page.waitForFunction(()=>document.getElementById('busy').hidden);
    await atlasReady();
    await page.click('#playYears');
    await page.waitForFunction(()=>document.getElementById('year').value==='100');
    await page.click('#playYears');
    await atlasReady();
    await page.waitForTimeout(750);
    assert.equal(await page.inputValue('#year'),'100');
    assert.equal(await page.innerText('#playYears'),'Play');
    await page.click('#undo');
    await atlasReady();
    assert.equal(await page.inputValue('#year'),'0');
    await page.uncheck('#evolve');
    assert(!await page.isVisible('#playYears'));
    console.log('Atlas playback, pause, undo and fixed-star controls passed');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
