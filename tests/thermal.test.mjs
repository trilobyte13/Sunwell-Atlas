import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { material, enthalpy, temperature, fraction, viscosity, enhancement,
  oceanK, cp, year, maxK, latent } from '../src/landscape/thermal/physics.mjs';
import { examples, settings, events, power, energyScale, intervalYr } from '../src/landscape/thermal/forcing.mjs';
import { mesh, footprint } from '../src/landscape/thermal/grid.mjs';
import { state, advance, balance, refresh } from '../src/landscape/thermal/transport.mjs';
import { runThermal } from '../src/landscape/thermal/model.mjs';
import { presets } from '../src/landscape/rift/forcing.mjs';

const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const sum=a=>a.reduce((x,y)=>x+y,0);
const reference=settings({diameterMi:1,uniform:true});
const archived=JSON.parse(readFileSync(new URL('../docs/thermal-audit.json',import.meta.url))).results;

test('diameter and temperature scale power correctly and rift stellar anchors agree',()=>{
  near(power(reference)/1e12,522.121231841);
  near(power({...reference,diameterMi:2})/power(reference),4);
  near(power({...reference,kelvin:2900})/power(reference),1/16);
  for(const type of Object.keys(examples)) near(power(examples[type]),presets[type].luminosityW);
  near(energyScale(reference).benchmarkYears,1848.28639607);
  assert.equal(energyScale(reference).meanMWm2,4*energyScale({...reference,spacingMi:1800}).meanMWm2);
});

test('phase budgets close including shaft leakage and radiation outside the survey',()=>{
  for(const belowPct of [0,10,100]) for(const wallPct of [0,0.1,100]) {
    const s=settings({belowPct,wallPct});
    const plan=events(s);
    near(sum(plan.map(v=>v.years)),intervalYr);
    for(const p of plan) {
      near(p.emitted,p.rockJ+p.escapedJ+p.surfaceJ);
      assert(p.escapedJ>=0 && p.rockJ>=0 && p.surfaceJ>=0);
    }
    near(plan[0].rockJ/(year*power(s)),2);
    near(plan[2].rockJ/(year*power(s)),s.lifetime*belowPct*wallPct/10000);
    near(plan[3].rockJ/(year*power(s)),0.01);
  }
});

test('heating and crystallization invert the same enthalpy law at pressure-dependent thresholds',()=>{
  for(const z of [2000,50000,150000]) {
    const m=material(z);
    for(const t of [oceanK,m.solidus,m.solidus+m.span/3,m.solidus+m.span,maxK]) {
      near(temperature(m,enthalpy(m,t)),t);
    }
    near(fraction(m,enthalpy(m,m.solidus+m.span/3)),1/3);
    near(enthalpy(m,m.solidus+m.span)-enthalpy(m,m.solidus),m.span*cp+latent);
  }
  assert(material(150000).solidus>material(50000).solidus);
  assert(viscosity(1400,0)>viscosity(1623,0));
  assert(viscosity(1623,0)>viscosity(1623,0.1));
  assert.equal(enhancement(-0.01,1e17),0);
  assert(enhancement(0.01,1e19)>0);
});

test('annuli tile the territory and every deposition kernel integrates to one',()=>{
  for(const spacingMi of [300,900,2000]) for(const refine of [1,2]) {
    const s=settings({spacingMi,refine}),g=mesh(s);
    near(sum(g.areas),energyScale(s).area);
    assert(g.areas.every(v=>v>0));
    for(const name of ['Formation','Emergence','Oscillation','Return']) {
      const q=footprint(g,s,name);
      assert(q.every(v=>v>=0));
      near(sum(q),1);
    }
    assert.deepEqual(footprint(g,s,'Emergence',0.25),footprint(g,s,'Return',0.75));
  }
});

test('transport respects uniform equilibrium and accounts for the surface sink',()=>{
  const s=settings({background:0}),g=mesh(s),a=state(g);
  for(let i=0;i<g.n;i++) a.delta[i]=cp*oceanK-g.rows[Math.floor(i/g.w)].initial;
  refresh(a,g);
  for(const v of a.t) near(v,oceanK);
  const prior=a.delta.slice();
  advance(a,g,s,10000);
  for(let i=0;i<g.n;i++) near(a.delta[i],prior[i]);
  const heated=state(g);
  advance(heated,g,s,10000);
  const b=balance(heated,g);
  near(b.stored,-b.ocean);
  assert(b.ocean>0);
});

