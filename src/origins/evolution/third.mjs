import { foundation, coordinates } from '../geology.mjs';
import { rock, columns } from './columns.mjs';
import { applyPulse, coolColumns, observe, ocean } from './experiment.mjs';
import { source, shorten } from './shortening.mjs';
import { coastShape } from './shape.mjs';
import { thermalProfile } from './exposure.mjs';
import { defaultExpansion } from './stellar.mjs';

export const defaults = Object.freeze({
  seed:48,width:192,refine:1,meltDepthM:20000,gap:100,offset:75,
  shortening:0.30,fabric:true,expansion:defaultExpansion,peakYears:100,absorption:0.65,
});

function config(input) {
  const s={...defaults,...input};
  for(const [key,min,max] of [['seed',0,99999],['gap',10,300],['offset',0,225],
    ['meltDepthM',0,50000],['shortening',0,0.5],['expansion',10,256],
    ['absorption',0,1],['peakYears',1,1000]]) {
    if(!Number.isFinite(s[key]) || s[key]<min || s[key]>max) throw RangeError('Invalid '+key);
  }
  if(!Number.isInteger(s.seed) || typeof s.fabric!=='boolean' ||
     ![48,96,192,384,768].includes(s.width) || ![1,2,4].includes(s.refine))
    throw RangeError('Invalid seed, fabric or resolution');
  return {...s,miles:1200,height:s.width*5/8};
}

function copy(c) {
  return Object.fromEntries(Object.entries(c).map(([key,stock])=>[key,stock.slice()]));
}
const sum = field=>field.reduce((a,b)=>a+b,0);

// Fixed exposure mask at the end of emplacement. Apply thermal strain only
// on dry rock, then re-solve the ocean. No instantaneous land removal.
function illuminate(s,base,frame,profile,offset) {
  const {bed}=frame.map, heated=bed.slice(), depth=new Float32Array(bed.length);
  const area=(s.miles/s.width)**2;
  let exposed=0,molten=0,melt=0,maxDepth=0,maxLift=0;
  for(let k=0;k<bed.length;k++) {
    if(bed[k]<0) continue;
    const [x,y]=coordinates(s,k);
    const obs=profile.read(Math.hypot(x-offset,y));
    exposed++;
    heated[k]+=obs.finalLift;
    depth[k]=obs.deepest;
    if(obs.deepest>0) molten++;
    melt+=obs.maxMelt;
    maxDepth=Math.max(maxDepth,obs.deepest);
    maxLift=Math.max(maxLift,obs.finalLift);
  }
  const sea=ocean(heated,base.volume);
  for(let k=0;k<bed.length;k++) heated[k]-=sea.level;
  frame.map.bed=heated;
  frame.map.melt=depth;
  frame.light={dryMi2:exposed*area,moltenMi2:molten*area,peakMeltKm3:melt*area*1.609344**2/1000,
    maxDepth,maxLift,seaShift:sea.level,waterError:sea.error};
  frame.landMi2=(bed.length-sea.wet)*area;
  frame.level+=sea.level;
  frame.waterError=Math.max(frame.waterError,sea.error);
  frame.high=-Infinity;
  frame.maxDepth=0;
  for(const z of heated) {
    frame.high=Math.max(frame.high,z);
    frame.maxDepth=Math.max(-z,frame.maxDepth);
  }
}

function measure(s,base,c,age,profile,offset=0) {
  const f=observe(s,base,c,age,true);
  if(profile) illuminate(s,base,f,profile,offset);
  f.shape=coastShape(f.map.bed,s.width,s.miles/s.width);
  const cellM2=(s.miles/s.width*1609.344)**2;
  const inherited=c.inherited ?? c.root;
  f.oldMass=sum(inherited)*cellM2;
  f.peakRootKm=0;
  let stableCells=0;
  for(let k=0;k<c.root.length;k++) {
    f.peakRootKm=Math.max(f.peakRootKm,f.map.root[k]/1000);
    stableCells+=f.map.stable[k];
  }
  f.strongMi2=stableCells*cellM2/1609.344**2;
  if(s.fields) {
    const old=Float32Array.from(inherited,v=>v/rock.root);
    const {bed,root,stable,melt}=f.map;
    f.map={bed:Float32Array.from(bed),root:Float32Array.from(root),old,stable,melt};
  } else delete f.map;
  return f;
}

// Branch only after constructing the shared old core. Each pair receives
// equal total inputs. The quiet branch runs for exactly the same time.
export function thirdGeneration(input={}) {
  const s=config(input), base=foundation(s), initial=columns(s.width*s.height);
  const profile=thermalProfile(s);
  applyPulse(s,base,initial,source(s,0,0),{first:true});
  const first=measure(s,base,initial,1,profile);
  coolColumns(initial,39);
  applyPulse(s,base,initial,source(s,0,1));
  const second=measure(s,base,initial,41,profile);
  coolColumns(initial,s.gap/2);
  initial.inherited=initial.root.slice();
  const start=41+s.gap, mass=source(s,s.offset,2), runs=[];
  for(const compressed of [false,true]) {
    const pair=copy(initial);
    if(compressed) shorten(s,pair,s.shortening);
    coolColumns(pair,s.gap/2);
    const before=measure(s,base,pair,start);
    for(const forcing of ['quiet','normal','protected']) {
      const c=copy(pair);
      if(forcing==='quiet') coolColumns(c,1);
      else applyPulse(s,base,c,mass,{strip:forcing==='normal'});
      const peak=measure(s,base,c,start+1,forcing==='quiet'?null:profile,s.offset);
      coolColumns(c,300);
      const final=measure(s,base,c,start+301);
      const survival=before.oldMass ? final.oldMass/before.oldMass : null;
      runs.push({forcing,compressed,before,peak,final,survival});
    }
  }
  return {s,first,second,runs,thermal:{center:profile.center,radius:profile.radius,maxError:profile.maxError}};
}
