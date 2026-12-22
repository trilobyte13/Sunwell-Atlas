import { writeFile } from 'node:fs/promises';
import { record,sites } from '../src/landscape/column/source.mjs';
import { experiment } from '../src/landscape/column/study.mjs';
import { defaults } from '../src/landscape/column/air.mjs';

const cases={reference:{},noRock:{rockShare:0},lowLift:{rise:2},highLift:{rise:25},
  dusty:{rockShare:.01},slow:{speed:10},fast:{speed:40},humid:{speed:80,humidity:.018},
  clearAir:{tau:.03},noCooling:{emissivity:0},rapidReturn:{returnHours:3}};
const runs={};
for(const [name,site] of Object.entries(sites)) {
  const f=record(site);
  const results={};
  for(const [key,input] of Object.entries(cases)) {
    const q=results[key]=experiment(f,input);
    console.log(name,key,...[100*q.winterRatio,q.climate.minF,q.climate.iceM,q.waterDays,
      q.winterWater,q.mid.excess,q.mid.cloud.tau,q.light.mid.clear,q.light.mid.scatter,
      ...Object.values(q.light.days)].map(x=>+x.toFixed(4)));
  }
  results.fine=experiment(record(site,2),{levels:64});
  runs[name]={site,burialDays:f.winter.longest/86400,results};
}
await writeFile(new URL('../docs/column-audit.json',import.meta.url),
  JSON.stringify({version:1,defaults,runs},null,2)+'\n');
