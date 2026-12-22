import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate } from '../src/origins/model.mjs';
import { evolveHistory } from '../src/origins/history.mjs';
import { columns, emplace, relax, interval, budget, coldSupport, rock } from '../src/origins/evolution/columns.mjs';
import { solarTrack, directLight } from '../src/origins/evolution/stellar.mjs';
import { experiment, scenarios, largestBlock } from '../src/origins/evolution/experiment.mjs';

function close(a,b,tolerance=1e-10) {
  assert(Math.abs(a-b) <= tolerance*Math.max(1,Math.abs(b)), a+' vs '+b);
}

test('solar expansion changes both giant stages and preserves the dwarf and full reference',()=>{
  const small=solarTrack(10), full=solarTrack(256);
  assert.deepEqual(small.slice(0,3),full.slice(0,3));
  [8.9,10,13.7,2560,112,1490].forEach((v,i)=>close(full[i].diameterMi,v));
  assert.equal(small[3].diameterMi,100);
  assert.equal(solarTrack()[3].diameterMi,200);
  assert(small[5].diameterMi<full[5].diameterMi && small[5].diameterMi>small[4].diameterMi);
  close(full[3].luminosityW/small[3].luminosityW,(256/10)**2);
  close(directLight(full[1],1000).wattsM2,296.7133054,1e-8);
  assert.equal(directLight(full[3],1000).centerMi,1285);
  for (const bad of [NaN,Infinity,9,257,'20']) assert.throws(()=>solarTrack(bad),RangeError);
  assert.throws(()=>directLight(full[0],-1),RangeError);
});

test('energy and rock each limit melting and pure basalt has the analytic buoyancy',()=>{
  const c=columns(2);
  emplace(c,0,500,rock.extractionCost*10,0,true);
  emplace(c,1,rock.basalt*20000/rock.meltFraction,1e16,0,true);
  close(c.basalt[0],10);
  close(c.basalt[1],rock.basalt*20000);
  close(coldSupport(c,1),20000*450/2300);
  assert(budget(c,10).massError<1e-12);
});

test('quiet analytical solution is independent of output cadence through foundering and unloading',()=>{
  const c=columns(2);
  for (let i=0;i<2;i++) emplace(c,i,3e8,2e14,0.91,true);
  relax(c,0,interval(2.3));
  for(let j=0;j<23;j++) relax(c,1,interval(0.1));
  for(const a of Object.values(c)) close(a[0],a[1]);
  assert(c.dense[0]>0 && c.light[0]>0 && c.strengthened[0]>0);
  for(let i=0;i<2;i++) relax(c,i,interval(1000));
  assert(c.heat[0]<1e-6 && c.dense[0]<1e-6);
  close(c.root[0],c.strengthened[0]);
  budget(c,1);
});

test('all cases conserve heat, rock, water and two-generation provenance',()=>{
  const cases=scenarios.map(s=>experiment(s.id,{width:48,fields:true}));
  const [a,b,c,d]=cases;
  assert(a.frames.every(f=>!f.landMi2 && !f.supportKm3 && !f.budget.input));
  assert(b.frames.every(f=>!f.budget.light && !f.budget.root));
  assert(c.frames[2].budget.light>c.frames[0].budget.light);
  assert(d.frames.at(-1).budget.disrupted>c.frames.at(-1).budget.disrupted);
  for(const run of cases) {
    assert.deepEqual(run.frames.map(f=>f.age),[1,40,41,51,141,341]);
    const final=run.frames.at(-1);
    assert(final.maxThermalM<0.01);
    close(final.budget.firstLight,run.frames[0].budget.light);
    close(final.landMi2,final.coldLandMi2);
    for (const f of run.frames) {
      assert(f.waterError<1e-9 && f.budget.massError<1e-10 && f.budget.heatError<1e-10);
      assert(f.map.first.every((x,i)=>x>=0 && x<=f.map.light[i]));
      close(f.landMi2,f.map.bed.filter(h=>h>=0).length*(run.miles/run.width)**2);
    }
    if (run!==a) {
      close(final.budget.input,b.frames.at(-1).budget.input);
      close(final.budget.supplied,b.frames.at(-1).budget.supplied);
    }
  }
});

test('prescribed basin replays and is independent of emission parameters',()=>{
  const options={width:48,seed:71};
  const first=experiment('C',options);
  solarTrack(256);
  assert.deepEqual(experiment('C',options),first);
  const refined=experiment('C',{...options,refine:2});
  close(first.frames.at(-1).supportKm3,refined.frames.at(-1).supportKm3,0.001);
  close(first.frames.at(-1).budget.light,refined.frames.at(-1).budget.light,0.005);
  assert.deepEqual(experiment('B',{width:48,meltDepthM:0}).frames,experiment('A',{width:48}).frames);
  for(const opts of [{width:20},{seed:-1},{meltDepthM:Infinity},{refine:0}])
    assert.throws(()=>experiment('C',opts),RangeError);
  assert.throws(()=>experiment('bad'),RangeError);
});

test('root connectivity excludes row wrap and diagonal neighbors',()=>{
  assert.equal(largestBlock(Uint8Array.of(0,0,1,1,0,1),3),2);
  assert.equal(largestBlock(Uint8Array.of(1,0,0,1),2),1);
});

test('legacy erosion controls invalidate the checkpoint and preserve the common prefix',()=>{
  const cache={}, s=validate({history:true,age:255,seed:48,detail:192});
  const a=evolveHistory(s,cache),b=evolveHistory({...s,erosionUntil:255},cache);
  assert.deepEqual(a.ground.z,b.ground.z);
  assert(a.history.eroded>0);
  const c=evolveHistory({...s,erosionUntil:0},cache);
  assert.equal(c.history.eroded,0);
  assert.deepEqual(a.ground.z,evolveHistory(s,cache).ground.z);
});

test('saved coastal control reconciles signed changes and paired counterfactuals',()=>{
  const control=JSON.parse(readFileSync(new URL('../docs/stellar-controls.json',import.meta.url)));
  assert.equal(control.series.length,10);
  const west=control.transitions.find(x=>x.side==='West' && x.from===255);
  assert.deepEqual([west.drowned,west.alsoUnderwater,west.drownedAfterPause],[279,271,278]);
  for (const r of control.transitions) if (r.drowned)
    close(r.cooling+r.emplacement+r.flexure+r.erosion+r.deposition+r.sea,r.net);
});
