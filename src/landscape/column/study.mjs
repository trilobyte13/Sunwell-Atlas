import { columnModel,iceEnergy } from '../climate/balance.mjs';
import { mile } from '../thermal/physics.mjs';
import { airColumn } from './air.mjs';
import { night,response,screen } from './light.mjs';

export function temperature(f,basinHeat) {
  const {g,distance}=f;
  const c=columnModel(f.p.c,g,{...f,basinHeat});
  for(let i=0;i<f.p.c.cycles;i++)c.cycle();
  const hi=g.r.findIndex(x=>x>=distance*mile),lo=hi-1;
  const w=(distance*mile-g.r[lo])/(g.r[hi]-g.r[lo]);
  let minF=Infinity,maxF=-Infinity,iceM=0;
  function sample() {
    const T=(c.temp[lo]*(1-w)+c.temp[hi]*w)*1.8-459.67;
    minF=Math.min(minF,T);maxF=Math.max(maxF,T);
    iceM=Math.max(iceM,((1-w)*Math.max(0,-c.water[lo])+w*Math.max(0,-c.water[hi]))/iceEnergy);
  }
  sample();
  const budget=c.cycle(sample);
  return {minF,maxF,iceM,climateResidual:budget.residual};
}

export function evolve(f,options={}) {
  const {dt,bins,year,radiation,rock,exhaust,winter}=f;
  const col=airColumn(f.p.s.radiusKm,options);
  const advance=k=>col.step(dt,radiation[k],exhaust[k],rock[k]);
  for(let k=0;k<bins;k++)advance(k);
  const initial=col.state(),basinHeat=new Float64Array(bins),clouds=[];
  const budget={input:0,exported:0,returned:0,radiated:0,water:0,dust:0,fall:0,settle:0};
  let waterDays=0,winterWater=0,total=0,out=0,mid,waterMax=0,rockMax=0,wetError=0;
  let neutral=0;
  for(let k=0;k<bins;k++) {
    const x=advance(k);
    basinHeat[k]=x.exported;
    for(const name of ['input','exported','returned','radiated'])budget[name]+=x[name]*dt;
    budget.water+=x.vapor*dt;budget.dust+=x.dust*dt;
    budget.fall+=x.removedWater;budget.settle+=x.removedRock;
    const a=x.profile;
    wetError=Math.max(wetError,Math.abs(a.waterIn-a.vaporOut-a.liquid));
    const start=k*dt-year/2;
    const seconds=Math.max(0,Math.min(start+dt,winter.end)-Math.max(start,winter.begin));
    total+=seconds*radiation[k];out+=seconds*x.exported;
    if(a.neutral!==null)neutral+=seconds;
    if(a.liquid>0) {waterDays+=dt;winterWater+=seconds;}
    waterMax=Math.max(waterMax,x.water);rockMax=Math.max(rockMax,x.rock);
    const c=screen(x.water,x.rock);
    c.redirect=c.wet*response(f.response,x.waterHeight)+c.dry*response(f.response,x.rockHeight);
    clouds.push(c);
    if(start<=0&&start+dt>0)mid={...x,cloud:c};
  }
  const after=col.state(),b=budget;
  b.storage=after.heat-initial.heat;
  b.residual=Math.abs(b.input-b.exported-b.returned-b.radiated-b.storage)/Math.max(1,b.input);
  b.waterResidual=Math.abs(b.water-b.fall-after.water+initial.water)/Math.max(1,b.water);
  b.rockResidual=Math.abs(b.dust-b.settle-after.rock+initial.rock)/Math.max(1,b.dust);
  b.parcelError=wetError;
  if(!(Math.max(b.residual,b.waterResidual,b.rockResidual,wetError)<1e-8))throw Error('Column balance failed');
  return {clouds,basinHeat,summary:{options,budget,mid,waterDays:waterDays/86400,winterWater:winterWater/86400,waterMax,rockMax,
    neutralDays:neutral/86400,winterRatio:out/total,light:night(f,clouds)}};
}

export function experiment(f,options={}) {
  const {summary,basinHeat}=evolve(f,options);
  return {...summary,climate:temperature(f,basinHeat)};
}
