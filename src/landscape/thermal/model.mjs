import { settings, events, energyScale, intervalYr } from './forcing.mjs';
import { mesh, footprint } from './grid.mjs';
import { state, refresh, advance, balance } from './transport.mjs';
import { crust, cp, latent, year } from './physics.mjs';

function record(a,control,grid,info,fields) {
  const {n,w,h,dz,rows,mass}=grid;
  refresh(a,grid);
  refresh(control,control.grid);
  const budget=balance(a,grid);
  const dT=new Float32Array(n);
  let peak=0, liquid=0, mantle=0, deep=0, maxRise=0, width=0, base=0, core=0, count=0;
  for(let i=0;i<n;i++) {
    const j=Math.floor(i/w), m=rows[j];
    const change=a.t[i]-control.t[j];
    dT[i]=change;
    const meltKm3=mass[i]*a.melt[i]/m.density/1e9;
    liquid+=meltKm3;
    if(m.z>=crust) mantle+=meltKm3;
    if(m.z>=80000) {
      const dh=cp*change+latent*(a.melt[i]-control.melt[j]);
      deep+=mass[i]*dh;
      if(i%w===0) { core+=a.t[i]; base+=control.t[j]; count++; }
      if(change>=50) width=Math.max(width,grid.edges[i%w+1]/1000);
    }
    peak=Math.max(peak,a.t[i]);
    maxRise=Math.max(maxRise,change);
  }
  const out={...info,years:a.elapsed,peak,maxRise,liquid,mantle,deep,reachKm:width,
    deepK:core/count,baseK:base/count,budget};
  if(fields) out.map={t:Float32Array.from(a.t),melt:Float32Array.from(a.melt),
    eta:Float32Array.from(a.eta,Math.log10),dT};
  return out;
}

// A horizontally uniform control solves only one column with the
// same finite-volume scheme. Every displayed anomaly uses a matched age.
function reference(grid) {
  const {h,w,mass,areas}=grid;
  const column={...grid,n:h,w:1,areas:[areas[0]],radius:grid.edges[1],
    mass:Float64Array.from({length:h},(_,j)=>mass[j*w])};
  return {...state(column),grid:column};
}

export function runThermal(options={}, {fields=false,progress}={}) {
  const s=settings(options);
  const grid=mesh(s), a=state(grid), baseline=reference(grid);
  const stages=events(s), scale=energyScale(s);
  const frames=[];
  const sweep=16*s.refine;
  const shapes={
    Formation:[footprint(grid,s,'Formation')],
    Oscillation:[footprint(grid,s,'Oscillation')],
    Emergence:Array.from({length:sweep},(_,i)=>footprint(grid,s,'Emergence',(i+0.5)/sweep))
  };
  shapes.Return=shapes.Emergence.slice().reverse();
  let peakLiquid=0,peakExcess=0,peakRise=0;
  function capture(cycle,name) {
    const f=record(a,baseline,grid,{cycle,name},fields);
    frames.push(f);
    peakLiquid=Math.max(peakLiquid,f.liquid);
    peakExcess=Math.max(peakExcess,f.budget.excess);
    peakRise=Math.max(peakRise,f.maxRise);
  }
  capture(0,'Initial');
  for(let cycle=1;cycle<=s.cycles;cycle++) {
    for(const event of stages) {
      const {name,years,rockJ}=event;
      if(name==='Cooling') {
        const delay=years-1e6;
        for(const [duration,label] of [[1e6,'After 1 Myr'],[delay,'End of cycle']]) {
          advance(a,grid,s,duration,null,0,baseline);
          capture(cycle,label);
        }
      } else if(name==='Formation' && s.dwellYr>0) {
        const ramp=rockJ*s.formationYr/(s.formationYr+2*s.dwellYr);
        if(s.formationYr) advance(a,grid,s,s.formationYr,shapes.Formation[0],ramp,baseline);
        advance(a,grid,s,s.dwellYr,shapes.Formation[0],rockJ-ramp,baseline);
        capture(cycle,name);
      } else {
        const parts=shapes[name];
        for(const p of parts) advance(a,grid,s,years/parts.length,p,rockJ/parts.length,baseline);
        capture(cycle,name);
      }
    }
    progress?.(cycle,s.cycles);
  }
  const last=frames.at(-1), e=last.budget;
  if(Math.abs(last.years-intervalYr*s.cycles)>1e-5 ||
     Math.abs(e.input-scale.offeredJ*s.cycles)>Math.max(1,e.input*1e-10))
    throw Error('Lifecycle ledger failed');
  const report={s,scale,stages,frames,steps:a.steps,peakLiquid,peakRise,
    unresolved:e.input?peakExcess/e.input:0,
    modeledMWm2:(e.input-e.excess)*1000/(last.years*year*scale.area)};
  if(fields) report.grid={w:grid.w,h:grid.h,edges:grid.edges,dz:grid.dz};
  return report;
}
