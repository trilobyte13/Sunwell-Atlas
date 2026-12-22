const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:1060}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    page.setDefaultTimeout(15000);
    async function ready() {
      await page.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:120000});
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
    }
    async function snap(name,selector) {
      if(!process.env.SEASON_SCREEN)return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.SEASON_SCREEN,name+'.png')});
    }
    const run=async()=>{await page.click('button[type=submit]');await ready();};
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/season.html')).href);
    await ready();
    assert.match(await page.innerText('#metrics'),/79\.99 d/);
    assert.equal(await page.locator('#table tr').count(),1);
    assert.match(await page.innerText('#message'),/no qualifying night/);
    await snap('overview');
    await snap('winter','#hero');
    await page.selectOption('#window','winter');
    await page.selectOption('#field','temp');
    await page.click('#chart');
    await page.click('#entry');
    assert.match(await page.innerText('#stamp'),/before/);
    await page.click('#exit');
    assert.match(await page.innerText('#stamp'),/after/);
    await page.click('#mid');
    await page.click('#play');
    assert.equal(await page.innerText('#play'),'Pause');
    await page.click('#play');
    assert.equal(await page.innerText('#play'),'Play');
    await page.selectOption('#field','lux');
    await page.selectOption('#preset','pair');
    await run();
    assert.match(await page.innerText('#message'),/59\.49 d/);
    assert.equal(await page.locator('#table tr').count(),2);
    await page.selectOption('#window','winter');
    await snap('offset','#hero');
    await page.selectOption('#preset','opposite');
    await run();
    assert.match(await page.innerText('#message'),/no qualifying night/);
    await page.selectOption('#preset','group');
    assert.equal(await page.inputValue('#count'),'2');
    await page.click('#neighborsHeading');
    await page.fill('#ridge0','6');
    await run();
    assert.equal(await page.locator('#table tr').count(),3);
    await page.fill('#yearDays','2922');
    await page.click('button[type=submit]');
    await page.click('#stop');
    assert.equal(await page.innerText('#status'),'Stopped.');
    await page.click('#physics summary');
    await page.click('#reset');
    await ready();
    await page.click('#physics summary');
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Seasonal study passed offline in Edge including playback, winter overlap, terrain, stop and mobile width.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
