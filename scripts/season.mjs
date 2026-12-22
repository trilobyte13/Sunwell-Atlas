import { writeFile } from 'node:fs/promises';
import { experiments } from '../src/landscape/season/clocks.mjs';
import { study } from '../src/landscape/season/study.mjs';

const cases={...experiments,
  M:{type:'M'},K:{type:'K'},F:{type:'F'},severalWeeks:{yearDays:90},
  longest:{periodHr:256,yearDays:2922,distanceMi:1000},
  longestFine:{periodHr:256,yearDays:2922,distanceMi:1000,grid:2,refine:2},
  longDay:{periodHr:256},shortDay:{periodHr:8},oneDay:{periodHr:8,yearDays:1},
  narrow:{radiusKm:60},open:{closure:0},noMix:{speed:0},highOpacity:{opacity:.2},
  lowOpacity:{opacity:.05},coldStart:{warmYears:0},spin:{warmYears:2},
  clock:{refine:2},rings:{grid:2},both:{grid:2,refine:2},
  distantFine:{...experiments.distant,grid:2,refine:2},
  pairFine:{...experiments.pair,refine:2},
  ridge:{...experiments.opposite,neighbors:experiments.opposite.neighbors.map(v=>({...v,ridge:9}))}
};
if(process.argv[2]==='--audit') {
  const runs={};
  for(const [key,input] of Object.entries(cases)) {
    console.time(key);
    runs[key]=study(input);
    console.timeEnd(key);
  }
  await writeFile(new URL('../docs/season-audit.json',import.meta.url),
    JSON.stringify({version:1,runs},null,2)+'\n');
} else console.log(JSON.stringify(study(JSON.parse(process.argv[2]??'{}')),null,2));
