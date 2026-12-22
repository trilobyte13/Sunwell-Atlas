import { writeFile } from 'node:fs/promises';
import { runRift } from '../src/landscape/rift/model.mjs';
import { settings, pairBand, presets } from '../src/landscape/rift/forcing.mjs';

const audit = process.argv[2]==='--audit';
const cases = audit ? [
  ...[48,49,50,51,52,53].map(seed=>({seed})),
  ...[48,49,50].map(seed=>({seed,width:768})),
  {refine:2}, {width:192}, {rate:0}, {share:0}, {runoff:0},
  ...[450,650,1200,1500].map(spacing=>({spacing})),
  {altitude:200}, {type:'K',altitude:200}, {type:'K',altitude:440},
  {type:'G',altitude:200,spacing:1500}, {type:'G',altitude:970,spacing:1500},
  {type:'F',altitude:200,spacing:1500}, {type:'F',altitude:1590,spacing:1500},
  {type:'G',altitude:1190,spacing:1500}, {type:'F',altitude:2400,spacing:1500},
  {type:'G',altitude:1190,spacing:900}, {type:'F',altitude:2400,spacing:900},
  {type:'K',altitude:440,spacing:450}, {type:'K',altitude:440,spacing:650},
  ...[450,650,900,1200].map(spacing=>({history:'staggered',spacing})),
  ...[49,50].map(seed=>({history:'staggered',seed})),
  {history:'staggered',type:'K',altitude:440}
] : [JSON.parse(process.argv[2] ?? '{}')];

const results=[];
for(const input of cases) {
  const start=performance.now();
  const r=runRift({...input,fields:false});
  console.error(JSON.stringify(input),Math.round(performance.now()-start)+' ms');
  const {waves,...summary}=r;
  results.push(summary);
}
if(audit) {
  const pairs=Object.keys(presets).map(type=>pairBand(settings({altitude:200}),type));
  await writeFile(new URL('../docs/rift-audit.json',import.meta.url),
    JSON.stringify({pairs,results},null,2)+'\n');
} else console.log(JSON.stringify(results[0],null,2));
