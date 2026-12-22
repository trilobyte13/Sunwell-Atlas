import { writeFile } from 'node:fs/promises';
import { presets } from '../src/landscape/descent/cases.mjs';
import { study } from '../src/landscape/descent/study.mjs';

const long=presets.long;
const scenarios={
  ...presets, dimPlume:{...long,plumePct:0.01},nearLong:{...long,distanceMi:300},
  farLong:{...long,distanceMi:1000},noSeal:{...long,closure:0},
  partlyLit:{...long,background:0.05},thinnerAir:{...long,opacity:0.05},
  thickerAir:{...long,opacity:0.2},short:{...long,periodHr:8},slow:{...long,periodHr:256},
  shallow:{turnKm:5},refill:{refillM:25},deeper:{turnKm:65,bedKm:90},
  precise:{refine:2},longPrecise:{...long,refine:2}
};
const summary=input=>{
  const {s,classes}=study(input);
  return {s,classes:classes.map(({frames,...v})=>v)};
};
if(process.argv[2]==='--audit') {
  const runs={};
  for(const [name,options] of Object.entries(scenarios))runs[name]=summary(options);
  await writeFile(new URL('../docs/descent-audit.json',import.meta.url),JSON.stringify({version:1,runs},null,2)+'\n');
} else {
  const {s,main:{frames,...v}}=study(JSON.parse(process.argv[2]??'{}'));
  console.log(JSON.stringify({s,result:v},null,2));
}
