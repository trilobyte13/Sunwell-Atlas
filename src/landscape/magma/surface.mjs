import { material, enthalpy, fraction, mile, cp, conductivity, year } from '../thermal/physics.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { density, surfacePressure } from './feeder.mjs';

const basalt=material(0), floor=273.15, lava=1600;
const cold=enthalpy(basalt,floor), fresh=enthalpy(basalt,lava);
const emissivity=0.95, molarMass=0.04;
export const vaporLatent=1.7e7;

// Molten bulk silicate Earth proxy. Input K, output Pa.
// See docs/magma.md for the fit and limits of a single-species model.
export function saturation(t) {
  return 1e5*10**(-30.6757-8228.146/t+9.3974*Math.log10(t));
}
function boilingPoint() {
  let lo=2000,hi=4000;
  for(let i=0;i<48;i++) {
    const t=(lo+hi)/2;
    if(saturation(t)>surfacePressure) hi=t; else lo=t;
  }
  return (lo+hi)/2;
}
export const boiling=boilingPoint();

// An isothermal grey layer in radiative equilibrium emits equally up and
// down. Include repeated reflections at the opaque surface. Incident and
// outgoing fluxes refer to the top of the local vapor column.
export function transmission(column,opacity) {
  return Math.exp(-opacity*column);
}

// Actual moving mass above the aperture, including condensate in flight.
// Integrate a constant source and first-order removal over the interval.
export function advect(column,rate,dt,residence) {
  return column+(rate*residence-column)*(-Math.expm1(-dt/residence));
}
export function coupling(transmit) {
  const half=(1-transmit)/2;
  return emissivity*(1-half)/(1-(1-emissivity)*half);
}

// Exact irradiance averaged over the aperture of a horizontal circular
// basin. The sphere always stays above the rim. Integrate with more
// samples near the brief lower turning point than at high altitude.
export function exposure(s,b,star,heightMi) {
  const low=star.radius+1000*s.clearanceKm;
  const high=Math.max(low,heightMi*mile);
  const n=36*s.refine, span=s.periodHr*1800;
  const a=Math.max(2,Math.log(high/low));
  const time=u=>span*Math.sinh(a*u)/Math.sinh(a);
  const half=[];
  for(let i=0;i<n;i++) {
    const start=time(i/n),end=time((i+1)/n);
    const theta=(start+end)*Math.PI/(4*span);
    const h=s.motion==='slow'?low+2*(high-low)*Math.sin(theta/2)**2:
      Math.hypot(low*Math.cos(theta),high*Math.sin(theta));
    const d=Math.hypot(b.radius,h);
    const flux=star.power/(2*Math.PI*d*(d+h));
    half.push({dt:end-start,h,flux});
  }
  return [...half,...half.slice().reverse()];
}

// Backward energy balance in a fixed-mass surface layer. Rising fresh
// melt replaces equal mass at surface enthalpy. Evaporation exposes new
// material at the reference enthalpy. The circulating flow returns at
// least at liquidus and transfers no net mass. All fluxes are W/m² or
// kg/(m² s). Cooling at the lower boundary is a separate heat sink.
function solve(start,step,env,out,column) {
  const {s,feed,exchange,conductance}=env;
  const {dt,flux}=step;
  const old=enthalpy(basalt,start);
  const capacity=density*s.skinM/dt;
  const incident=flux+sigma*floor**4;
  const trans=transmission(column,s.opacity),eff=coupling(trans);
  function residual(t,record) {
    const p=Math.min(surfacePressure,saturation(t));
    const net=eff*(incident-sigma*t**4);
    const h=enthalpy(basalt,t);
    const recharge=feed*(fresh-h);
    const contrast=Math.max(0,lava-Math.max(t,basalt.solidus+basalt.span));
    const loop=exchange*Math.sqrt(contrast/127);
    const carried=loop*cp*contrast;
    const conducted=conductance*(t-floor);
    const cost=vaporLatent+h-cold;
    const swept=s.wind*p*molarMass/(8.31446*t);
    const stored=capacity*(h-old);
    const r=net+recharge+carried-conducted-swept*cost-stored;
    if(record) {
      const boil=t===boiling?Math.max(0,r)/cost:0;
      Object.assign(out,{t,trans,net,recharge,carried,conducted,loop,stored,
        swept,boil,vapor:swept+boil,plume:(swept+boil)*cost,liquid:fraction(basalt,h)});
    }
    return r;
  }
  let lo=floor,hi=boiling;
  if(residual(hi,false)>=0) {
    residual(hi,true);
    return;
  }
  // Safeguarded scalar root, split at phase boundaries by the enthalpy
  // law. Avoid iterating through individual days over geological time.
  for(let j=0;j<43;j++) {
    const mid=(lo+hi)/2;
    if(residual(mid,false)>0) lo=mid; else hi=mid;
  }
  residual((lo+hi)/2,true);
}

