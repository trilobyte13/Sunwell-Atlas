import {writeFile} from 'node:fs/promises';
import {study} from '../src/landscape/conduit/study.mjs';
import {runThermal} from '../src/landscape/thermal/model.mjs';

const controls={
  aging:{},fixed:{fixed:true},reduced:{workPct:0.01},strong:{workPct:1},
  open:{supportPct:100},unsupported:{supportPct:0},noWork:{workPct:0},
  above:{belowPct:0},faint:{emergencePct:1},longRise:{transitYr:4},
  smaller:{expansion:10},uncompressed:{expansion:256},
  space:{refine:2},time:{timeRefine:2}
};
function report(input) {
  const {s,results}=study(input);
  return {s,results:results.map(({type,summary,budget,frames,milestones})=>({
    type,summary,budget,stages:milestones.map(i=>frames[i])
  }))};
}
if(process.argv[2]==='--audit') {
  const runs={},thermal={};
  for(const [key,s] of Object.entries(controls)) {
    console.time(key);
    runs[key]=report(s);
    console.timeEnd(key);
  }
  const buried={uniform:{uniform:true},moving:{},dim:{buriedPct:1},
    dimLong:{buriedPct:1,dwellYr:1000},brightLong:{dwellYr:1000}};
  for(const [name,input] of Object.entries(buried)) {
    const r=runThermal(input);
    thermal[name]={input,unresolved:r.unresolved,peakLiquid:r.peakLiquid,
      peakRise:r.peakRise,formation:r.frames[1].budget,energy:r.frames.at(-1).budget};
  }
  await writeFile(new URL('../docs/conduit-audit.json',import.meta.url),
    JSON.stringify({version:1,runs,thermal},null,2)+'\n');
} else console.log(JSON.stringify(report(JSON.parse(process.argv[2]??'{}')),null,2));
