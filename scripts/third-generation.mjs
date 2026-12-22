import { parseArgs } from 'node:util';
import { thirdGeneration } from '../src/origins/evolution/third.mjs';
import { province } from '../src/origins/evolution/province.mjs';
import { thermalProfile } from '../src/origins/evolution/exposure.mjs';

const {values}=parseArgs({options:{
  seed:{type:'string'},width:{type:'string'},offset:{type:'string'},gap:{type:'string'},
  shortening:{type:'string'},expansion:{type:'string'},peakYears:{type:'string'},
  absorption:{type:'string'},refine:{type:'string'},meltDepthM:{type:'string'},
  radial:{type:'boolean'},province:{type:'boolean'},audit:{type:'boolean'},
}});
const {radial,province:regional,audit,...params}=values;
const options={fabric:!radial,...Object.fromEntries(Object.entries(params).map(([k,v])=>[k,Number(v)]))};

function survey() {
  const shapes=[],roots=[],light=[];
  for(const seed of [48,49,50,51,52,53]) {
    for(const fabric of [false,true]) {
      for(const width of seed===48?[192,384]:[192]) {
        const p=province({seed,fabric,width});
        shapes.push({seed,fabric,width,landMi2:p.landMi2,...p.shape,blockMi2:p.blockMi2,high:p.high,
          submergedReferenceHigh:p.submergedReferenceHigh,
          budgetError:Math.max(p.waterError,p.budget.heatError,p.budget.massError)});
      }
    }
  }
  for(const seed of [48,49,50]) {
    for(const fabric of [false,true]) {
      for(const offset of seed===48 && fabric?[0,75,150]:[75]) {
        for(const [width,refine] of seed===48 && fabric && offset===75?[[192,1],[384,1],[192,2]]:[[192,1]]) {
          const {runs}=thirdGeneration({seed,fabric,offset,width,refine});
          for(const r of runs) roots.push({seed,fabric,offset,width,refine,shortened:r.compressed,
            forcing:r.forcing,beforeMi2:r.before.blockMi2,afterMi2:r.final.blockMi2,landMi2:r.final.landMi2,
            survival:r.survival,shape:r.final.shape,exposure:r.peak.light});
        }
      }
    }
  }
  for(const expansion of [10,20,30,100,256]) {
    for(const peakYears of expansion===20?[10,100,1000]:[100]) {
      const p=thermalProfile({expansion,peakYears});
      const {peakK,deepest,maxMelt,finalLift}=p.center;
      light.push({expansion,peakYears,radiusMi:p.radius,peakK,deepest,maxMelt,finalLift,error:p.maxError});
    }
  }
  return {shapes,roots,light};
}

if (regional && Object.keys(params).some(k=>!['seed','width','refine'].includes(k)))
  throw RangeError('The province comparison only varies seed, width, refinement and radial mode');
if (audit && (regional||radial||Object.keys(params).length)) throw RangeError('Audit uses fixed inputs');
const result=audit ? survey() : regional ? province(options) : thirdGeneration(options);
console.log(JSON.stringify(result));
