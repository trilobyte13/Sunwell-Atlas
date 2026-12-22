const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:1020}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    page.setDefaultTimeout(15000);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/thermal.html')).href);
    const ready=async()=>{
      await page.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:120000});
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
    };
    async function snap(name,selector) {
      if(!process.env.THERMAL_SCREEN) return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.THERMAL_SCREEN,name+'.png')});
    }
    const run=async()=>{await page.click('button[type=submit]');await ready();};
    await ready();
    assert.match(await page.innerText('#metrics'),/52,212/);
    assert.equal(await page.inputValue('#uniform'),'false');
    await snap('ten','.grid');
    await page.selectOption('#example','bright');
    assert.equal(await page.inputValue('#buriedPct'),'100');
    await page.selectOption('#example','faint');
    assert.equal(await page.inputValue('#dwellYr'),'1000');
    await run();
    assert.match(await page.innerText('#status'),/1000 yr buried at 1%/);
    await page.selectOption('#example','one');
    assert.equal(await page.inputValue('#dwellYr'),'0');
    await run();
    assert.equal(await page.inputValue('#uniform'),'true');
    assert.match(await page.innerText('#metrics'),/522\.12/);
    assert.equal(await page.locator('#history tr').count(),6);
    assert(!(await page.isVisible('#warning')));
    await snap('overview');
    await snap('return','.grid');
    await page.selectOption('#stage','6');
    await snap('cooled','.grid');
    for(const name of ['melt','eta','dT']) await page.selectOption('#layer',name);
    await page.selectOption('#range','35');
    await page.click('[data-stage="2"]');
    assert.equal(await page.inputValue('#stage'),'2');
    await page.hover('#relative');
    assert.match(await page.innerText('#details'),/Viscosity/);
    await page.selectOption('#example','G');
    await page.selectOption('#cycles','7');
    await page.click('button[type=submit]');
    await page.click('#stop');
    assert.match(await page.innerText('#status'),/Stopped/);
    await page.selectOption('#cycles','1');
    await run();
    await page.selectOption('#range','100');
    assert.match(await page.innerText('#warning'),/Beyond the rock model/);
    assert(await page.isVisible('#warning'));
    await snap('solar','.grid');
    await page.selectOption('#example','rapid');
    await page.selectOption('#cycles','3');
    await run();
    assert(!(await page.isVisible('#warning')));
    await page.selectOption('#generation','1');
    assert.match(await page.innerText('#summary'),/At 5 million/);
    await page.click('summary');
    await page.fill('#footprintKm','40');
    await page.selectOption('#convection','false');
    await page.selectOption('#hot','false');
    await run();
    assert.match(await page.innerText('#status'),/conduction only/);
    await page.click('#reset');
    await ready();
    assert.equal(await page.inputValue('#diameterMi'),'10');
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await snap('mobile');
    assert.deepEqual(errors,[]);
    console.log('Offline thermal controls, matched charts, stages, limits, cancellation and mobile layout passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
