import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { settings, setup, motion, cap, surface, seal } from '../src/landscape/descent/motion.mjs';
import { efficacy, transmission, phase, scatter, point, direct } from '../src/landscape/descent/light.mjs';
import { study, delayed } from '../src/landscape/descent/study.mjs';
import { presets } from '../src/landscape/descent/cases.mjs';

const {runs}=JSON.parse(readFileSync(new URL('../docs/descent-audit.json',import.meta.url)));
const near=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
const sum=list=>list.reduce((a,b)=>a+b,0);

test('invalid experiments and giant impacts are explicit',()=>{
  for(const bad of [{type:'A'},{stage:99},{stage:7,type:'M'},{radiusKm:0},{closure:1.1},
    {threshold:0},{thermal:'bad'},{distanceMi:50,radiusKm:60},{refine:3},{gapKm:60},
    {periodHr:NaN},{typo:1}])assert.throws(()=>settings(bad),RangeError);
  assert.match(setup(settings({stage:3})).reason,/mouth/);
  assert.match(setup(settings({bedKm:39})).reason,/bed/);
});

test('motion is continuous and monotone with prescribed time below the rim',()=>{
  for(const belowPct of [1,10,40,75]) {
    const a=motion(settings({belowPct}),1900000);
    near(a.at(0).z,-32000);
    near(a.at(0).v,0);
    near(a.at(a.period/2).v,0);
    near(a.at(a.period/2).z,1900000);
    near(a.at(a.lower).z,0);
    near(a.at(a.lower-.00001).v,a.at(a.lower+.00001).v,1e-6);
    near(2*a.crossing(0)/a.period,belowPct/100);
    for(let i=1;i<40;i++) {
      const t=i*a.period/80;
      assert(a.at(t).v>0);
      near(a.at(t).z,a.at(-t).z);
      near(a.crossing(a.at(t).z),t);
    }
  }
});

test('overflow and cap volumes conserve magma on descent and ascent',()=>{
  near(cap(2,-1),0);
  near(cap(2,2),16*Math.PI/3);
  near(cap(2,10),32*Math.PI/3);
  for(const input of [{},{refillM:25},{gapKm:35},{turnKm:5},{radiusKm:8.1},{gapKm:0}]) {
    const s=settings(input),b=setup(s);
    near((b.next+b.refill-b.initial)*b.area/1e9,b.first/1e9);
    near(b.spill/b.area,b.post-b.next);
    for(let i=-100;i<=100;i++) {
      const f=surface(b,b.track.lower*i/80);
      assert(f.wet>=0 && f.wet<=1 && f.gap>=0 && f.spill>=0);
      near((f.gap*b.area+f.volume)/1e9,(b.next*b.area+f.spill)/1e9,1e-7);
    }
  }
  const r=setup(settings());
  near(r.first/1e9,1691.8,.001);
  near(r.spill,0);
  near(setup(settings({refillM:25})).spill,25*r.area);
});

test('the rim can occult a disk without any liquid sealing over it',()=>{
  const dry=settings({gapKm:47}),b=setup(dry);
  assert(b.hidden>0);
  near(seal(b,dry),0);
  const shallow=setup(settings({turnKm:5}));
  assert.equal(shallow.hidden,0);
  const normal=setup(settings());
  assert(normal.hidden>=normal.covered && normal.covered>seal(normal,settings()));
  assert(seal(normal,settings())>0);
  near(seal(normal,settings({closure:0})),0);
});

test('blackbody photometry and projected disk approach known limits',()=>{
  const {star}=setup(settings());
  const eff=efficacy(5800);
  near(eff,92.27,.001);
  assert(efficacy(1600)<eff/100 && efficacy(3300)<eff/2);
  near(direct(star,-star.radius,1e6,0,eff),0);
  assert(direct(star,0,1e6,0,eff)>0);
  near(direct(star,1e6,1e6,0,eff),point(1e6,1e6,0)*star.power*eff);
});

test('optical depth is reciprocal, Rayleigh phase normalizes, vacuum cannot scatter',()=>{
  near(transmission(8000,0,0,.1),Math.exp(-.1));
  near(transmission(50000,0,50000,.1),Math.exp(-.1*(1-Math.exp(-6.25))));
  near(transmission(1e6,2000,17000,.1),transmission(1e6,17000,2000,.1));
  near(2*Math.PI/3*(phase(-1)+4*phase(0)+phase(1)),1);
  near(scatter(8e5,0,0).isotropic,0);
  const sky=scatter(8e5,0,.1);
  near(sky.beam(0)/sky.isotropic,1);
  near(sky.beam(1),0);
  assert(sky.lake>0 && sky.beam(.75)<sky.beam(.25));
});

test('periodic plume energy is conserved including variable steps and the zero-time sample',()=>{
  const frames=[{dt:1,x:0},{dt:4,x:10},{dt:0,x:0},{dt:2,x:0}];
  for(const lag of [0,1,10,3600]){
    const out=delayed(frames,f=>f.x,lag,7);
    assert(out.every(n=>n>=0 && Number.isFinite(n)));
    near(sum(out.map((v,i)=>v*frames[i].dt)),40);
  }
});

test('long descent accounts for every second, photon budget and the entire deep interval',()=>{
  const {main:b}=study(presets.long);
  near(sum(b.frames.map(f=>f.dt)),b.period);
  near(sum(b.frames.filter(f=>f.hidden).map(f=>f.dt)),2*b.hidden);
  near(sum(b.frames.filter(f=>f.flood.sealed).map(f=>f.dt)),2*b.sealed);
  near(b.frames.find(f=>!f.t).z,-32000);
  near(b.flood.center.beam,0);
  assert(b.frames.every(f=>!f.flood.sealed || (f.hidden && f.wet===1)));
  assert(b.flood.dark>b.period/3 && b.open.dark===0);
  near(b.flood.center.lux,runs.long.classes[2].flood.center.lux,1e-6);
  assert(b.flood.bufferM>50 && b.flood.bufferM<60);
  near(b.mechanical.work,b.mechanical.returned,1e-5);
  for(const key of ['flood','open']) {
    const v=b[key];
    near(v.captured+v.escaping,b.star.power*2*b.hidden);
    near(v.lakeW*b.period+v.plumeJ+v.excessJ,v.captured);
  }
});

test('archived scenarios distinguish occultation, light and sensitivity to numerical resolution',()=>{
  for(const {classes} of Object.values(runs))for(const b of classes) {
    assert(!b.reason);
    assert(b.open.residual<1e-9 && b.flood.residual<1e-9);
    assert(b.sealed<=b.covered && b.covered<=b.hidden);
    assert(b.flood.longest<=b.flood.dark && b.flood.dark<=2*b.hidden+1e-6);
  }
  for(const [name,precise] of [['reference','precise'],['long','longPrecise']]) {
    for(let i=0;i<4;i++) {
      const base=runs[name].classes[i],fine=runs[precise].classes[i];
      near(base.sealed,fine.sealed,.001);
      for(const key of ['flood','open'])
        near(base[key].center.lux/fine[key].center.lux,1,.01);
    }
  }
  for(const key of ['reference','noSeal','patchy','bright','nearLong'])
    near(runs[key].classes[2].flood.dark,0);
  near(runs.noSeal.classes[2].flood.center.lux,runs.noSeal.classes[2].open.center.lux);
  assert(runs.long.classes[2].flood.dark>runs.partlyLit.classes[2].flood.dark);
});
