const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

async function check() {
  const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:940}});
    page.setDefaultTimeout(150000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(resolve(__dirname,'../studies/landscape.html')).href);
    const ready=(id,text)=>page.waitForFunction(([id,text])=>document.getElementById(id).textContent.includes(text),[id,text]);
    const snap=async (name,selector)=>{
      if(!process.env.LANDSCAPE_SCREEN) return;
      const target=selector?page.locator(selector):page;
      await target.screenshot({path:resolve(process.env.LANDSCAPE_SCREEN,name+'.png')});
    };
    await ready('surveyStatus','saved');
    await ready('chainStatus','saved');
    assert.equal(await page.locator('#stages tr').count(),6);
    await snap('survey');
    for(const seed of [49,51]) {
      await page.click('[data-seed="'+seed+'"]');
      await ready('surveyStatus','Seed '+seed);
      await snap('survey-'+seed,'main > .grid');
    }
    await page.locator('button.pick').nth(3).click();
    assert.equal(await page.inputValue('#left'),'2');
    assert.equal(await page.inputValue('#right'),'3');
    for(const mode of ['moved','sediment','cut','bed']) await page.selectOption('#mode',mode);
    await page.check('#sites');
    await page.selectOption('#zoom','960');
    await snap('chain-150','#chain');
    await page.click('[data-mi="300"]');
    await ready('chainStatus','300 mi');
    assert.match(await page.innerText('#axisNote'),/falls below/);
    await snap('chain-300','#chain');
    await page.fill('#seed','50');
    await page.selectOption('#width','96');
    await page.click('#survey button');
    await ready('surveyStatus','computed');
    assert.match(await page.innerText('#surveyStatus'),/Seed 50/);
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('[data-seed="48"]');
    await ready('surveyStatus','saved');
    assert.deepEqual(errors,[]);
    console.log('Offline survey, comparison layers, cached and fresh results, ridge transect and mobile layout passed.');
  } finally {
    await browser.close();
  }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
