import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {comparison} from '../src/landscape/survey.mjs';
import {chain} from '../src/landscape/chain.mjs';

const {values}=parseArgs({options:{
  seed:{type:'string'},width:{type:'string'},refine:{type:'string'},runoff:{type:'string'},
  peakYears:{type:'string'},expansion:{type:'string'},absorption:{type:'string'},
  viscosity:{type:'string'},spacing:{type:'string'},audit:{type:'boolean'},reference:{type:'boolean'},
}});
const {audit,reference,...params}=values;
const options=Object.fromEntries(Object.entries(params).map(([k,v])=>[k,Number(v)]));
if((audit || reference) && (Object.keys(params).length || audit && reference))
  throw RangeError('Run the audit and reference generation separately with fixed inputs');

if(reference) {
  // Bundle deterministic offline previews. The numerical source stays
  // shared with fresh worker runs. Only display fields are quantized.
  const cache={};
  for(const seed of [48,49,51]) {
    cache['survey'+seed]=comparison({seed,fields:true});
    console.error('Built survey '+seed);
  }
  for(const spacing of [75,150,300,450]) {
    cache['chain'+spacing]=chain({spacing,fields:true});
    console.error('Built chain '+spacing);
  }
  const json=JSON.stringify(cache,(_,value)=>ArrayBuffer.isView(value)?
    Array.from(value,x=>Math.round(x*10)/10):value);
  await writeFile(new URL('../src/landscape/reference.json.gz',import.meta.url),gzipSync(json,{level:9}));
} else if(audit) {
  const regions=[],chains=[];
  for(const seed of [48,49,50,51,52,53]) {
    for(const [width,refine] of seed===48?[[96,1],[192,1],[192,2],[384,1]]:[[192,1]]) {
      const {stages}=comparison({seed,width,refine});
      regions.push({seed,width,refine,stages});
    }
  }
  for(const spacing of [75,150,300,450]) {
    for(const width of [150,300].includes(spacing)?[192,384]:[192]) {
      const {trials}=chain({width,spacing});
      chains.push({width,spacing,trials:trials.map(({aligned,axis,frame})=>({
        aligned,minimum:axis.least,raisedShare:axis.raisedShare,exposedShare:axis.exposedShare,land:frame.land,
      }))});
    }
  }
  console.log(JSON.stringify({regions,chains},null,2));
} else {
  console.log(JSON.stringify('spacing' in options ? chain(options) : comparison(options),null,2));
}