test('a homogeneous slab follows analytic vertical diffusion with a fixed top and insulated base',()=>{
  const s=settings({background:0,convection:false}),g=mesh(s);
  const m=material(100000),length=g.h*g.dz;
  // Homogeneous density removes the crustal contact in this fixture.
  const wave=Math.PI/(2*length),years=2e6;
  const decay=Math.exp(-1e-6*year*years*wave**2);
  const a=state(g);
  for(let i=0;i<g.n;i++) {
    const row=g.rows[Math.floor(i/g.w)];
    g.mass[i]=m.density*g.dz*g.areas[i%g.w];
    a.delta[i]=cp*(oceanK+500*Math.sin(wave*row.z))-row.initial;
  }
  advance(a,g,s,years);
  refresh(a,g);
  for(const [j,row] of g.rows.entries())
    near(a.t[j*g.w],oceanK+500*decay*Math.sin(wave*row.z),1e-5);
});

test('radial cooling agrees with a spreading Gaussian away from the boundaries',()=>{
  const s=settings({background:0,convection:false}),g=mesh(s),a=state(g);
  const width=40000,years=200000;
  const broad=width**2+4e-6*year*years;
  for(let i=0;i<g.n;i++) {
    const row=g.rows[Math.floor(i/g.w)];
    a.delta[i]=cp*(oceanK+500*Math.exp(-((g.mid[i%g.w]/width)**2)))-row.initial;
  }
  advance(a,g,s,years);
  refresh(a,g);
  for(let i=0;i<20;i++)
    near(a.t[g.w*g.h/2+i],oceanK+500*width**2/broad*Math.exp(-g.mid[i]*g.mid[i]/broad),0.001);
});

test('overflow is flagged and remains in the energy ledger, including short flashes',()=>{
  const g=mesh(reference),a=state(g);
  const parts=footprint(g,reference,'Formation');
  advance(a,g,reference,0.00001,parts,1e15);
  assert(balance(a,g).error<1e-9);
  advance(a,g,reference,1,parts,1e28);
  const b=balance(a,g);
  assert(b.excess>0.9e28 && b.error<1e-9);
  refresh(a,g);
  assert(Math.max(...a.t)<=maxK+1e-9);
});

test('without any rock source the matched column remains identical at all radii',()=>{
  const r=runThermal({formationYr:0,transitYr:0,wallPct:0},{fields:true});
  for(const f of r.frames) {
    near(f.deepK,f.baseK);
    assert(f.map.dT.every(d=>Math.abs(d)<1e-7));
  }
  assert.equal(r.unresolved,0);
  assert(r.stages[2].surfaceJ>0);
});

test('live reference matches the archive and molten rock freezes during the quiet interval',()=>{
  const r=runThermal(reference);
  assert(r.peakLiquid>0);
  for(const [i,f] of r.frames.entries()) {
    const v=archived.reference.frames[i];
    near(f.liquid,v.liquid);near(f.deepK,v.deepK);near(f.budget.ocean,v.budget.ocean);
  }
  assert.equal(r.frames.at(-1).liquid,0);
  assert(r.frames.at(-1).deepK>r.frames.at(-1).baseK);
});

test('audit covers independent cold, no mixing, pulse timing and grid controls',()=>{
  const a=archived;
  assert(a.cold.frames[4].mantle===0 && a.reference.frames[4].mantle>0);
  assert(a.conduction.frames.at(-1).budget.convected===0);
  assert(a.reference.frames.at(-1).budget.convected>0);
  assert(a.G.unresolved>0.5 && a.rapidG.unresolved===0);
  for(const r of Object.values(a)) {
    for(const f of r.frames) assert(f.budget.error<1e-9);
    assert.equal(r.frames.length,1+6*r.s.cycles);
    near(r.frames.at(-1).years,intervalYr*r.s.cycles);
  }
  for(const r of [a.halfStep,a.both,a.refined]) {
    near(r.frames.at(-1).deepK,a.reference.frames.at(-1).deepK,0.0001);
    near(r.peakLiquid,a.reference.peakLiquid,0.1);
  }
});

test('reject malformed settings and unsupported resolution before allocating a grid',()=>{
  for(const input of [{cycles:100},{refine:4},{transitYr:-1},{kelvin:NaN},{wallPct:101},
    {spacingMi:Infinity},{hot:'false'},{typo:1}]) assert.throws(()=>runThermal(input),RangeError);
});
