import { foundation, coordinates } from '../origins/geology.mjs';
import { columns, budget } from '../origins/evolution/columns.mjs';
import { applyPulse, coolColumns } from '../origins/evolution/experiment.mjs';
import { provinceSites } from '../origins/evolution/province.mjs';
import { source } from '../origins/evolution/shortening.mjs';
import { coastShape } from '../origins/evolution/shape.mjs';
import { terrainState, datum, surface, thickness, audit } from './rock.mjs';
import { spread } from './spreading.mjs';
import { routeSediment } from './rivers.mjs';
import { thermalProfile } from '../origins/evolution/exposure.mjs';
import { redistribute } from './lava.mjs';
import { fractureNetwork } from './fractures.mjs';

export const defaults=Object.freeze({seed:48,width:192,refine:1,viscosity:3e20,expansion:20,
  runoff:1,peakYears:100,absorption:0.65});
export function validate(input) {
  const s={...defaults,...input};
  if(!Number.isInteger(s.seed)||s.seed<0||s.seed>99999||![48,96,192,384].includes(s.width)
      || ![1,2].includes(s.refine)) throw RangeError('Invalid survey seed or resolution');
  for(const [name,lo,hi] of [['viscosity',1e20,3e21],['expansion',10,256],['peakYears',1,1000],
    ['absorption',0,1],['runoff',0,3]]) {
    if(!(Number.isFinite(s[name]) && s[name]>=lo && s[name]<=hi)) throw RangeError('Invalid '+name);
  }
  return {...s,height:s.width*5/8,miles:1920,dx:1920*1609.344/s.width,meltDepthM:20000,fabric:true};
}

export function summarize(s,g) {
  const area=(s.miles/s.width)**2, factor=area*1.609344**2/1000;
  const sediment=Float32Array.from(g.bed,(_,i)=>thickness(g.sediment,i));
  const heights=g.bed.filter(h=>h>=0).sort();
  const shape=coastShape(g.bed,s.width,s.miles/s.width);
  const shelf=g.bed.reduce((n,z)=>n+Number(z<0 && z>=-200),0)*area;
  const sum=sediment.reduce((a,b)=>a+b,0);
  const out={land:area*heights.length,shelf,shape,high:heights.at(-1)??null,
    p95:heights[Math.floor(0.95*heights.length)]??null,level:g.sea,
    flowKm3:g.flowVolume*factor,erodedKm3:g.riverVolume*factor,marineKm3:g.marineVolume*factor,
    sedimentKm3:sum*factor,movedKm3:g.lavaVolume*factor,
    massError:g.peakError,waterError:g.maxWaterError};
  if(s.fields) out.map={bed:Float32Array.from(g.bed),sediment,cut:Float32Array.from(g.cut),
    moved:Float32Array.from(g.meltMoved)};
  return out;
}

// Share the costly deep history only among branches with identical input.
// Deposits enter at the end of each 1 Myr feeder. All older material
// continues to evolve between events and through the final 300 Myr.
export function simulation(input={},branches=[0,1,2,3],progress,trial={}) {
  const s=validate(input);
  if(!branches.length || branches.some(n=>!Number.isInteger(n)||n<0||n>5))
    throw RangeError('Invalid stage');
  if(branches.some(n=>n>=4) && branches.some(n=>n<4)) throw RangeError('Fractures require a separate history');
  if(trial.miles) { s.miles=trial.miles; s.dx=s.miles*1609.344/s.width; }
  const n=s.width*s.height,base=foundation(s),c=columns(n);
  const sites=trial.sites??provinceSites(s.seed), states=branches.map(()=>terrainState(n));
  if (!sites.length || sites.some((site,i)=>!Number.isFinite(site.start) ||
    site.start<(i ? sites[i-1].start+1 : 0))) throw RangeError('Survey requires non-overlapping 1 Myr pulses');
  const profile=branches.some(v=>v>=3)?(trial.profile??thermalProfile(s)):null;
  const supply=branches[0]>=4 ? fractureNetwork(s,trial) :
    site=>source({...s,fabric:!trial.radial},site.x,site.id,site.y);
  const end=sites.at(-1).start+1;
  const background=Float64Array.from(base.basement,(_,i)=>{
    const [x,y]=coordinates(s,i);
    return 360*Math.exp(-(x*x+y*y)/330**2);
  });
  let time=0;
  const level=()=>datum(base,c,background,Math.exp(-Math.max(0,time-end)/25));
  function evolve(field,dt,wetMyr) {
    for(let j=0;j<states.length;j++) {
      const g=states[j],stage=branches[j];
      if(stage===0) continue;
      surface(g,field,base.volume);
      spread(s,g,c,dt,stage===5);
      if(stage>=2) {
        surface(g,field,base.volume);
        routeSediment(s,g,wetMyr);
      }
    }
  }
  function advance(to) {
    while(time<to) {
      const dt=Math.min(to-time,(time<end+40?4:12)/s.refine);
      evolve(level(),dt,dt*0.002);
      coolColumns(c,dt);
      time+=dt;
    }
  }
  for(const site of sites) {
    advance(site.start);
    const a=c.basalt.slice(),b=c.light.slice();
    const mass=supply(site);
    applyPulse(s,base,c,mass,{first:site.cohort===0});
    time++;
    const field=level();
    for(let j=0;j<states.length;j++) {
      const g=states[j];
      for(let i=0;i<n;i++) {
        g.solid.mafic[i]+=c.basalt[i]-a[i];
        g.solid.felsic[i]+=c.light[i]-b[i];
      }
      if(branches[j]>=3) {
        surface(g,field,base.volume);
        redistribute(s,g,site,profile);
      }
    }
    evolve(field,1,0.1);
    for(const g of states) audit(g,c);
    progress?.(site.id+1,sites.length);
  }
  advance(end+300);
  const final=level();
  const stages=states.map((g,j)=>{
    surface(g,final,base.volume);
    audit(g,c);
    return {stage:branches[j],...summarize(s,g)};
  });
  return {s,stages,sites,budget:budget(c,s.dx*s.dx)};
}

export function comparison(input={},progress) {
  const profile=thermalProfile(validate(input));
  const result=simulation(input,[0,1,2,3],(i,n)=>progress?.(i,2*n),{profile});
  const last=simulation(input,[4,5],(i,n)=>progress?.(n+i,2*n),{profile});
  if(Math.abs(last.budget.input/result.budget.input-1)>1e-9) throw Error('Unequal source masses');
  result.stages.push(...last.stages);
  result.fractureBudget=last.budget;
  result.meltingRadius=profile.radius;
  return result;
}
