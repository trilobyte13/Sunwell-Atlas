import { sigma } from '../atmosphere.mjs';
import { rock } from './columns.mjs';
import { solarTrack, directLight } from './stellar.mjs';

// A shallow thermal column independent of the feeder's energy budget.
// Depth in m, time in s, enthalpy per unit surface area in J/m².
const year=31557600, base=260, emissivity=0.95;
const solidus=1253, liquidus=1473, fusion=350000, conductivity=2.6;
const liquid=t=>Math.max(0,Math.min(1,(t-solidus)/(liquidus-solidus)));
const h=t=>rock.heatCapacity*(t-base)+fusion*liquid(t);
const capacity=t=>rock.heatCapacity+(t>solidus && t<liquidus ? fusion/(liquidus-solidus) : 0);
const emission=t=>emissivity*sigma*(t**4-base**4);

// Nodes at the surface and progressively greater depths. A no-flux lower
// boundary is placed well below the 100 kyr thermal disturbance.
function thermalColumn(refine) {
  const n=1+52*refine, array=()=>new Float64Array(n);
  const z=array(), weight=array(), conduct=array(), t=array(), prior=array();
  const diag=array(), rhs=array();
  for(let i=0;i<n;i++) {
    z[i]=30*(1.13**(i/refine)-1);
    if(i) conduct[i]=conductivity/(z[i]-z[i-1]);
    t[i]=base;
  }
  for(let i=0;i<n;i++) weight[i]=((z[i+1]??z[i])-(z[i-1]??z[i]))*0.5;

  // Backward Euler, Newton corrections to the tridiagonal enthalpy
  // residual. Bound jumps across phase boundaries to avoid oscillation.
  function step(dt,q) {
    prior.set(t);
    for(let iteration=0;iteration<36;iteration++) {
      for(let i=0;i<n;i++) {
        const up=conduct[i],down=conduct[i+1]??0;
        const scale=rock.basalt*weight[i]/dt;
        const residual=(i ? up*(t[i-1]-t[i]) : q-emission(t[0]))
          +(i<n-1 ? down*(t[i+1]-t[i]) : 0) - scale*(h(t[i])-h(prior[i]));
        const m=i ? up/diag[i-1] : 0;
        diag[i]=scale*capacity(t[i])+up+down-m*up+(i ? 0 : 4*emissivity*sigma*t[0]**3);
        rhs[i]=residual+(i ? m*rhs[i-1] : 0);
      }
      let delta=0, change=0;
      for(let i=n-1;i>=0;i--) {
        delta=(rhs[i]+(conduct[i+1]??0)*delta)/diag[i];
        const old=t[i];
        let next=old+delta;
        if(old<=solidus && next>liquidus) next=solidus+1e-4;
        if(old>=liquidus && next<solidus) next=liquidus-1e-4;
        if(i===0 && next>2*old) next=2*old;
        change=Math.max(change,Math.abs(next-old));
        t[i]=next;
      }
      if(change<1e-7) return;
    }
    throw Error('Thermal column failed to converge');
  }
  function record() {
    let melt=0, lift=0, energy=0, hot=0;
    for(let i=0;i<n;i++) {
      melt+=weight[i]*liquid(t[i]);
      lift+=weight[i]*rock.expansion*(t[i]-base);
      energy+=weight[i]*rock.basalt*h(t[i]);
      if(t[i]>=solidus) hot=z[i];
      else if(i && t[i-1]>=solidus)
        hot=z[i-1]+(z[i]-z[i-1])*(t[i-1]-solidus)/(t[i-1]-t[i]);
    }
    return {melt,lift,energy,hot,temperature:t[0]};
  }
  return {step,record,t};
}

// Prescribed 100 kyr G analogue. Vary high-state dwell independently of
// expansion and deduct both dwells from the late main sequence.
export function exposure(distance,{expansion=20,peakYears=100,absorption=0.65,refine=1}={}) {
  if (!(Number.isFinite(peakYears) && peakYears>=1 && peakYears<=1000)) throw RangeError('Invalid giant dwell');
  if (!(Number.isFinite(absorption) && absorption>=0 && absorption<=1)) throw RangeError('Invalid absorption');
  if (![1,2].includes(refine)) throw RangeError('Invalid thermal refinement');
  const star=solarTrack(expansion);
  const times=[20000,50000,29000-2*peakYears,peakYears,1000,peakYears];
  const column=thermalColumn(refine);
  let input=0, radiated=0, peakK=base, deepest=0, maxMelt=0;
  const phases=[];
  for(let j=0;j<star.length;j++) {
    const q=directLight(star[j],distance).wattsM2*absorption;
    const end=times[j]*year;
    for(let elapsed=0,step=0.04*year/refine;elapsed<end;step*=1+0.35/refine) {
      const dt=Math.min(step,end-elapsed);
      column.step(dt,q);
      input+=q*dt;
      radiated+=emission(column.t[0])*dt;
      const state=column.record();
      peakK=Math.max(peakK,state.temperature);
      deepest=Math.max(deepest,state.hot);
      maxMelt=Math.max(maxMelt,state.melt);
      elapsed+=dt;
    }
    phases.push({phase:star[j].phase,years:times[j],absorbed:q,...column.record()});
  }
  const final=phases.at(-1);
  const error=Math.abs(input-radiated-final.energy)/Math.max(1,input);
  if (!(error<1e-8)) throw Error('Radiative budget failed');
  return {distance,peakK,deepest,maxMelt,finalLift:final.lift,input,radiated,stored:final.energy,error,phases};
}

// Irradiance is axisymmetric on the unobstructed plane. Solve once per
// sampled radius and interpolate profiles. Resolve the solidus crossing
// explicitly so interpolation cannot invent a fringe of molten rock.
export function thermalProfile(settings) {
  const samples=[];
  const at=r=>exposure(r,settings);
  for(let r=0;r<=1000;r+=r<300 ? 5 : 20) samples.push(at(r));
  while (samples.at(-1).peakK>=solidus) samples.push(at(samples.at(-1).distance*1.5));
  const i=samples.findIndex(s=>s.peakK<solidus);
  let radius=0;
  if(i>0) {
    let lo=samples[i-1].distance, hi=samples[i].distance;
    for(let j=0;j<12;j++) {
      const mid=(lo+hi)/2;
      if(at(mid).peakK>=solidus) lo=mid;
      else hi=mid;
    }
    radius=lo;
    samples.splice(i,0,at(lo),at(hi));
  }
  function read(r) {
    if (!(r>=0 && r<=1000)) throw RangeError('Outside thermal profile');
    let lo=0,hi=samples.length-1;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if(samples[mid].distance>r) hi=mid;
      else lo=mid;
    }
    const a=samples[lo], b=samples[hi];
    const f=(r-a.distance)/(b.distance-a.distance);
    const mix=k=>a[k]+(b[k]-a[k])*f;
    return {peakK:mix('peakK'),maxMelt:r<=radius?mix('maxMelt'):0,
      deepest:r<=radius?mix('deepest'):0,finalLift:mix('finalLift')};
  }
  return {radius,read,center:samples[0],maxError:Math.max(...samples.map(x=>x.error))};
}
