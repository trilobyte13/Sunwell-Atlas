const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');

async function check() {
  const browser = await chromium.launch({channel:process.env.ATLAS_BROWSER || 'msedge',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:930}});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/stellar-geology.html')).href);
    const ready = text => page.waitForFunction(t=>{
      const s=document.getElementById('status').textContent;
      return s.includes(t) && s.includes('six cases ready');
    },text,{timeout:60000});
    await ready('Seed 48');
    assert.equal(await page.locator('#cases tr').count(),6);
    assert.match(await page.locator('#age').textContent(),/41 Myr/);
    if (process.env.STUDY_SCREEN) await page.screenshot({path:process.env.STUDY_SCREEN});
    await page.getByRole('button',{name:'+300 Myr'}).click();
    assert.match(await page.locator('#age').textContent(),/341 Myr/);
    await page.locator('#case').selectOption('D0');
    await page.locator('#layer').selectOption('stable');
    const land=await page.locator('#stats').innerText();
    assert.match(land,/12,344/);
    await page.getByRole('button',{name:'Full · 256×'}).click();
    assert.match(await page.locator('#flux').innerText(),/2,560/);
    assert.equal(await page.locator('#stats').innerText(),land);
    await page.locator('#expansion').focus();
    await page.keyboard.press('Home');
    assert.equal(await page.locator('#factor').innerText(),'10×');
    await page.setViewportSize({width:375,height:812});
    await page.locator('#seed').fill('49');
    await page.locator('#depth').fill('0');
    await page.getByRole('button',{name:'Run study'}).click();
    await ready('Seed 49');
    assert.match(await page.locator('#stats').innerText(),/^Exposed land\s*0 mi²/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Passed offline desktop and mobile comparison, expansion and rerun checks.');
  } finally {
    await browser.close();
  }
}
check().catch(error=>{console.error(error); process.exitCode=1;});
