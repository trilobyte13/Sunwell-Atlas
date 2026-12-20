import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, evolve } from '../src/origins/geology.mjs';
import { simulate } from '../src/origins/model.mjs';
import { fillLake, drainage } from '../src/origins/drainage.mjs';
import { iceEstimate, landStart, landStep, extractLiquid } from '../src/origins/hydrology.mjs';
import { radiation } from '../src/origins/radiation.mjs';
import { thermalStart, surfaceStep } from '../src/origins/energy.mjs';
import { oceanStart } from '../src/origins/ocean.mjs';
import { transportCPU } from '../src/origins/transport.mjs';

const sum=a=>a.reduce((x,y)=>x+y,0);
const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,`${a} vs ${b}`);
const field=n=>new Float64Array(n);
const small={...defaults,width:48,height:30};

test('depression shares a level, expands, then spills without creating water',()=>{
  const z=Float64Array.of(-1,5,1,3,9);
  const network=drainage(z,5);
  assert.equal(network.basins.length,1);
  const lake=network.basins[0], depth=field(5);
  assert.equal(lake.outlet,1);
  assert.equal(lake.capacity,6000);
  assert.equal(fillLake(lake,800,z,depth),0);
  assert.equal(depth[2],800);
  assert.equal(depth[3],0);
  assert.equal(fillLake(lake,4000,z,depth),0);
  assert.equal(depth[2],3000);
  assert.equal(depth[3],1000);
  assert.equal(fillLake(lake,7000,z,depth),1000);
  close(sum(depth),6000);
});

test('all paths including flats reach the sea and never wrap across rows',()=>{
  for (const z of [Float64Array.of(-1,0,0,0,0,0,0,0,0,0,0,0),evolve(small).z]) {
    const width=z.length===12?4:small.width;
    const {down,land,basin}=drainage(z,width);
    for (const k of land) {
      const path=new Set();
      for (let i=k;z[i]>=0;i=down[i]) {
        assert(!path.has(i));
        path.add(i);
        assert(down[i]>=0);
        if (basin[i]<0) {
          assert(Math.abs(i%width-down[i]%width)<=1);
          assert(Math.abs(Math.floor(i/width)-Math.floor(down[i]/width))<=1);
        }
      }
    }
  }
});

test('groundwater sustains discharge after rain and the reservoir cannot be overdrawn',()=>{
  const g={z:Float64Array.of(-1,4,6,10)}, h=landStart(g,4);
  const supply=field(4), temp=field(4).fill(290), zero=field(4);
  landStep(h,g,supply,[0,5,10,20],zero,temp);
  assert(sum(h.groundWater)>0 && sum(h.soil)>0 && supply[0]>0);
  const first=supply[0];
  assert(extractLiquid(h,3,200)<20);
  close(h.soil[3],0);
  for(let i=0;i<50;i++) landStep(h,g,supply,zero,zero,temp);
  assert(supply[0]>first && h.returned===supply[0]);
  close(supply[0]+h.evaporated+sum(h.soil)+sum(h.groundWater)+sum(h.channel),35);
});

test('snowmelt absorbs fusion heat and drains exactly once',()=>{
  const g={z:Float64Array.of(-1,100),depth:Float64Array.of(1,0)};
  const h=landStart(g,2), zero=field(2);
  const s={ice:Float64Array.of(1,0),boiling:field(2),temperature:Float64Array.of(240,273.15),
    local:field(2).fill(50000),incidentHeat:Float64Array.of(200,320),emissivity:1,
    cloud:field(2),geothermal:zero,evaporation:field(2)};
  const ocean=oceanStart(g,s),thermal=thermalStart(g,s,ocean);
  const flow={width:2,height:1,steps:24,hours:12,faces:field(8)};
  landStep(h,g,thermal.supply,zero,[0,5],s.temperature);
  assert.equal(h.snow[1],5);
  const budget=surfaceStep(g,s,ocean,flow,thermal,2,h);
  close(h.snow[1]+h.melt[1],5);
  assert(h.melt[1]>0);
  close(budget.absorbed,budget.emitted+budget.stored+budget.evaporated+budget.sensible);
  landStep(h,g,thermal.supply,zero,zero,s.temperature);
  close(h.snow[1]+h.soil[1]+h.groundWater[1]+h.channel[1]+h.returned,5);
  close(h.melt[1],0);
});

test('ice potential requires a sustained surplus and is distinct from live snow',()=>{
  assert.equal(iceEstimate(10,12,30),0);
  assert.equal(iceEstimate(10,2,30,3),0);
  assert(iceEstimate(10,2,30,30)>iceEstimate(10,2,30,10));
  close(iceEstimate(10,2,30),iceEstimate(20,4,60));
});

test('whole weather run closes land, ocean and atmospheric water budgets',async()=>{
  const m=await simulate({...small,days:7});
  const h=m.hydrology,b=h.budget;
  assert(b.returned>0 && b.evaporated>0 && b.stored>0 && sum(h.snow)>0);
  assert(b.error<1e-8 && b.coupledError<0.00001);
  assert(h.soil.every((x,k)=>x>=0&&x<=h.capacity[k]));
  close(b.stored,sum(h.soil)+sum(h.snow)+sum(h.groundWater)+sum(h.lake)+sum(h.channel));
  assert(h.discharge.every((q,k)=>q>=0 && (!q||m.ground.z[k]>=0)));
});

test('forward checkpoint equals fresh replay after jumps and parameter changes',()=>{
  const cache={};
  for (const cfg of [{age:0},{age:160},{age:165},{age:165},{age:295},{age:160},{age:170,seed:8},
    {age:175,ratio:1.5},{age:175,separation:85},{age:175,width:50}]) {
    const s={...small,...cfg};
    const cached=evolve(s,cache);
    assert.deepEqual(cached,evolve(s));
    for(const v of Object.values(cached)) if(ArrayBuffer.isView(v)) v.fill(-1);
  }
});

test('shared light kernel matches direct summation over 400 aligned and off-grid wells',()=>{
  const sources=Array.from({length:400},(_,i)=>({
    x:(i%20-9.5)*12,y:(Math.floor(i/20)-9.5)*12,power:(i%7)/3,
  }));
  sources.push({x:-0.6,y:11.1,power:1});
  const actual=radiation(80,80,4,sources,30,1e7);
  for (let k=0;k<actual.length;k+=17) {
    const x=(k%80-39.5)*4,y=(Math.floor(k/80)-39.5)*4;
    let expected=0;
    for(const s of sources) {
      const r=Math.max(30/16,Math.hypot(x-s.x,y-s.y));
      expected+=s.power*1e7*30/(4*Math.PI**2*r*(r*r+900));
    }
    close(actual[k],expected,expected*0.000005);
  }
});

test('bad GPU heat output retries the full half-day deterministically',async()=>{
  const bad=async flow=>({state:transportCPU(flow),mixed:new Float32Array(flow.params.length).fill(NaN)});
  bad.heat=true;
  const cfg={...small,days:3};
  const a=await simulate(cfg), b=await simulate(cfg,bad);
  assert.match(b.fallback,/heat/);
  assert.deepEqual(a.hydrology,b.hydrology);
  assert.deepEqual(a.sky.temperature,b.sky.temperature);
});
