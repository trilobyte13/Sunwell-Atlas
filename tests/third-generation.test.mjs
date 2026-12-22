import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { columns, rock } from '../src/origins/evolution/columns.mjs';
import { coastShape } from '../src/origins/evolution/shape.mjs';
import { shorten, source } from '../src/origins/evolution/shortening.mjs';
import { thirdGeneration } from '../src/origins/evolution/third.mjs';
import { exposure, thermalProfile } from '../src/origins/evolution/exposure.mjs';
import { province, provinceSites, correctFreeboard } from '../src/origins/evolution/province.mjs';

const sum=a=>a.reduce((v,w)=>v+w,0);
function near(a,b,eps=1e-10) {
  assert(Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),a+' vs '+b);
}

test('finite shortening transports inherited and stiffened mantle with no boundary loss',()=>{
  const s={width:64,height:40,miles:1200};
  const c=columns(64*40);
  c.root.fill(10);
  c.strengthened.fill(3);
  c.inherited=c.root.slice();
  const untouched=structuredClone(c);
  shorten(s,c,0);
  assert.deepEqual(c,untouched);
  shorten(s,c,0.4);
  near(sum(c.root),25600);
  near(sum(c.strengthened),7680);
  assert.deepEqual(c.root,c.inherited);
  assert(c.root[20*64+32]>14);
  assert(c.root.every((x,k)=>x>=c.strengthened[k] && x>=0));
  assert.throws(()=>shorten(s,c,0.51),RangeError);
});

test('changing feeder geometry or position preserves supplied mass on the grid',()=>{
  const s={seed:48,width:96,height:60,miles:1200,meltDepthM:20000};
  const a=source(s,0,2),b=source({...s,fabric:true},75,2,-40);
  near(sum(a),sum(b));
  assert.notDeepEqual(a,b);
  assert.deepEqual(b,source({...s,fabric:true},75,2,-40));
});

test('coast labels exclude diagonals and row wrap, resolve elongation and reject tiny estimates',()=>{
  const tiny=coastShape([-1,-1,1,1,-1,1],3,2);
  assert.equal(tiny.islands,2);
  assert.equal(tiny.largestMi2,8);
  assert.equal(tiny.axisRatio,null);
  const rectangle=coastShape(new Float64Array(200),20,1);
  near(rectangle.axisRatio,2);
  assert.equal(rectangle.largestFraction,1);
  assert.equal(coastShape([-2,-1],2,1).islands,0);
});

test('thermal column accounts for sensible and latent heat, radiation and zero light',()=>{
  const dark=exposure(0,{absorption:0});
  assert.equal(dark.peakK,260);
  assert.equal(dark.deepest,0);
  assert.equal(dark.stored,0);
  const hot=exposure(0),fine=exposure(0,{refine:2});
  assert.equal(hot.phases.reduce((t,p)=>t+p.years,0),100000);
  assert(hot.error<1e-9 && hot.maxMelt>0 && hot.maxMelt<=hot.deepest);
  near(hot.deepest,fine.deepest,0.02);
  near(hot.finalLift,fine.finalLift,0.02);
  assert(hot.deepest>exposure(0,{peakYears:10}).deepest);
  assert(hot.deepest<exposure(0,{peakYears:1000}).deepest);
  assert.equal(exposure(500).deepest,0);
  assert.throws(()=>exposure(0,{peakYears:0}),RangeError);
  assert.throws(()=>exposure(0,{absorption:2}),RangeError);
});

test('thermal profile locates the solidus crossing and bounds the map interpolation',()=>{
  const profile=thermalProfile({});
  assert(profile.radius>250 && profile.radius<255);
  assert.equal(profile.read(profile.radius+0.1).deepest,0);
  near(profile.read(72).peakK,exposure(72).peakK,0.001);
  assert(profile.maxError<1e-9);
  assert.throws(()=>profile.read(-1),RangeError);
});

test('all third-pulse cases share the old stock, isolate damage and close budgets',()=>{
  const s={width:48,fields:true};
  const t=thirdGeneration(s);
  const old=t.runs[0].before.oldMass;
  for(const r of t.runs) {
    near(r.before.oldMass,old);
    if(r.forcing==='normal') assert(r.survival>0 && r.survival<1);
    else near(r.survival,1);
    if(r.forcing==='quiet') assert.equal(r.peak.light,undefined);
    else {
      near(r.peak.budget.input,1.5*r.before.budget.input);
      assert(r.peak.map.melt.every((x,i)=>r.peak.map.bed[i]>=0 || x===0));
    }
    assert(r.final.map.old.every((v,i)=>v>=0 && v<=r.final.map.root[i]));
    for(const f of [r.before,r.peak,r.final]) {
      assert(f.waterError<1e-9 && f.budget.massError<1e-9 && f.budget.heatError<1e-9);
    }
  }
  assert(t.runs[3].before.peakRootKm>t.runs[0].before.peakRootKm);
  const unlit=thirdGeneration({...s,absorption:0});
  assert.equal(unlit.runs[1].peak.light.moltenMi2,0);
  assert(t.runs[1].peak.high>unlit.runs[1].peak.high);
  assert.deepEqual(t.runs[1].final,unlit.runs[1].final);
  for(const opt of [{shortening:1},{offset:226},{gap:-1},{width:10}])
    assert.throws(()=>thirdGeneration(opt),RangeError);
});

test('water-load correction preserves wet depths, shore and datum',()=>{
  const frame={map:{bed:[-40,0,330],equilibrated:[-40,0,330]},high:330,level:330,coldLevel:330};
  correctFreeboard(frame);
  near(frame.high,230);
  near(frame.level,230);
  assert.equal(frame.map.bed[0],-40);
  assert.equal(frame.map.bed[1],0);
  near(frame.map.bed[2],330*(rock.mantle-rock.water)/rock.mantle);
});

test('paired regional runs use identical 36 sites, supply, age and water inventory',()=>{
  const a=province({width:96,fabric:false}),b=province({width:96,fabric:true});
  assert.equal(a.sites.length,36);
  assert.deepEqual(a.sites,b.sites);
  assert.deepEqual(a.sites,provinceSites(48));
  assert.notDeepEqual(a.sites,provinceSites(49));
  assert.equal(a.age,511);
  near(a.budget.input,b.budget.input);
  near(a.budget.supplied,b.budget.supplied);
  assert(a.waterError<1e-9 && b.waterError<1e-9);
  assert.notEqual(a.shape.compactness,b.shape.compactness);
});

test('saved multi-seed comparison includes paired refinement and duration runs',()=>{
  const audit=JSON.parse(readFileSync(new URL('../docs/third-audit.json',import.meta.url)));
  assert.equal(audit.shapes.length,14);
  assert.equal(audit.roots.length,60);
  assert.equal(audit.light.length,7);
  assert(audit.shapes.every(s=>s.budgetError<1e-9));
  for(const r of audit.roots) if(r.forcing!=='normal') near(r.survival,1);
});
