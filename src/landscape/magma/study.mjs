import { mile, year, gravity } from '../thermal/physics.mjs';
import { types } from '../conduit/tracks.mjs';
import { settings, history } from './parameters.mjs';
import { basin, feeder, density, transfer, balance } from './feeder.mjs';
import { cycle } from './surface.mjs';

const energies=['light','blocked','outgoing','carried','recharge','conducted','plume','stored'];

export function simulate(type,input={},trace=false) {
  const s=settings(input),life=history(type,s),years=life.star.lifetime;
  const b=feeder(s,life.at(0)),a=basin(b);
  const {remaining,...geometry}=b;
  const ledger=Object.fromEntries(energies.map(k=>[k,0]));
  const frames=[],milestones=[];
  let guess=700,maxError=0,peak=0,firstLoss=null,peakColumn=0;
  let elapsed=0,liquidYears=0,boilYears=0;
  function sample(age,feed,availability,save) {
    const star=life.at(age);
    const day=cycle(s,b,star,life.star.heightMi,feed,availability,guess,save&&trace);
    guess=day.end;
    maxError=Math.max(maxError,day.error);
    peak=Math.max(peak,day.peak);
    peakColumn=Math.max(peakColumn,day.peakColumn);
    return {star,day};
  }
  function record(age,knot) {
    const available=b.stock?remaining(age*years*year)/b.stock:0;
    const feed=density*b.speed*available**3;
    const {star,day}=sample(age,feed,available,true);
    if(knot) milestones.push(frames.length);
    frames.push({star,day,state:{...a},available,feed});
  }
  record(0,true);
  for(let i=1;i<life.knots.length;i++) {
    const left=life.knots[i-1][0],right=life.knots[i][0];
    const count=Math.max(12,Math.ceil((right-left)*80));
    for(let j=1;j<=count;j++) {
      const end=j===count?right:left+(right-left)*j/count;
      const begin=frames.at(-1).star.age;
      for(let k=1;k<=s.timeRefine;k++) {
        const next=begin+(end-begin)*k/s.timeRefine;
        const dt=(next-elapsed)*years*year;
        const mid=(elapsed+next)/2;
        const available=b.stock?remaining(mid*years*year)/b.stock:0;
        const feed=remaining(elapsed*years*year)-remaining(next*years*year);
        const {day}=sample(mid,density*feed/dt,available,false);
        transfer(b,a,feed,day.vapor*dt/density,day.loop*dt/density,day.liquid,s.returnPct);
        for(const key of energies) ledger[key]+=day[key]*b.area*dt;
        // Once the nominal feed prism has been reworked, maintaining a
        // fixed basin is an extrapolation. Keep reporting the demand.
        if(firstLoss===null && a.slump>=b.depth) firstLoss=next*years;
        liquidYears+=day.meltTime*dt/year;
        boilYears+=day.boilTime*dt/year;
        elapsed=next;
      }
      record(end,j===count);
    }
  }
  const massError=balance(b,a);
  const energyError=Math.abs(ledger.light+ledger.recharge+ledger.carried-ledger.outgoing-
    ledger.conducted-ledger.plume-ledger.stored)/Math.max(1,ledger.light+ledger.carried+Math.abs(ledger.recharge));
  if(!(massError<1e-9 && energyError<1e-6 && Math.abs(elapsed-1)<1e-10))
    throw Error('Lifetime balance failed');
  const volume={};
  for(const k of ['slump','overflow','liquidExport','feed','vapor','circulated','fallout'])
    volume[k]=a[k]*b.area/1e9;
  const summary={peak,maxError,massError,energyError,firstLoss,liquidYears,boilYears,volume,peakColumn,
    // Area of a donor annulus if collapse filled the central footprint
    // by retreat through the limiting depth. No flank heating is assumed.
    retreatRadius:b.radius*Math.sqrt(1+a.slump/b.limit),
    sourceHeatJ:b.area*(b.depth-b.stock)*density*127000,
    pressureDeficit:b.head,meanFlux:ledger.light/(b.area*years*year),
    // Work against gravity associated with fresh melt is supplied by
    // reservoir head. This is separate from the surface heat account.
    hydraulicJ:b.head*a.feed*b.area,liftJ:density*gravity*b.depth*a.feed*b.area,
    diameterMi:2*b.radius/mile};
  return {type,years,geometry,summary,ledger,milestones,frames};
}

export function study(input={},trace=false,progress) {
  const s=settings(input);
  const results=types.map((type,i)=>{
    const result=simulate(type,s,trace);
    progress?.(i+1,types.length);
    return result;
  });
  return {s,results};
}
