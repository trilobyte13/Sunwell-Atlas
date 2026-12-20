import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coordinates, nearestWell, sites } from '../src/origins/region.mjs';
import { evolve } from '../src/origins/geology.mjs';
import { waterView } from '../src/origins/rivermap.mjs';
import { simulate, validate } from '../src/origins/model.mjs';
import { evaporationDemand, wetRoot, sigma } from '../src/origins/atmosphere.mjs';
import { transportCPU } from '../src/origins/transport.mjs';

test('the original pair and a single well keep the original chart scale',()=>{
  const s=validate({});
  assert.equal(s.width,112);
  assert.equal(s.height,70);
  assert.equal(s.miles,336);
  assert.deepEqual(sites(s).map(w=>[w.name,w.x,w.y,w.birth,w.death,w.power]),
    [['West',-55,0,5,255,1],['East',55,0,65,425,1]]);
  assert.deepEqual(sites({...s,count:1}).map(w=>[w.x,w.y]),[[0,0]]);
  for (const count of [0,1.5,401,NaN,Infinity]) assert.throws(()=>validate({count}),/count/);
});

test('lattice centers remain distinct and inside the scaled region for all presets',()=>{
  for (const count of [3,4,7,19,100,399,400]) for (const separation of [60,110,180]) {
    const s=validate({count,separation}), wells=sites(s);
    assert.equal(wells.length,count);
    assert.equal(s.width/s.height,1.6);
    assert(s.width<=320 && s.height<=200);
    assert(s.miles/s.width<=3 || s.width===320);
    for (const [i,w] of wells.entries()) {
      assert(Math.abs(w.x)<=s.miles/2 && Math.abs(w.y)<=s.miles*5/16);
      const view=waterView({s,sky:{wells}},String(i));
      assert(view.visible(view.center));
      assert.equal(nearestWell(s,wells,view.center),w);
      const [x,y]=coordinates(s,view.center);
      assert(Math.hypot(x-w.x,y-w.y)<=s.miles/s.width);
      for (let j=0;j<i;j++)
        assert(Math.hypot(w.x-wells[j].x,w.y-wells[j].y)+1e-7>=separation);
    }
  }
});

test('the seed fixes histories across dates and puts every well into the bright era',()=>{
  const s=validate({count:400});
  const wells=sites(s);
  const histories=a=>a.map(({birth,death,peak})=>[birth,death,peak]);
  assert.deepEqual(histories(wells),histories(sites({...s,age:0})));
  assert.notDeepEqual(histories(wells),histories(sites({...s,seed:s.seed+1})));
  assert(sites({...s,age:5}).every(w=>w.power===0));
  assert(wells.every(w=>w.peak===w.power && w.power>=0.75 && w.power<=1.25));
  assert(sites({...s,age:350}).some(w=>w.power===0));
});

test('regional checkpoints survive forward steps, rewinds and layout changes',()=>{
  const cache={};
  for (const config of [{age:35},{age:160},{age:55},{age:160,count:11},{seed:2},{separation:130}]) {
    const s=validate({count:12,width:64,height:40,...config});
    const a=evolve(s,cache), b=evolve(s);
    assert.deepEqual(a.z,b.z);
    assert(Math.abs(a.depth.reduce((sum,d)=>sum+d,0)-a.volume)<0.01);
    assert(Math.abs(a.sediment.reduce((sum,d)=>sum+d,0))<1e-7);
    a.z.fill(NaN);
    a.heat.fill(NaN);
  }
});

test('invalid ocean data and a failed terrain dispatch recover independently',async()=>{
  const s={count:7,width:64,height:40,days:2,age:160};
  const reference=await simulate(s);
  const solver=async flow=>({state:transportCPU(flow),name:'test'});
  solver.geology=async()=>{throw Error('device unavailable');};
  let calls=0;
  solver.currents=async ocean=>{
    calls++;
    const data=new Float32Array(ocean.cells.length*4);
    data[0]=0.1;
    data[data.length-1]=NaN;
    return data;
  };
  const actual=await simulate(s,solver);
  assert.equal(calls,1);
  assert.match(actual.fallback,/Geology.*device unavailable/);
  assert.match(actual.fallback,/Ocean.*Invalid ocean/);
  assert.equal(actual.engines.geology,'CPU');
  assert.equal(actual.engines.ocean,'CPU');
  assert.match(actual.engines.atmosphere,/test/);
  assert.deepEqual(actual.ocean,reference.ocean);
  assert.deepEqual(actual.weather.daily,reference.weather.daily);
  assert(actual.weather.totals.maxEnergyError<0.00002);
  assert(actual.hydrology.budget.coupledError<0.00002);
});

test('implicit ocean temperatures agree with an independent bisection across evaporation limits',()=>{
  for (const store of [0,5,1150]) for (const limit of [1,40,Infinity])
    for (const prior of [274,300,364]) for (const root of [273.151,279,300,340,367]) {
      const rad=0.8*sigma;
      const loss=t=>store*t+rad*t**4+Math.min(limit,evaporationDemand(t));
      const available=loss(root);
      let lo=273.15,hi=370;
      for (let i=0;i<50;i++) {
        const t=(lo+hi)/2;
        if (loss(t)>available) hi=t;
        else lo=t;
      }
      assert(Math.abs(wetRoot(available,rad,store,370,limit,prior)-hi)<1e-8);
    }
});
