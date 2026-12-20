import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'msedge',headless:true});
try {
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
  await page.goto(pathToFileURL(resolve('origins.html')).href);
  await page.waitForFunction(()=>window.studyWorker && document.getElementById('busy').hidden);
  let id=10000;
  async function run(gpu,config) {
    const report=await page.evaluate(({gpu,config,id})=>new Promise((done,fail)=>{
      const worker=window.studyWorker;
      function read({data}) {
        if (data.id!==id||data.progress) return;
        worker.removeEventListener('message',read);
        if (data.error) return fail(Error(data.error));
        const {fallback,engines,timings,ground,sky,weather,hydrology,ocean,s}=data.model;
        const info={ms:Math.round(data.ms),engines,fallback,
          rock:Math.round(timings.geology),sea:Math.round(timings.ocean),air:Math.round(timings.atmosphere),
          active:sky.wells.filter(w=>w.power>0).length, width:s.width,height:s.height,land:ground.z.filter(z=>z>=0).length,
          heat:weather.totals.maxEnergyError,water:hydrology.budget.coupledError};
        const peak=(a,b)=>a.reduce((mx,x,i)=>Math.max(mx,Math.abs(x-b[i])),0);
        if (!gpu) window.cpu=data.model;
        else if (window.cpu && JSON.stringify(window.cpu.s)===JSON.stringify(s)) {
          const c=window.cpu;
          info.diff={z:peak(c.ground.z,ground.z),temperature:peak(c.sky.temperature,sky.temperature),
            ocean:peak(c.ocean.velocity,ocean.velocity),oceanHeat:peak(c.ocean.heat,ocean.heat),
            rain:peak(c.weather.daily,weather.daily)};
        }
        done(info);
      }
      worker.addEventListener('message',read);
      worker.postMessage({id,config,gpu});
    }),{gpu,config,id:++id});
    if (report.fallback || (gpu && !report.engines.atmosphere.startsWith('WebGPU')))
      throw Error(report.fallback || 'WebGPU unavailable');
    return report;
  }

  // Include initialization of the terrain at the target year. A different
  // seed on each repetition prevents reusing a completed landscape.
  const rounds=Number(process.env.ATLAS_ROUNDS || 3);
  const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const counts=(process.env.ATLAS_COUNTS||'2,19,400').split(',').map(Number);
  for (const gpu of [false,true]) await run(gpu,{age:160,count:2,seed:42});
  for (const count of counts) {
    const results=[[],[]];
    const worst={};
    for (let i=0;i<rounds;i++) {
      const config={age:160,count,days:2,seed:48+i};
      const cpu=await run(false,config);
      const gpu=await run(true,config);
      results[0].push(cpu);
      results[1].push(gpu);
      for (const [key,value] of Object.entries(gpu.diff)) worst[key]=Math.max(worst[key]??0,value);
      console.log({config,grid:[gpu.width,gpu.height],engines:gpu.engines,
        land:[cpu.land,gpu.land],ms:[cpu.ms,gpu.ms],heat:gpu.heat,water:gpu.water});
    }
    const summary=results.map(set=>Object.fromEntries(['ms','rock','sea','air'].map(k=>
      [k,median(set.map(x=>x[k]))])));
    console.log(JSON.stringify({count,cpu:summary[0],accelerated:summary[1],worst}));
  }
} finally { await browser.close(); }
