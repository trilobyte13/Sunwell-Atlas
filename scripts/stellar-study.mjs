// Headless JSON to stdout. --cells emits one JSON record per drowned location.
import { parseArgs } from 'node:util';
import { experiment, scenarios } from '../src/origins/evolution/experiment.mjs';
import { solarTrack, directLight, defaultExpansion } from '../src/origins/evolution/stellar.mjs';
import { controls } from './stellar-controls.mjs';

const {values} = parseArgs({options:{
  seed:{type:'string',default:'48'}, width:{type:'string',default:'192'},
  expansion:{type:'string',default:String(defaultExpansion)}, depth:{type:'string',default:'20'},
  refine:{type:'string',default:'1'}, cells:{type:'boolean'}, controls:{type:'boolean'},
}});
if (values.cells) controls(row => console.log(JSON.stringify(row)));
else if (values.controls) console.log(JSON.stringify(controls(),null,2));
else {
  const options = {seed:Number(values.seed),width:Number(values.width),
    meltDepthM:Number(values.depth)*1000,refine:Number(values.refine)};
  const expansion = Number(values.expansion);
  const track = solarTrack(expansion).map(star => ({...star,at1000Mi:directLight(star,1000)}));
  const cases = scenarios.map(s => experiment(s.id,options));
  console.log(JSON.stringify({version:1,options,expansion,track,cases},null,2));
}
