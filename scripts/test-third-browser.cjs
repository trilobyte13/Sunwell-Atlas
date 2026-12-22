const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function test() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1260,height:900}});
    await page.context().setOffline(true);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(120000);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/third-generation.html')).href);
    const ready=(id,seed=48)=>page.waitForFunction(([id,seed])=>{
      return document.getElementById(id).textContent==='Seed '+seed+' · ready';
    },[id,seed]);
    await Promise.all([ready('surveyStatus'),ready('localStatus')]);
    assert.equal(await page.locator('#runs tr').count(),6);
    assert.match(await page.locator('#survival').innerText(),/67.3%/);
    assert.match(await page.locator('#heatInfo').innerText(),/252.8/);
    if(process.env.THIRD_SCREEN) {
      const snap=(file,selector)=>page.locator(selector).screenshot({path:resolve(process.env.THIRD_SCREEN,file+'.png')});
      await page.screenshot({path:resolve(process.env.THIRD_SCREEN,'overview.png')});
      for(let seed=48;seed<=53;seed++) {
        if(seed>48) {
          await page.fill('#seed',String(seed));
          await page.click('#regional button');
          await ready('surveyStatus',seed);
        }
        await snap('coasts-'+seed,'#survey');
      }
      await snap('old-roots','#local');
      await page.selectOption('#pair','melt');
      await snap('melt','#local');
    }
    await page.selectOption('#field','stable');
    await page.selectOption('#window','960');
    await page.check('#sites');
    await page.selectOption('#pair','root');
    await page.selectOption('#compare','protected');
    assert.match(await page.locator('#survival').innerText(),/^100%/);
    await page.uncheck('#compressed');
    await page.selectOption('#compare','normal');
    await page.selectOption('#pair','melt');
    await page.fill('#localSeed','49');
    await page.fill('#absorption','0');
    await page.click('#challenge button');
    await ready('localStatus',49);
    assert.match(await page.locator('#leftText').innerText(),/· 0 mi²/);
    assert.match(await page.locator('#heatInfo').innerText(),/No exposed basalt/);
    await page.setViewportSize({width:375,height:812});
    await page.locator('#roots details summary').click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Offline survey, reheating controls, zero-light rerun and mobile checks passed.');
  } finally {
    await browser.close();
  }
}
test().catch(e=>{ console.error(e); process.exitCode=1; });
