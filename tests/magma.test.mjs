import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, settings, history } from '../src/landscape/magma/parameters.mjs';
import { load, feeder, basin, transfer, balance, surfacePressure, density } from '../src/landscape/magma/feeder.mjs';
import { saturation, boiling, transmission, coupling, advect, exposure, cycle } from '../src/landscape/magma/surface.mjs';
import { simulate } from '../src/landscape/magma/study.mjs';
import { gravity, year } from '../src/landscape/thermal/physics.mjs';

const near=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const {runs}=JSON.parse(readFileSync(new URL('../docs/magma-audit.json',import.meta.url)));
function example(input={},type='G') {
  const s=settings(input),life=history(type,s);
  const b=feeder(s,life.at(0));
  const sample=(age=.41,trace=false)=>cycle(s,b,life.at(age),life.star.heightMi,0,0,700,trace);
  return {s,b,life,sample};
}

test('invalid or incompatible parameters are rejected before integration',()=>{
  for(const bad of [{solarK:0},{periodHr:7},{refine:4},{motion:'bad'},{clearanceKm:-1},
    {depthKm:8,initialKm:9},{returnPct:101},{heat:1},{opacity:NaN},{skinM:0},{wind:Infinity}])
    assert.throws(()=>settings(bad),RangeError);
});

test('lithostatic pressure, hydrostatic support and a finite Darcy source use SI units',()=>{
  const {b}=example();
  near(load(0),0);
  near(b.lithostatic,1000620000);
  near(b.liquid,847584000);
  near(b.head,153036000);
  near(b.liquid,b.depth*density*gravity);
  near(2*load(b.limit),150e6);
  near(b.remaining(0),4800);
  near(b.remaining(1.5*b.stock/b.speed),b.stock/2);
  assert(b.remaining(100000*year)>0 && b.remaining(100000*year)<b.stock);
  const sealed=example({permeability:0}).b;
  near(sealed.remaining(1e20),sealed.stock);
  near(example({meltPct:0}).b.remaining(0),0);
});

test('slump is internal relocation, circulation never raises the lake and export requires filling first',()=>{
  const {b}=example({initialKm:32});
  const a=basin(b);
  near(a.gap,b.limit);
  near(a.slump,32000-b.limit);
  transfer(b,a,0,0,1e6,1);
  near(a.gap,b.limit);
  near(a.overflow,0);
  transfer(b,a,b.limit+10,4,0,.5,50);
  near(a.fallout,2);
  near(a.overflow,8);
  near(a.liquidExport,4);
  near(a.gap,0);
  transfer(b,a,0,b.limit+10,0,0);
  near(a.gap,b.limit);
  near(a.slump,32000-b.limit+10);
  near(balance(b,a),0);
});

test('vapor curve, radiative equilibrium and transport reproduce limiting cases',()=>{
  near(saturation(3000),18091.89,1e-6);
  near(saturation(boiling),surfacePressure);
  near(transmission(0,1),1);
  near(transmission(100,0.01),Math.exp(-1));
  near(coupling(1),.95);
  near(coupling(0),.95/1.95);
  near(advect(100,0,100,100),100/Math.E);
  near(advect(0,2,100,100),200*(1-1/Math.E));
  near(advect(200,2,100,100),200);
});

test('the aperture receives only its solid angle from an isotropic source',()=>{
  const {s,b,life}=example();
  const star=life.at(.41);
  const phases=exposure(s,b,star,life.star.heightMi);
  near(phases.reduce((m,p)=>m+p.dt,0),s.periodHr*3600);
  for(const {h,flux} of phases) {
    assert(h>=star.radius+1000*s.clearanceKm);
    near(flux*b.area,star.power*.5*(1-h/Math.hypot(b.radius,h)),1e-8);
  }
  near(phases[0].flux,phases.at(-1).flux);
  assert(example({motion:'slow'}).sample().light>example().sample().light);
});

test('a close pass pays for boiling, carries vapor away and closes a periodic heat budget',()=>{
  const d=example({clearanceKm:1}).sample(.41,true);
  near(d.peak,boiling);
  assert(d.boilTime>0 && d.meltTime>d.boilTime && d.meltTime<1);
  assert(d.peakColumn>0 && d.blocked>0 && d.blocked<d.light);
  near(d.removed,d.vapor,1e-8);
  near(d.swept+d.boil,d.vapor);
  near(d.light,d.outgoing+d.plume+d.conducted+d.stored,1e-7);
  assert(d.series.every(v=>v.column>=0 && v.trans>0 && v.trans<=1));
  assert.equal(d.series.length,72);
  near(d.series.at(-1).phase,1);
  assert(d.plume>example().sample().plume);
});

test('cold thick skins and strongly coupled vapor converge to a periodic solution',()=>{
  const cold=example({skinM:1,periodHr:8,clearanceKm:200},'K').sample(1);
  const thick=example({periodHr:8,clearanceKm:1,skinM:1,airSpeed:1,opacity:1},'F').sample(.979);
  assert(cold.error<1e-6 && thick.error<1e-6);
  assert(cold.peak<thick.minimum);
  assert(thick.iterations<256);
});

test('aging G can overflow early and need wall material later without creating rock',()=>{
  const r=simulate('G',defaults),b=r.geometry,q=r.summary;
  const m=q.volume,last=r.frames.at(-1).state;
  near(m.feed,b.area*(b.stock-example().b.remaining(r.years*year))/1e9);
  near(m.vapor,runs.baseline.results[2].summary.volume.vapor,1e-6);
  near(last.feed+last.slump+last.fallout+last.gap,
    b.initial+last.overflow+last.vapor);
  assert(m.circulated>m.feed && m.liquidExport>0 && m.liquidExport<m.overflow && m.slump>0);
  assert(r.ledger.carried<=q.sourceHeatJ && q.energyError<1e-6 && q.massError<1e-9);
  near(q.hydraulicJ+q.liftJ,b.lithostatic*m.feed*1e9);
});

test('recorded controlled comparisons bound sensitivity to phase and age resolution',()=>{
  for(const run of Object.values(runs)) {
    for(const r of run.results) {
      const q=r.summary;
      assert(q.energyError<1e-6 && q.massError<1e-9 && q.maxError<1e-6);
      assert(r.ledger.carried<=q.sourceHeatJ);
      assert(q.volume.feed<=r.geometry.stock*r.geometry.area/1e9);
    }
  }
  for(const [i,r] of runs.baseline.results.entries()) {
    const v=r.summary.volume;
    near(runs.phase.results[i].summary.volume.vapor,v.vapor,.03);
    near(runs.ages.results[i].summary.volume.vapor,v.vapor,.002);
    assert(runs.close.results[i].summary.volume.vapor>v.vapor);
    assert.equal(runs.noFeed.results[i].summary.volume.feed,0);
    assert.equal(runs.noExchange.results[i].ledger.carried,0);
    assert.equal(runs.noOpacity.results[i].ledger.blocked,0);
    near(runs.fallback.results[i].summary.volume.fallout,v.vapor*.9);
  }
  assert.equal(runs.baseline.results[2].summary.firstLoss,null);
  assert(runs.close.results[2].summary.firstLoss>0);
  assert(runs.baseline.results[3].summary.firstLoss>0);
});
