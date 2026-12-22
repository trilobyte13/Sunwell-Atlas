import { writeFile } from 'node:fs/promises';
import { configure } from '../src/landscape/climate/parameters.mjs';
import { geometry,forcing } from '../src/landscape/climate/forcing.mjs';
import { columnModel,iceEnergy } from '../src/landscape/climate/balance.mjs';
import { plumeYear } from '../src/landscape/climate/plume.mjs';
import { mile } from '../src/landscape/thermal/physics.mjs';

const cases={reference:null,thin:{tau:.03},slow:{speed:10},middle:{},fast:{speed:40},
  strong:{speed:80},opaque:{tau:.3},hot:{excessK:100}};

function replay(p,g,f,mi) {
  const c=columnModel(p.c,g,f);
  for(let i=0;i<p.c.cycles;i++)c.cycle();
  const hi=g.r.findIndex(x=>x>=mi*mile),lo=hi-1;
  const w=(mi*mile-g.r[lo])/(g.r[hi]-g.r[lo]);
  let min=Infinity,max=-Infinity,ice=0;
  function sample() {
    const t=(c.temp[lo]*(1-w)+c.temp[hi]*w)*1.8-459.67;
    min=Math.min(min,t);max=Math.max(max,t);
    ice=Math.max(ice,((1-w)*Math.max(0,-c.water[lo])+w*Math.max(0,-c.water[hi]))/iceEnergy);
  }
  sample();
  const budget=c.cycle(sample);
  return {minF:min,maxF:max,iceM:ice,climateResidual:budget.residual};
}
const runs={};
for(const [name,mi,input] of [['harbor',1061,{type:'F',yearDays:720,depth:150}],['coast',900,{}]]) {
  const p=configure({...input,capture:100}),g=geometry(p),f=forcing(p,g);
  const results={};
  for(const [key,params] of Object.entries(cases)) {
    // Start from 100% of the outgoing radiation, replacing the previous
    // regional source for each replay. Keep the same distribution outside.
    const {basinHeat,stats}=params?plumeYear(f,p.s.radiusKm,params):
      {basinHeat:f.basinHeat.map(v=>v*.1),stats:{annualShare:.1,winterShare:.1}};
    const site=replay(p,g,{...f,basinHeat},mi);
    results[key]={...stats,...site};
    console.log(name,key,...[100*stats.annualShare,100*stats.winterShare,site.minF,site.maxF,site.iceM].map(x=>+x.toFixed(3)));
  }
  runs[name]={settings:p.c,radiusKm:p.s.radiusKm,mi,results};
}
await writeFile(new URL('../docs/plume-audit.json',import.meta.url),JSON.stringify({version:1,runs},null,2)+'\n');
