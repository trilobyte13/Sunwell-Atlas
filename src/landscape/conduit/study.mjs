import { mile, year } from '../thermal/physics.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { types, settings, track } from './tracks.mjs';
import { shine } from './rays.mjs';
import { open, stepWall, inspect } from './wall.mjs';

const total=a=>a.reduce((x,y)=>x+y,0);

// Airless surface screening outside the rim. The fraction below the rim
// does not illuminate the plane directly. Heights follow the same
// quadrature as the wall calculation. Absorbed powers add before T⁴.
export function hotRadius(source,height,duty,points) {
  const z=new Float64Array(points);
  const low=duty?0:source.radius;
  for(let i=0;i<points;i++) z[i]=low+(Math.max(height,source.radius)-low)*
    Math.sin(Math.PI/2*(i+0.5)/points);
  function hot(r) {
    let flux=0;
    for(const h of z) {
      const d=r*r+h*h;
      flux+=h/(d*Math.sqrt(d));
    }
    return flux*source.power*(1-duty)*0.65/(4*Math.PI*points)>sigma*373.15**4;
  }
  let lo=0,hi=100000;
  if(!hot(0)) return 0;
  while(hot(hi)) hi*=2;
  for(let j=0;j<26;j++) {
    const mid=(lo+hi)/2;
    if(hot(mid)) lo=mid; else hi=mid;
  }
  return lo;
}

export function simulate(type,input={},fields=false) {
  const s=settings(input), life=track(type,s);
  const first=life.at(0), vent=open(s,first), {radii,rows,dz}=vent;
  const hits=new Float64Array(rows.length);
  const height=life.star.heightMi*mile, limit=s.spacingMi*mile/2;
  const points=32*s.refine,turn=s.turnKm*1000;
  const frames=[], milestones=[];
  const budget={emitted:0,sky:0,ground:0,base:0,incident:0,below:0,upFromWell:0};
  let blocked=0,firstBlock=null,peakPower=0,peakDiameter=0,steps=0;
  function lighting(star) {
    return shine(radii,dz,turn,star.radius,height,s.belowPct/100,points,hits);
  }
  function snapshot(age,knot) {
    const star=life.at(age),f=lighting(star);
    peakPower=Math.max(peakPower,star.power);
    peakDiameter=Math.max(peakDiameter,star.diameterMi);
    const state={...star,sky:f.sky,ground:f.ground,base:f.base,incident:total(hits),
      gap:f.gap,enters:f.enters,mouth:radii[0],widest:Math.max(...radii),
      lostM3:vent.removedM3,filledM3:vent.closedM3,overflowJ:vent.excessJ,
      hotRadius:hotRadius(star,height,f.enters?s.belowPct/100:0,points)};
    if(fields) {
      state.radii=Float32Array.from(radii);
      state.heat=Float32Array.from(rows,(row,i)=>vent.bank[i]/(row.capacity*radii[i]));
      state.deposition=Float32Array.from(hits,v=>v*star.power*s.workPct/100/dz);
    }
    if(knot) milestones.push(frames.length);
    frames.push(state);
  }
  function interval(a,b) {
    let age=a;
    const seconds=year*life.star.lifetime;
    while(age<b-1e-14) {
      let step=Math.min(b-age,(b-a)/s.timeRefine,250/(s.timeRefine*life.star.lifetime));
      // Bound each hot wall's fractional radial change. A short initial
      // step also resolves the first flash in a narrow, cold shaft.
      const start=life.at(age);
      lighting(start);
      for(let i=0;i<hits.length;i++) {
        const work=start.power*s.workPct/100*hits[i];
        if(!work) continue;
        const stock=Math.PI*dz*rows[i].cost*Math.max(radii[i],1000)**2;
        if(radii[i]<limit) step=Math.min(step,0.12*stock/(work*seconds*s.timeRefine));
      }
      if(!(step>0) || ++steps>200000) throw Error('Wall integration could not advance');
      const src=life.at(age+step/2),f=lighting(src);
      const dt=step*seconds,J=src.power*dt;
      budget.emitted+=J;
      budget.sky+=J*f.sky;
      budget.ground+=J*f.ground;
      budget.base+=J*f.base;
      budget.incident+=J*total(hits);
      if(f.enters) {
        const duty=s.belowPct/100;
        budget.below+=J*duty;
        budget.upFromWell+=J*Math.max(0,f.sky-(1-duty)/2);
      } else if(s.belowPct>0) {
        if(firstBlock===null) firstBlock=age;
        blocked+=step;
      }
      stepWall(vent,s,src.power,hits,dt,limit);
      age+=step;
    }
  }
  snapshot(0,true);
  for(let i=1;i<life.knots.length;i++) {
    const a=life.knots[i-1][0],b=life.knots[i][0];
    const stepsInPhase=Math.max(16,Math.ceil((b-a)*160));
    for(let j=1;j<=stepsInPhase;j++) {
      const end=j===stepsInPhase ? b : a+(b-a)*j/stepsInPhase;
      interval(frames.at(-1).age,end);
      snapshot(end,j===stepsInPhase);
    }
  }
  const remnant=track(type,{...s,fixed:false}).at(1);
  const final=inspect(vent,remnant.radius);
  const rayError=Math.abs(budget.emitted-budget.sky-budget.ground-budget.base-budget.incident)/budget.emitted;
  if(!(rayError<1e-10)) throw Error('Light budget failed');
  const summary={...final,rayError,peakPower,peakDiameter,steps,blocked,firstBlock,
    initial:vent.initial,initialM3:vent.initialM3,openingJ:vent.openingJ,headJ:vent.headJ,
    minRiseYr:vent.minRiseYr,remnantRadius:remnant.radius,returnJ:remnant.power*s.transitYr*year/2,
    removedM3:vent.removedM3,closedM3:vent.closedM3,removedKg:vent.removedKg,closedKg:vent.closedKg,
    ventedM3:(vent.initialM3+vent.removedM3)*s.ventPct/100,usedJ:vent.usedJ,
    liftJ:vent.liftJ,meltJ:vent.meltJ,excessJ:vent.excessJ,conductedJ:vent.conductedJ,
    closureJ:vent.closureJ,secondaryJ:budget.incident-vent.usedJ};
  return {type,lifetime:life.star.lifetime,dz,material:rows.map(r=>({risk:r.risk,z:r.z})),
    frames,milestones,budget,summary};
}

export function study(input={},fields=false,progress) {
  const s=settings(input);
  const results=types.map((type,i)=>{
    const r=simulate(type,s,fields);
    progress?.(i+1,types.length);
    return r;
  });
  return {s,results};
}
