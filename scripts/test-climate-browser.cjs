const assert=require('node:assert/strict');
const { chromium }=require('playwright-core');
const { resolve }=require('node:path');
const { pathToFileURL }=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1300,height:1170}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    page.setDefaultTimeout(15000);
    async function ready() {
      await page.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:120000});
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
      assert.ok(await page.locator('#yearPlot polyline').count()>0);
    }
    async function snap(name,selector) {
      if(!process.env.CLIMATE_SCREEN)return;
      await (selector?page.locator(selector):page).screenshot({path:resolve(process.env.CLIMATE_SCREEN,name+'.png')});
    }
    const run=async()=>{await page.click('button[type=submit]');await ready();};
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/climate.html')).href);
    await ready();
    assert.match(await page.innerText('#heading'),/900 mi/);
    assert.match(await page.innerText('#stats'),/79\.98 d/);
    await snap('overall');
    await snap('coast','#plots');
    await page.fill('#low','-10');
    assert.match(await page.innerText('#choices'),/900 mi/);
    await page.click('#closer');
    assert.match(await page.innerText('#heading'),/895 mi/);
    await page.click('#choices button:has-text("900 mi")');
    await page.click('#profile');
    assert.doesNotMatch(await page.innerText('#heading'),/900 mi/);
    await page.fill('#low','0');
    await page.selectOption('#preset','deep');await run();
    assert.equal(await page.locator('#choices button').count(),3);
    await page.selectOption('#preset','inland');await run();
    assert.equal(await page.locator('#yearPlot polyline').count(),1);
    await page.selectOption('#preset','coast');
    await page.selectOption('#type','F');await run();
    assert.match(await page.innerText('#heading'),/1,061 mi/);
    assert.equal(await page.locator('#choices button').count(),4);
    await snap('bright','#plots');
    await page.selectOption('#type','G');
    await page.selectOption('#preset','FmonthsDeep');await run();
    assert.equal(await page.inputValue('#type'),'F');
    assert.match(await page.innerText('#stats'),/145\.98 d/);
    assert.match(await page.innerText('#seasonText'),/sea stays open/);
    await snap('harbor','#plots');
    await page.click('#data summary');
    assert.ok(await page.locator('#table tr').count()>30);
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await snap('small','#plots');
    await page.click('#physics summary');
    await page.fill('#extra','1');
    await page.click('button[type=submit]');
    await page.waitForFunction(()=>document.getElementById('stop').disabled);
    assert.match(await page.innerText('#status'),/at least/);
    await page.selectOption('#preset','extreme');await page.click('button[type=submit]');
    await page.click('#stop');
    assert.equal(await page.innerText('#status'),'Stopped.');
    assert.deepEqual(errors,[]);
    console.log('Offline winter climate, navigation, presets, screening, stop, validation and narrow layout passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
