import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, settings, types, track } from '../src/landscape/conduit/tracks.mjs';
import { ray, clearance, shine } from '../src/landscape/conduit/rays.mjs';
import { depth, open, stepWall, heatFront, inspect } from '../src/landscape/conduit/wall.mjs';
import { simulate } from '../src/landscape/conduit/study.mjs';
import { mile, year } from '../src/landscape/thermal/physics.mjs';
import { settings as thermal, events, power } from '../src/landscape/thermal/forcing.mjs';
import { mesh, footprint } from '../src/landscape/thermal/grid.mjs';

const audit=JSON.parse(readFileSync(new URL('../docs/conduit-audit.json',import.meta.url)));
const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const total=a=>a.reduce((x,y)=>x+y,0);

test('G at maturity agrees with the corrected 10 mile thermal reference',()=>{
  const g=track('G',defaults).at(0.41);
  near(g.kelvin,5800);
  near(g.diameterMi,10);
  near(g.power/1e12,52212.1231841);
  near(g.power,power(thermal()));
  near(g.power/power(thermal({diameterMi:1})),100);
  const s=thermal({buriedPct:1,dwellYr:1000});
  const phases=events(s);
  near(total(phases.map(e=>e.years)),5e6);
  near(phases[0].rockJ/(g.power*year),10.02);
  near(phases[1].rockJ/(g.power*year),0.01);
  near(phases[2].rockJ,events(thermal())[2].rockJ);
  near(audit.thermal.dimLong.formation.input,phases[0].rockJ);
  assert(audit.thermal.brightLong.unresolved>audit.thermal.dimLong.unresolved);
});

test('motion distributes equal total heat without the artificial cutoff at 32 km',()=>{
  const s=thermal(),grid=mesh(s);
  const a=footprint(grid,s,'Oscillation'),b=footprint(grid,{...s,uniform:true},'Oscillation');
  near(total(a),1);
  near(total(b),1);
  near(b[0],b[7*grid.w]);
  assert(a[0]<a[6*grid.w]);
  assert(a[8*grid.w]>0 && b[8*grid.w]===0);
  near(audit.thermal.uniform.energy.input,audit.thermal.moving.energy.input);
});

test('aging tracks retain all extrema and expansion leaves a low-mass M unchanged',()=>{
  for(const type of types) {
    const r=track(type,defaults);
    for(const [age,d,t,label] of r.knots) {
      const f=r.at(age);
      near(f.diameterMi,d);
      near(f.kelvin,t);
      assert.equal(f.phase,label);
    }
    const full=track(type,settings({expansion:256}));
    const factor=full.at(.978).diameterMi/r.at(.978).diameterMi;
    near(factor,type==='M'?1:256/20);
    const fixed=track(type,settings({fixed:true}));
    near(fixed.at(0).power,fixed.at(1).power);
    assert.equal(fixed.at(1).phase,'End of control');
  }
  near(track('M',defaults).at(.955).diameterMi,3.36);
  assert.throws(()=>track('Q',defaults),RangeError);
  assert.throws(()=>track('G',defaults).at(2),RangeError);
  for(const bad of [{workPct:101},{supportPct:-1},{refine:3},{fixed:1},{extra:3}])
    assert.throws(()=>settings(bad),RangeError);
});

test('isotropic rays reproduce aperture solid angle and respect shadowing by a neck',()=>{
  const shaft=new Float64Array(4).fill(3),hits=new Float64Array(4);
  const a=ray(shaft,2,4,1,hits);
  near(a.sky,(1-4/5)/2);
  near(a.base,a.sky);
  near(a.ground,0);
  near(total(hits),.8);
  const neck=[1,1,100,100];
  hits.fill(0);
  const b=ray(neck,2,-1,1,hits);
  near(b.sky,.5);
  near(b.ground,.5/Math.sqrt(2));
  near(hits[2]+hits[3],0);
  near(b.sky+b.base+b.ground+total(hits),1);
});

test('the full sphere must clear the neck and the base before any dip',()=>{
  const shaft=[4,4,4,1], hits=new Float64Array(4);
  near(clearance(shaft,2,3,3),1);
  assert(clearance(shaft,2,4,3)<0);
  assert(clearance([30,30,30,30],2,4,5)<0);
  for(const [turn,duty,enters] of [[3,.1,true],[3,0,false],[4,.1,false],[3,1,true]]) {
    const a=shine(shaft,2,turn,3,12,duty,32,hits);
    assert.equal(a.enters,enters);
    near(a.sky+a.base+a.ground+total(hits),1);
    if(!enters) near(a.sky,.5);
  }
});

test('wall heating, conductive loss, excavation, lifting and finite boundaries balance',()=>{
  const s=settings({supportPct:100,workPct:100});
  const state=open(s,track('G',s).at(0));
  const {rows,radii,initial,dz}=state;
  near(state.initialM3,Math.PI*initial**2*depth);
  const row=rows[0],stock=row.capacity*initial;
  const cooled=heatFront(row,initial,stock,0,row.tau,dz,2*initial);
  near(cooled.bank,stock/Math.E);
  near(cooled.conducted,stock-cooled.bank);
  const hits=new Float64Array(rows.length);
  hits[0]=1;
  stepWall(state,s,1e18,hits,year,initial+100);
  near(radii[0],initial+100);
  assert(state.excessJ>0 && state.liftJ>0 && state.meltJ>0);
  near(state.closedM3,0);
  const end=inspect(state,initial/2);
  assert.equal(end.firstPlug,null);
  near(end.risk,0);
  near(end.volume,state.initialM3+state.removedM3);
});

test('aging G opens, misses both giant descents, fits between them and encounters a deep plug',()=>{
  const r=simulate('G',{},true),q=r.summary;
  const expected=audit.runs.aging.results[2];
  near(q.removedM3,expected.summary.removedM3,1e-7);
  near(q.volume,q.initialM3+q.removedM3-q.closedM3);
  near(2*r.frames.at(-1).mouth/mile,125.89,1e-4);
  assert(q.firstBlock>.91 && q.firstBlock<.93 && q.risk>0);
  assert(q.headJ>q.openingJ && q.firstPlug>100000 && q.returnJ>q.plugJ);
  assert.deepEqual(r.milestones.map(i=>r.frames[i].enters),[true,true,true,false,true,false,true,true]);
  for(const f of r.frames) {
    near(total(f.deposition)*r.dz,f.incident*f.power*defaults.workPct/100,1e-6);
    assert(f.heat.every(t=>t>=0 && t<=1));
  }
});

test('audit controls bound numerical sensitivity and flag uncertain return paths',()=>{
  const a=audit.runs;
  for(const [i,r] of a.aging.results.entries()) {
    for(const trial of [a.time,a.space]) {
      const fine=trial.results[i];
      near(fine.stages.at(-1).mouth,r.stages.at(-1).mouth,.016);
      near(fine.summary.removedM3,r.summary.removedM3,.021);
    }
    assert(a.faint.results[i].summary.headJ<r.summary.openingJ);
    assert.equal(a.above.results[i].budget.below,0);
    assert.equal(a.noWork.results[i].summary.removedM3,0);
    assert.equal(a.open.results[i].summary.closedM3,0);
    assert.equal(a.fixed.results[i].summary.blocked,0);
    assert(r.summary.rayError<1e-10 && r.summary.energyError<1e-7);
  }
  assert.equal(a.aging.results[3].summary.firstPlug,null);
  assert(a.space.results[3].summary.firstPlug>0);
});
