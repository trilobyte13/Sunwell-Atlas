const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:1000}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    page.setDefaultTimeout(15000);
    async function ready() {
      await page.waitForFunction(()=>document.getElementById('stop').disabled,null,{timeout:120000});
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
    }
    async function snap(name,selector) {
      if(!process.env.CONDUIT_SCREEN) return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.CONDUIT_SCREEN,name+'.png')});
    }
    const phase=name=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/conduit.html')).href);
    await ready();
    assert.match(await page.innerText('#lead'),/52,212/);
    assert.equal(await page.locator('#summary tr').count(),4);
    assert.equal(await page.innerText('#GState'),'Fits');
    await snap('overview');
    await snap('mature','#cards');
    await phase('First giant');
    assert.equal(await page.innerText('#GState'),'Too wide');
    assert.match(await page.innerText('#GStats'),/200 mi/);
    await snap('giants','#cards');
    await page.selectOption('#zoom','0.28');
    await page.selectOption('#quantity','deposition');
    assert.match(await page.innerText('#chartNote'),/G class/);
    await snap('heat','.panel:has(#chart)');
    await snap('wide','#cards');
    await page.selectOption('#late','0.975');
    for(const field of ['power','kelvin','mouth','hotRadius']) await page.selectOption('#quantity',field);
    await page.click('#chart',{position:{x:150,y:40}});
    assert.match(await page.innerText('#fraction'),/^97|^98/);
    await page.click('#M');
    await phase('Blue dwarf');
    assert.equal(await page.innerText('#MState'),'Fits');
    await page.selectOption('#zoom','3');
    await page.click('#play');
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Pause');
    await page.click('#play');
    await page.selectOption('#fixed','true');
    assert(!(await page.isVisible('#results')));
    await page.click('button[type=submit]');
    await ready();
    assert.equal(await page.locator('#phases button').count(),2);
    await page.click('summary');
    await page.fill('#emergencePct','1');
    await page.click('button[type=submit]');
    await page.click('#stop');
    assert.match(await page.innerText('#status'),/Stopped/);
    await page.click('#reset');
    await ready();
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline comparison, giant and dwarf stages, chart selection, controls, cancellation and mobile layout passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
