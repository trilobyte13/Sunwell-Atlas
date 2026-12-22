const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function main() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:1020}});
    page.setDefaultTimeout(120000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/rift.html')).href);
    const ready=async()=>{
      await page.waitForFunction(()=>document.getElementById('stop').disabled);
      assert(await page.isVisible('#results'),errors.join(' ')+' '+await page.innerText('#status'));
    };
    const snap=async (name,selector)=>{
      if(!process.env.RIFT_SCREEN) return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.RIFT_SCREEN,name+'.png')});
    };
    await ready();
    assert.equal(await page.locator('#data tr').count(),4);
    assert.equal(await page.locator('#pairs tr').count(),4);
    assert.match(await page.innerText('#story'),/875 mi/);
    assert.match(await page.innerText('#rightStats'),/30.9%/);
    await snap('study');
    await snap('coasts','#maps');
    await page.selectOption('#area','1');
    await page.check('#scars');
    await snap('central','#maps');
    await page.uncheck('#scars');
    await page.selectOption('#area','all');
    for(const layer of ['heat','fault','fresh','old','age','cut','light']) {
      await page.selectOption('#layer',layer);
      await page.hover('#right');
      assert.match(await page.innerText('#probe'),/Shared heat/);
      if(['heat','light','fault'].includes(layer)) await snap(layer,'#maps');
    }
    await page.selectOption('#epoch','cooled');
    assert.equal(await page.inputValue('#layer'),'bed');
    await page.selectOption('#compare','2');
    await snap('cooled','#maps');
    await page.fill('#spacing','650');
    await page.click('#form button');
    await page.click('#stop');
    assert.match(await page.innerText('#status'),/Stopped/);
    await page.selectOption('#width','192');
    await page.click('summary');
    await page.click('[data-case="K 440 900"]');
    assert.equal(await page.inputValue('#altitude'),'440');
    await page.fill('#spacing','650');
    await page.selectOption('#history','staggered');
    await page.click('#form button');
    await ready();
    assert.match(await page.innerText('#status'),/650 mi/);
    await page.selectOption('#epoch','active');
    await page.check('#scars');
    await snap('staggered','#maps');
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline rift comparison, maps, cooling, cancellation, rerun and mobile layout passed.');
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
