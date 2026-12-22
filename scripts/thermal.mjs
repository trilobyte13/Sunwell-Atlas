import { writeFile } from 'node:fs/promises';
import { runThermal } from '../src/landscape/thermal/model.mjs';
import { examples } from '../src/landscape/thermal/forcing.mjs';

const off={formationYr:0,transitYr:0,wallPct:0};
const controls={
  reference:{}, cold:{hot:false}, conduction:{convection:false},
  backgroundOnly:off, coldOnly:{...off,hot:false}, noBackground:{background:0},
  formationOnly:{transitYr:0,wallPct:0}, shaftOnly:{formationYr:0,transitYr:0},
  rapid:{formationYr:0.04,transitYr:0.01}, slow:{formationYr:40,transitYr:10},
  narrow:{footprintKm:8}, broad:{footprintKm:75}, close:{spacingMi:450}, far:{spacingMi:1500},
  long:{cycles:7}, longCold:{cycles:7,hot:false}, longBackground:{cycles:7,...off},
  M:examples.M, K:examples.K, G:examples.G, F:examples.F,
  solarFastPassage:{...examples.G,formationYr:0.04,transitYr:0.01},
  solarLowUptake:{...examples.G,wallPct:0.001},
  solarNoPassage:{...examples.G,formationYr:0,transitYr:0},
  solarNoWall:{...examples.G,wallPct:0},
  rapidG:{...examples.G,formationYr:0.04,transitYr:0.01,wallPct:0.001},
  wideG:{...examples.G,footprintKm:120}, refined:{refine:2},
  halfStep:{timeRefine:2}, both:{refine:2,timeRefine:2}
};
if(process.argv[2]==='--audit') {
  const results={};
  for(const [key,input] of Object.entries(controls)) {
    const start=performance.now();
    // Preserve the historical one-mile, uniform-depth sensitivity suite.
    const r=runThermal({diameterMi:1,uniform:true,...input});
    results[key]=r;
    const last=r.frames.at(-1);
    console.log(key,Math.round(performance.now()-start)+'ms',r.peakLiquid.toFixed(1),
      (last.deepK-last.baseK).toFixed(2),(100*r.unresolved).toFixed(2)+'%');
  }
  await writeFile(new URL('../docs/thermal-audit.json',import.meta.url),
    JSON.stringify({version:1,results},null,2)+'\n');
} else {
  console.log(JSON.stringify(runThermal(JSON.parse(process.argv[2]??'{}')),null,2));
}