const keys=['net','recharge','carried','conducted','loop','stored','swept','boil','vapor','plume','liquid'];

// Return a periodic representative day at this age. The end of one age
// is only a starting guess for the next solve.
export function cycle(s,b,star,heightMi,feed,available,guess=700,trace=false) {
  const schedule=exposure(s,b,star,heightMi);
  // Bound the counterflow by the remaining source. For each kg of
  // extracted melt at most the associated mass of hot matrix can donate
  // a 127 K sensible heat increment, even if the loop turns many times.
  const heatLimit=s.meltPct?feed*(100-s.meltPct)/s.meltPct:0;
  const exchange=Math.min(heatLimit,density*s.exchange*1e-3*available);
  const skinDepth=Math.sqrt(Math.PI*conductivity/(density*cp)*year*(1+star.years));
  const env={s,feed,exchange,conductance:conductivity/skinDepth};
  const residence=b.radius/s.airSpeed;
  const seconds=s.periodHr*3600;
  const point={};
  let t=guess,column=0,priorStart,priorDrift;
  for(let attempt=0;attempt<256;attempt++) {
    const start=t,initialColumn=column;
    const day={peak:0,minimum:Infinity,light:0,blocked:0,meltTime:0,boilTime:0,
      peakColumn:0,removed:0,series:[]};
    for(const k of keys) day[k]=0;
    let elapsed=0;
    for(const step of schedule) {
      // Causal optical depth. Emitted mass is available from the next
      // interval. Convergence is checked against half-sized phase steps.
      solve(t,step,env,point,column);
      const next=advect(column,point.vapor,step.dt,residence);
      day.removed+=(column+step.dt*point.vapor-next)/seconds;
      column=next;
      day.peakColumn=Math.max(day.peakColumn,column);
      const before=t;
      t=point.t;
      const weight=step.dt/seconds;
      elapsed+=step.dt;
      day.peak=Math.max(day.peak,t);
      day.minimum=Math.min(day.minimum,t);
      day.light+=step.flux*weight;
      day.blocked+=step.flux*(1-point.trans)*weight;
      // Interpolate a crossing within the time bin, so a short pulse
      // does not assign an entire interval to the molten state.
      const hot=Math.max(before,t),cool=Math.min(before,t);
      if(cool>=basalt.solidus) day.meltTime+=weight;
      else if(hot>basalt.solidus) day.meltTime+=weight*(hot-basalt.solidus)/(hot-cool);
      if(point.boil>0) day.boilTime+=weight;
      for(const k of keys) day[k]+=point[k]*weight;
      if(trace) day.series.push({phase:elapsed/seconds,temperature:t,trans:point.trans,
        vapor:point.vapor,flux:step.flux,height:step.h,column});
    }
    if(Math.abs(t-start)<0.00001 && Math.abs(column-initialColumn)<1e-7) {
      day.outgoing=day.light-day.net;
      day.end=t;
      day.iterations=attempt+1;
      day.error=Math.abs(day.net+day.recharge+day.carried-day.conducted-day.plume-day.stored)/
        Math.max(1,day.light+Math.abs(day.recharge)+day.carried);
      if(!(day.error<1e-6)) throw Error('Surface energy imbalance '+day.error);
      return day;
    }
    // A cold, thick skin can keep nearly all of its heat over a short
    // cycle. Use a bounded secant step on its periodic temperature once
    // airborne mass has converged. Relax strong vapor feedback separately.
    const drift=t-start;
    if(attempt>=6 && Math.abs(column-initialColumn)<1e-6 && priorDrift!==drift) {
      const root=start-drift*(start-priorStart)/(drift-priorDrift);
      if(root>=floor && root<=boiling) t=root;
    } else if(attempt>=12) {
      const blend=attempt<30?0.5:attempt<110?0.2:0.08;
      t=start+blend*drift;
      column=initialColumn+blend*(column-initialColumn);
    }
    priorStart=start;
    priorDrift=drift;
  }
  throw Error('Surface cycle failed to converge');
}
