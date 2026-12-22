const assert=require('node:assert/strict');
const { chromium }=require('playwright-core');
const { resolve }=require('node:path');
const { pathToFileURL }=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1200,height:910}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/column.html')).href);
    assert.match(await page.innerText('#summary'),/0.35%/);
    assert.match(await page.innerText('#uncertainty'),/sensitive to resolution/);
    assert.equal(await page.locator('#table tr').count(),12);
    if(process.env.COLUMN_SCREEN)await page.screenshot({path:resolve(process.env.COLUMN_SCREEN,'column.png')});
    await page.press('#escape','Home');
    assert.match(await page.innerText('#summary'),/^0.00%/);
    assert.match(await page.innerText('#light'),/146.00 d/);
    await page.press('#escape','End');
    assert.match(await page.innerText('#summary'),/^100.00%/);
    assert.match(await page.innerText('#light'),/20.491/);
    await page.selectOption('#site','coast');
    assert.match(await page.innerText('#location'),/900 mi/);
    await page.click('[data-k=slow]');
    assert.equal(await page.inputValue('#trial'),'slow');
    await page.selectOption('#trial','fine');
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline column report, sensitivity control, sites, trials and mobile layout passed.');
  } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
