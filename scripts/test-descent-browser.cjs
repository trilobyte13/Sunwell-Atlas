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
      await page.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:60000});
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
    }
    async function snap(name,selector) {
      if(!process.env.DESCENT_SCREEN)return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.DESCENT_SCREEN,name+'.png')});
    }
    const run=async()=>{await page.click('button[type=submit]');await ready();};
    const button=name=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/descent.html')).href);
    await ready();
    assert.equal(await page.locator('#summary tr').count(),4);
    assert.match(await page.innerText('#status'),/G · Mature/);
    await snap('overview');
    await snap('narrow','#hero');
    await page.selectOption('#preset','long');
    assert.equal(await page.inputValue('#radiusKm'),'150');
    assert(!(await page.isVisible('#results')));
    await run();
    assert.match(await page.innerText('#metrics'),/8\.4 h/);
    await snap('long','#hero');
    await page.click('#chart',{position:{x:150,y:35}});
    assert.match(await page.innerText('#readout'),/before/);
    await button('High sun');
    assert.equal(await page.inputValue('#view'),'day');
    await page.selectOption('#view','wet');
    await button('Rim crossing ↓');
    assert.match(await page.innerText('#sources'),/Spilled/);
    await page.click('#play');
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Pause');
    await page.click('#play');
    await page.selectOption('#view','night');
    await button('Low turn');
    await page.selectOption('#preset','patchy');
    await run();
    assert.match(await page.innerText('#verdict'),/above the selected/);
    await page.selectOption('#stage','3');
    await run();
    assert(await page.isVisible('#blocked'));
    await page.click('button[data-star=M]');
    await ready();
    assert.equal(await page.inputValue('#type'),'M');
    await page.click('summary');
    await page.fill('#background','1');
    await run();
    assert.match(await page.innerText('#alert'),/Background/);
    await page.click('#reset');
    await ready();
    assert.equal(await page.inputValue('#radiusKm'),'25');
    await page.setViewportSize({width:375,height:812});
    await page.click('summary');
    await snap('mobile','#hero');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline descent, light, motion, blocked stages, presets and mobile checks passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
