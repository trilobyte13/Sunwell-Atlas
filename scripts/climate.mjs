import { writeFile } from 'node:fs/promises';
import { presets } from '../src/landscape/climate/parameters.mjs';
import { study,matches } from '../src/landscape/climate/study.mjs';

const cases={
  ...presets,M:{type:'M'},K:{type:'K'},F:{type:'F'},
  coastFine:{refine:2},Ffine:{type:'F',refine:2},deepFine:{depth:150,refine:2},
  inlandFine:{sea:0,refine:2},extended:{cycles:24},deepExtended:{cycles:24,depth:150},
  Fextended:{cycles:24,type:'F'},moreCapture:{capture:20},noCapture:{capture:0},
  noBasal:{geothermal:0},clear:{opacity:.05},haze:{opacity:.2},Khaze:{type:'K',opacity:.2},
  fast:{speed:3},weakIR:{emissivity:.72},strongIR:{emissivity:.52},
  shortYear:{periodHr:8,yearDays:1},daily:{swing:0},prior:{cycles:0},
  FnoCapture:{type:'F',capture:0},FmoreCapture:{type:'F',capture:20},
  Fmonths:{type:'F',yearDays:720},
  monthsDeep:{yearDays:720,depth:150},Kfine:{type:'K',refine:2},Mfine:{type:'M',refine:2}
};
if(process.argv[2]==='--audit') {
  const runs={};
  for(const [key,input] of Object.entries(cases)) {
    const s=study(input);
    for(const row of s.rows)delete row.series;
    runs[key]=s;
    console.log(key,s.rows.filter(q=>matches(q)).map(q=>q.distance).join(' '));
  }
  await writeFile(new URL('../docs/climate-audit.json',import.meta.url),
    JSON.stringify({version:1,runs},null,2)+'\n');
} else console.log(JSON.stringify(study(JSON.parse(process.argv[2]??'{}')),null,2));
