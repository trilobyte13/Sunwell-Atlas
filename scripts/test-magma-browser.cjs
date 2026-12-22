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
      if(!process.env.MAGMA_SCREEN)return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.MAGMA_SCREEN,name+'.png')});
    }
    const run=async()=>{await page.click('button[type=submit]');await ready();};
    const phase=name=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/magma.html')).href);
    await ready();
    assert.equal(await page.locator('#summary tr').count(),4);
    assert.match(await page.innerText('#message'),/G · Mature/);
    assert.match(await page.innerText('#pressure'),/153/);
    await snap('overview');
    await snap('mature','#hero');
    await phase('First giant');
    assert.match(await page.innerText('#message'),/infill/);
    for(const name of ['column','vapor','flux','temperature'])await page.selectOption('#field',name);
    for(const name of ['peak','depth','volume'])await page.selectOption('#quantity',name);
    await page.click('#history',{position:{x:130,y:65}});
    assert.match(await page.innerText('#message'),/Young/);
    await page.click('#F');
    assert(await page.isVisible('#warning'));
    await page.click('#M');
    await phase('Blue dwarf');
    await page.click('#play');
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Pause');
    await page.click('#play');
    await page.click('#G');
    await phase('Mature');
    await page.selectOption('#preset','close');
    assert.equal(await page.inputValue('#clearanceKm'),'1');
    assert(!(await page.isVisible('#results')));
    await run();
    await page.selectOption('#window','0.1');
    assert(await page.isVisible('#warning'));
    await snap('close','#hero');
    await page.click('summary');
    await page.fill('#meltPct','0');
    await page.click('button[type=submit]');
    await page.click('#stop');
    assert.match(await page.innerText('#status'),/Stopped/);
    await page.click('#reset');
    await ready();
    assert.equal(await page.inputValue('#clearanceKm'),'32');
    await page.setViewportSize({width:375,height:812});
    await page.click('summary');
    await snap('mobile','#hero');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline magma study passed class, age, phase, plots, presets, cancellation and mobile checks.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
