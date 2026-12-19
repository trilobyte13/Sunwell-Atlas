import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, evolve, weather, tension, waterLevel } from '../src/origins/geology.mjs';
import { waterBalance, carbonFraction, boilingPoint } from '../src/origins/atmosphere.mjs';
import { checkState, prepare, simulate, validate } from '../src/origins/model.mjs';
import { transportCPU } from '../src/origins/transport.mjs';

const small = { ...defaults, width: 48, height: 30 };
function near(x, y, tol = 1e-5) {
  assert(Math.abs(x-y) <= tol, x + ' vs ' + y);
}
const sum = a => a.reduce((x,y) => x+y,0);

test('origin has buried liquid everywhere, all carbon frozen, no wind or exposed land', async () => {
  const m = await simulate({ age: 0 });
  assert(m.ground.depth.every((d,k) => d > 0.917*m.sky.ice[k]));
  assert(m.sky.ice.every(i => i>2000 && i<2200));
  assert(m.sky.frost.every(x=>x===9000));
  assert.equal(m.sky.pressure,0);
  assert.equal(sum(m.sky.evaporation),0);
  assert(m.velocity.every(v=>v===0));
  assert.equal(sum(m.state),0);
});

test('a submerged well releases carbon, then land emerges independently', () => {
  const m=prepare({age:35});
  assert(m.ground.z.every(z=>z<0));
  assert(m.sky.gasFraction>0 && m.sky.gasFraction<1);
  assert(m.sky.evaporation.some(v=>v>0));
  near(sum(m.sky.frost)/m.sky.frost.length + m.sky.pressure/9.81,9000);
  assert(evolve(defaults).z.some(z=>z>0));
  assert.equal(carbonFraction(54),0);
  assert(carbonFraction(180)>carbonFraction(155));
  assert.equal(carbonFraction(201),1);
});

test('water and hillslope sediment stay in the basin', () => {
  const g=evolve(defaults);
  near(sum(g.depth),g.volume,0.01);
  near(sum(g.sediment),0);
  const z=Float64Array.of(0,2,9,4,0,3),delta=new Float64Array(6);
  weather(z,3,delta);
  near(sum(delta),0);
  assert(delta[2]<0);
  near(waterLevel(Float64Array.of(-3,-1,3),6),1);
});

test('flat crust cannot stretch from bending and residual support falls only after cooling', () => {
  const flat=new Float32Array(25);
  assert.equal(tension(flat,12,5),0);
  flat[12]=100;
  assert(tension(flat,12,5)>0);
  const early=evolve({...small,age:160}),late=evolve({...small,age:345});
  near(Math.max(...early.sinking),0);
  assert(Math.max(...late.sinking)>1300);
  assert(late.sinking[0]<10);
  assert(sum(late.extension)>0);
  assert.deepEqual(evolve({...small,age:345}).z,late.z);
});

test('boiling liquid keeps evaporating, consumes energy and respects water supply', () => {
  const p=101325;
  near(boilingPoint(p),373.15);
  assert(boilingPoint(60000)<boilingPoint(p));
  const warm=waterBalance(1700,0.85,p,4);
  assert(warm.evaporation>0 && !warm.boiling && warm.t<boilingPoint(p));
  const a=waterBalance(2100,0.85,p,4);
  const b=waterBalance(2500,0.85,p,4);
  assert(a.boiling && b.boiling);
  near(a.t,b.t);
  assert(a.evaporation>0 && b.evaporation>a.evaporation);
  near(0.85*5.670374419e-8*b.t**4+b.evaporation*2.45e6/86400,2500);
  near(waterBalance(2100,0.85,p,0.001).evaporation,1);
  assert.equal(waterBalance(2100,0.85,p,0).evaporation,0);
});

test('equal plumes balance at the center and stronger eastern forcing shifts the divide west', () => {
  const a=prepare({...small,width:49,height:31}),b=prepare({...small,width:49,height:31,ratio:1.75});
  const k=15*49+24;
  near(a.flow.dominance[k],0);
  assert(b.flow.dominance[k]>0);
  assert(b.flow.velocity[k*4+2]<0);
  assert(b.flow.velocity[k*4]>0);
  assert(a.flow.velocity[k*4-4]<0 && a.flow.velocity[k*4-2]>0);
  assert(b.flow.dominance[k-6]<0);
});

test('moisture persists aloft, precipitates inland and balances at the closed edge', async () => {
  const m=await simulate({});
  assert(m.state.some((x,k)=>k%4===1 && x>0.01));
  assert(m.state.some((x,k)=>k%4===3 && x>0.05 && m.ground.z[(k-3)/4]>0));
  assert(m.water.airborne>0 && m.water.precipitation>0 && m.water.relativeError<0.00002);
  assert(m.state.every(n=>Number.isFinite(n)&&n>=0));
});

test('signed faces advance air without leaking between rows', () => {
  const faces=new Float32Array(16),params=new Float32Array(16);
  faces[0]=0.5;params[0]=1;
  for(let k=0;k<4;k++)params[4*k+1]=10;
  const out=transportCPU({width:2,height:2,faces,params,steps:2,fallout:0});
  near(out[0],1.5);near(out[4],0.5);near(out[8],0);near(out[12],0);
});

test('unavailable or corrupt GPU output falls back to the same reference solver',async()=>{
  const a=await simulate(small);
  for(const gpu of [async()=>{throw Error('device lost')},async()=>({state:new Float32Array(a.state.length)})]){
    const b=await simulate(small,gpu);
    assert.equal(b.backend,'CPU');
    assert(b.fallback);
    assert.deepEqual(a.state,b.state);
  }
  assert.throws(()=>checkState(Float32Array.of(-1,0,0,0),[1]));
  assert.throws(()=>validate({age:19}));
  assert.throws(()=>validate({ratio:NaN}));
});
