import { writeFile } from 'node:fs/promises';
import { study } from '../src/landscape/magma/study.mjs';

const cases={
  baseline:{}, close:{clearanceKm:1}, high:{clearanceKm:100},
  slow:{motion:'slow'}, thin:{skinM:0.03}, deep:{skinM:0.3},
  shortDay:{periodHr:8}, longDay:{periodHr:256}, lowSupply:{permeability:1},
  noFeed:{meltPct:0}, noExchange:{exchange:0}, noOpacity:{opacity:0},
  ash:{opacity:0.1}, fallback:{returnPct:90}, inherited:{initialKm:32},
  giant:{expansion:64}, phase:{refine:2}, ages:{timeRefine:2}, closeFine:{refine:2,clearanceKm:1}
};

function report(input) {
  const {s,results}=study(input);
  return {s,results:results.map(({type,years,geometry,summary,ledger,frames,milestones})=>({
    type,years,geometry,summary,ledger,stages:milestones.map(i=>{
      const {star,day,state,feed,available}=frames[i];
      const {series,...daily}=day;
      return {star,day:daily,state,feed,available};
    })
  }))};
}

if(process.argv[2]==='--audit') {
  const runs={};
  for(const [key,s] of Object.entries(cases)) {
    console.time(key);
    runs[key]=report(s);
    console.timeEnd(key);
  }
  await writeFile(new URL('../docs/magma-audit.json',import.meta.url),
    JSON.stringify({version:1,runs},null,2)+'\n');
} else console.log(JSON.stringify(report(JSON.parse(process.argv[2]??'{}')),null,2));
