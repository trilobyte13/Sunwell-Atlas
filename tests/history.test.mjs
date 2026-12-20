import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulate,validate} from '../src/origins/model.mjs';
import {historySites,ambientPressure} from '../src/origins/generations.mjs';
import {waterView} from '../src/origins/rivermap.mjs';
import {nearestWell} from '../src/origins/region.mjs';
import {evolveHistory} from '../src/origins/history.mjs';
import {waterLevel} from '../src/origins/geology.mjs';
import {triplePressure} from '../src/origins/atmosphere.mjs';
import {footprint,vents} from '../src/origins/landforms.mjs';

const study=(config={})=>validate({history:true,detail:192,...config});
const sum=a=>a.reduce((x,y)=>x+y,0);

test('wide surveys keep identical physical coordinates at every grid size',()=>{
  for(const count of [1,2,3,4,5,6,7]) for(const separation of [300,500,3000]) {
    const s=study({count,separation}), wells=historySites(s);
    const finer=study({count,separation,detail:768});
    assert.deepEqual(historySites(finer),wells);
    assert.equal(finer.miles,s.miles);
    assert.equal(s.width/s.height,1.6);
    for(const w of wells) {
      assert(Math.abs(w.x)+150<s.miles/2);
      assert(Math.abs(w.y)+150<s.miles*5/16);
      const view=waterView({s,sky:{wells}},String(w.id));
      assert(view.visible(view.center));
      assert.equal(nearestWell(s,wells,view.center),w);
    }
  }
  for(const config of [{count:8},{separation:295},{separation:3005},{age:2005},{detail:385},{days:30}])
    assert.throws(()=>study(config),RangeError);
});

test('eruption histories are ordered, repeatable and independent of surface elevation',()=>{
  const now=historySites(study({count:7,age:0}));
  const later=historySites(study({count:7,age:2000}));
  for (const site of now) {
    const events=site.events;
    assert.deepEqual(events,later[site.id].events);
    assert(events.length>=3);
    assert(events.every((e,i)=>e.death>e.birth && (!i || e.birth>events[i-1].death)));
    assert.equal(site.power,0);
    assert(later[site.id].generation>1);
  }
});

test('spreading a volcanic load conserves integrated compensation and lifts a peripheral rim',()=>{
  const s=study({count:1});
  const site=footprint(s,historySites(s)[0]);
  const {lava,bend}=vents(s,site,new Float64Array(s.width*s.height));
  assert(Math.abs(sum(bend)/sum(lava)-1850/2300)<1e-10);
  assert(bend.some(x=>x<0) && bend.some(x=>x>0));
  assert(lava.every(x=>x>=0));
});

test('land emerges, cools and partly drowns while its older rock survives',()=>{
  const cache={};
  const run=age=>evolveHistory(study({count:1,age}),cache);
  const initial=run(0);
  assert(initial.ground.z.every(z=>z<0));
  assert.equal(initial.history.added,0);
  const young=run(35);
  assert(young.history.added>0 && young.history.land===0);
  const bright=run(245), dark=run(400);
  assert(bright.history.land>dark.history.land && dark.history.land>0);
  assert(dark.history.former>0 && dark.wells[0].power===0);
  assert(dark.history.added>=bright.history.added);
  assert(dark.ground.first.some((t,k)=>t && dark.ground.drowned[k]>t && dark.ground.z[k]<0));
  assert(dark.ground.duration.every((d,k)=>d>=0 && (!d || d<=400-dark.ground.first[k])));
  assert(sum(dark.ground.heat)<sum(bright.ground.heat));
  assert(dark.ground.sag.some(v=>v>0));
  assert(dark.ground.sediment.some(v=>v>0) && dark.ground.sediment.some(v=>v<0));
  assert(dark.history.eroded>0 && bright.history.river>0);
  assert.equal(dark.history.record.length,81);
  assert(Math.abs(waterLevel(dark.ground.z,dark.ground.volume))<1e-5);
});

test('geology closes water and sediment budgets for two million years, including coarse distant wells',()=>{
  for(const config of [{count:2,separation:500},{count:7,separation:3000}]) {
    const s=study({...config,age:2000});
    const {history:h,ground:g}=evolveHistory(s);
    assert(h.waterError<1e-9 && h.sedimentError<1e-6);
    assert(Math.abs(sum(g.sediment))<1e-6);
    assert(g.z.every(Number.isFinite));
    assert(h.high<10000 && h.land>0);
    assert.equal(h.record.length,401);
    assert.equal(h.record.at(-1).area,h.land);
  }
});

test('history checkpoints survive transfers and reproduce direct runs after rewinding',async()=>{
  const cache={};
  for(const config of [{age:160},{age:500},{age:245},{age:245,seed:77},{age:245,separation:1000}]) {
    const s=study(config);
    const a=await simulate(s,null,null,cache);
    const b=evolveHistory(s);
    assert.deepEqual(a.ground.z,b.ground.z);
    assert.deepEqual(a.history.record,b.history.record);
    assert.equal(a.weather,undefined);
    structuredClone(a,{transfer:Object.values(a.ground).filter(ArrayBuffer.isView).map(v=>v.buffer)});
  }
});

test('weather uses the same relief and reservoir regardless of display or time sampling',async()=>{
  const s=study({count:1,age:160});
  const a=await simulate(s);
  const b=await simulate({...s,weather:true});
  assert.deepEqual(b.ground.z,a.ground.z);
  assert.equal(b.sky.pressure,a.sky.pressure);
  assert(b.sky.pressure>triplePressure);
  assert(b.weather.totals.maxEnergyError<0.00002);
  assert(b.hydrology.budget.coupledError<0.00002);
  assert.equal(ambientPressure(500,[1]),ambientPressure(500,[1,1]));
  assert.equal(ambientPressure(500,[0]),0);
});

test('sublimating low-pressure columns drive neither ocean currents nor liquid rain',async()=>{
  const s=study({count:1,separation:3000,age:160,weather:true});
  const m=await simulate(s);
  assert(m.sky.pressure>0 && m.sky.pressure<triplePressure);
  assert(m.sky.sublimating.some(v=>v));
  assert.equal(m.engines.ocean,'Inactive');
  assert(m.ocean.velocity.every(v=>v===0));
  assert(m.sky.rain.every(v=>v===0));
  assert(m.hydrology.runoff.every(v=>v===0));
  assert(m.hydrology.budget.coupledError<0.00002);
  assert(m.weather.totals.maxEnergyError<0.00002);
});
