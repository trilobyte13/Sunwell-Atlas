// Run in an installed Chromium browser. Time only worker computation,
// excluding map drawing, message transfer and one cold start per path.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
const paths=process.argv.slice(2);
if (!paths.length) paths.push('origins.html');

try {
  for (const path of paths) {
    const page=await browser.newPage();
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      window.Worker=class extends Worker {
        constructor(url,opts) {
          super(url,opts);
          window.studyWorker=this;
        }
      };
    });
    await page.goto(pathToFileURL(resolve(path)).href);
    await page.waitForFunction(()=>window.studyWorker && document.getElementById('busy').hidden);
    let id=10000;
    async function run(gpu,config) {
      const report=await page.evaluate(({gpu,config,id})=>new Promise((done,fail)=>{
        const worker=window.studyWorker;
        function read({data}) {
          if (data.id!==id||data.progress) return;
          worker.removeEventListener('message',read);
          if (data.error) return fail(Error(data.error));
          const {backend,fallback,state,weather,hydrology}=data.model;
          done({ms:Math.round(data.ms),backend,fallback,sample:state[4*(28*112+35)+3],
            error:weather.totals.maxEnergyError,water:hydrology?.budget.coupledError});
        }
        worker.addEventListener('message',read);
        worker.postMessage({id,config,gpu});
      }),{gpu,config,id:++id});
      if (gpu && (report.fallback || !report.backend.startsWith('WebGPU'))) throw Error(report.fallback || 'GPU unavailable');
      return report;
    }
    const modes=path.includes('baseline') ? [false,true] : [false,'water','air',true];
    console.log(path,'warm-up');
    for (const gpu of modes) console.log(gpu,await run(gpu,{days:2}));
    const rounds=Number(process.env.ATLAS_ROUNDS || 3);
    for (const config of [{days:7},{days:2,width:192,height:120}]) {
      const samples=modes.map(()=>[]);
      for (let i=0;i<rounds;i++) {
        for (let j=0;j<modes.length;j++) {
          const index=(j+i)%modes.length;
          const report=await run(modes[index],config);
          samples[index].push(report.ms);
        }
      }
      for (let i=0;i<modes.length;i++) {
        const times=samples[i].sort((a,b)=>a-b);
        console.log(config,modes[i],times,'median ms',times[Math.floor(times.length/2)]);
      }
    }
    await page.close();
  }
} finally { await browser.close(); }
