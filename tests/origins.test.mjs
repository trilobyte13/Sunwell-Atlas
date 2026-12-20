import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, coordinates, evolve, weather, tension, waterLevel } from '../src/origins/geology.mjs';
import { circulation, moistureRates } from '../src/origins/winds.mjs';
import { mixHeat, cloudFlux } from '../src/origins/energy.mjs';
import { advanceOcean, oceanContent, oceanStart } from '../src/origins/ocean.mjs';
import { dryPressure, saturation, precipitation, waterBalance, carbonFraction, boilingPoint } from '../src/origins/atmosphere.mjs';
import { checkState, prepare, simulate, validate } from '../src/origins/model.mjs';
import { transportCPU } from '../src/origins/transport.mjs';

const small = { ...defaults, width: 48, height: 30 };
function near(x, y, tol = 1e-5) {
  assert(Math.abs(x-y) <= tol, x + ' vs ' + y);
}
const sum = a => a.reduce((x,y) => x+y,0);

test('origin has buried liquid everywhere, all carbon frozen, no wind or exposed land', async () => {
  const m = await simulate({ age: 0, days:90 });
  assert.equal(m.weather.daily.length,90*m.ground.z.length);
  assert.equal(sum(m.weather.daily),0);
  assert.deepEqual(m.sky.temperature,m.weather.mean.temperature);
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
  const m=await simulate({age:160});
  assert(m.water.carried>0);
  assert(m.energy.released>0 && m.energy.stored!==0);
  assert(m.energy.relativeError<1e-5);
  near(m.energy.oceanDrift,0);
  near(m.energy.airStorage+m.energy.airEmission,m.energy.released+m.energy.sensible+m.energy.frozen);
  near(m.energy.evaporated,m.energy.released+m.energy.vaporStorage,0.0001);
  near(sum(m.sky.dry)/m.sky.dry.length,m.sky.pressure);
  near(sum(m.sky.local)/m.sky.local.length,m.sky.totalPressure);
  near(m.sky.totalPressure,m.sky.pressure+9.81*m.water.airborne/m.ground.z.length);
  assert(m.sky.totalPressure>m.sky.pressure);
  assert(m.state.some((x,k)=>k%4===1 && x>0.01));
  assert(m.state.some((x,k)=>k%4===3 && x>0.05 && m.ground.z[(k-3)/4]>0));
  assert(m.water.airborne>0 && m.water.precipitation>0 && m.water.relativeError<0.00002);
  assert(m.state.every(n=>Number.isFinite(n)&&n>=0));

  // Regression for the cold, bone-dry West shore at year 160,000.
  const land=[];
  for(let k=0;k<m.ground.z.length;k++){
    const t=m.sky.temperature[k]*1.8-459.67;
    near(m.sky.rain[k]+m.sky.snow[k],m.state[4*k+3]);
    if(coordinates(m.s,k)[0]<0 && m.ground.z[k]>=0 && t>=15 && t<=85)
      land.push({ t, rain:m.sky.rain[k], snow:m.sky.snow[k] });
  }
  assert(land.length>100);
  assert(land.filter(p=>p.t>=36 && p.rain>0.01).length>40);
  assert(land.filter(p=>p.t<30 && p.snow>0.01).length>15);
  assert(land.some(p=>p.snow>0 && p.rain>0));
  assert(m.sky.virga.some(x=>x>0));
  assert(m.sky.cloud.some(x=>x>0) && m.sky.cloud.every(x=>x>=0 && x<=1));
  assert(m.weather.totals.maxEnergyError<1e-5 && m.weather.totals.maxWaterError<1e-5);
  const shore=28*m.s.width+35;
  assert(m.sky.daylight[shore]>m.sky.night[shore]);
  assert(m.sky.rain[shore]>0.1 && !m.sky.snow[shore]);
  assert(m.ocean.heat.some(q=>q>0) && m.ocean.heat.some(q=>q<0));
  assert(m.ocean.velocity.every((v,i)=>!v||m.ground.z[i>>1]<0));
});

test('pressure preserves dry mass, saturation responds to cooling, snow uses water equivalent',()=>{
  const levels=dryPressure([0,1000,6000],[285,285,285],60000);
  near(sum(levels),180000);
  assert(levels[0]>levels[1] && levels[1]>levels[2]);
  assert(saturation(250,1200,20000)>saturation(230,1200,20000));
  assert.equal(saturation(300,1300,0),0);
  const state=Float32Array.of(0,0,0,2, 0,0,0,2, 0,0,0,2);
  const p=precipitation({temperature:[260,273.65,290]},state);
  assert.deepEqual([...p.rain],[0,1,2]);
  assert.deepEqual([...p.snow],[2,1,0]);
});

test('unsaturated rising air can cross the land without precipitating',()=>{
  const params=Float32Array.of(0,8,5,0.5,0,8,5,0.5);
  const initial=Float32Array.of(1,0,0,0, 0,0,0,0);
  const faces=new Float32Array(8);
  faces[0]=faces[2]=0.5;
  const state=transportCPU({width:2,height:1,params,initial,faces,steps:4,fallout:0.2});
  assert(state[5]>0);
  assert.equal(state[3]+state[7],0);
  near(sum(state),1);
});

test('return air redistributes condensation heat and preserves energy at unequal pressure',()=>{
  const sky={local:[20000,30000,30000],pressure:80000/3,
    airEnergy:new Float64Array(3),airWarming:new Float32Array(3)};
  const flow={width:3,steps:24,faces:Float32Array.of(0.25,0,-0.5,0, 0,0,-0.5,0, 0,0,0,0)};
  const storage=mixHeat(sky,flow,[86400,0,0]);
  near(storage,1);
  assert(sky.airWarming[0]>sky.airWarming[1] && sky.airWarming[1]>0);
  assert.equal(sky.airWarming[2],0);
  near(mixHeat(sky,flow,[0,0,0]),0);
  near(sum(sky.airEnergy),86400);
});

test('ocean moves heat, coasts after wind stops and cannot cross land, ice, steam or shoals',()=>{
  const n=10;
  const ground={z:[-40,-10,12,-40,-40,-40,-40,-40,-1,-40],depth:[40,10,0,40,40,40,40,40,1,40]};
  const sky={temperature:[330,275,320,275,260,310,356,300,300,290],
    ice:new Uint8Array(n),boiling:new Uint8Array(n)};
  sky.ice[4]=1; sky.boiling[6]=1;
  const o=oceanStart(ground,sky);
  const start=oceanContent(o);
  const flow={width:n,height:1,steps:24,faces:new Float32Array(4*n).fill(0.5)};
  advanceOcean(o,flow);
  assert(o.upper[1]>275 && o.heat[1]>0 && o.lower[0]<330);
  near(oceanContent(o)/start,1,1e-12);
  const speed=o.east[0];
  assert(speed>0 && o.east.slice(1).every(x=>!x) && o.south.every(x=>!x));
  flow.faces.fill(0);
  advanceOcean(o,flow);
  assert(o.east[0]>0 && o.east[0]<speed);
  near(oceanContent(o)/start,1,1e-12);
  assert.equal(o.upper[3],275);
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
  for (const days of [0,1.5,91,Infinity]) assert.throws(()=>validate({days}));
});

test('winds follow pressure even when well strengths stay fixed, with a slower near-surface flow over ridges',()=>{
  const {s,sky,ground}=prepare(small);
  ground.z.fill(0);
  const center=15*s.width+24;
  function gradient(direction) {
    for (let k=0;k<ground.z.length;k++)
      sky.temperature[k]=280+direction*(k%s.width-24);
    return circulation(s,ground,sky);
  }
  const a=gradient(1);
  assert(a.wind[center*4]>0 && a.wind[center*4+2]<0);
  assert(sky.anomaly[center]>sky.anomaly[center+1]);
  const b=gradient(-1);
  near(a.wind[center*4],-b.wind[center*4],0.02);
  const lag=circulation(s,ground,sky,a,1);
  assert(lag.wind[center*4]>0 && lag.wind[center*4]<a.wind[center*4]);
  ground.z[center+1]=2500;
  const ridge=gradient(-1);
  assert(Math.abs(ridge.wind[center*4])<0.1*Math.abs(b.wind[center*4]));
  assert(Math.abs(ridge.wind[center*4+2])>0.6*Math.abs(b.wind[center*4+2]));
  near(sum(sky.dry)/ground.z.length,sky.pressure);
  sky.temperature.fill(260);
  assert(circulation(s,ground,sky).wind.every(x=>Math.abs(x)<1e-8));
});

test('clouds shade the day, reduce nighttime emission and leave basal heat intact',()=>{
  const clear=cloudFlux(1,300,0.85,0,2), cloudy=cloudFlux(1,300,0.85,1,2);
  assert(cloudy.incoming<clear.incoming);
  const night=cloudFlux(1,300,0.85,1,0);
  assert.equal(night.incoming,1);
  assert(night.outgoing<cloudFlux(1,300,0.85,0,0).outgoing);
  near((clear.incoming+night.incoming)/2,301);
});

test('falling water evaporates in dry lower air and reaches a saturated surface',()=>{
  function fall(vapor) {
    const exchange=new Float32Array(4);
    const out=transportCPU({width:1,height:1,steps:1,hours:1,
      initial:Float32Array.of(vapor,0,0.01,0),params:Float32Array.of(0,20,5,0),
      faces:new Float32Array(4),fallout:1,exchange});
    near(sum(out),vapor+0.01);
    near(exchange[2]+out[3],0.01);
    return out;
  }
  near(fall(0)[3],0);
  near(fall(20)[3],0.01);
});

// Send identical moist air into a flat control and a 2,600 m ridge.
function ridgeRain(mountain) {
  const width=56, n=width*3;
  const wind=new Float32Array(4*n), steps=96, hours=12;
  const z=new Float32Array(n), initial=new Float32Array(4*n);
  for (let k=0;k<n;k++) {
    const x=k%width;
    if (x<width-1) {
      wind[4*k]=12;
      wind[4*k+2]=-15;
    }
    if (x<24) initial[4*k]=9;
    z[k]=mountain*Math.max(0,1-Math.abs(x-27)/5);
  }
  const flow={width,height:3,steps,hours,wind,initial,
    faces:Float32Array.from(wind,v=>v*hours/(steps*6))};
  const sky={temperature:new Float32Array(n).fill(292),local:new Float32Array(n).fill(50000),
    evaporation:new Float32Array(n),airWarming:new Float32Array(n)};
  Object.assign(flow,moistureRates(flow,{z},sky));
  const state=transportCPU(flow);
  function amount(lo,hi) {
    let total=0;
    for(let x=lo;x<hi;x++) total+=state[(width+x)*4+3];
    return total;
  }
  return {windward:amount(16,27),lee:amount(28,39),
    rising:flow.vertical[width+24], sinking:flow.vertical[width+29]};
}

test('windward uplift produces a measurable rain shadow relative to a flat control',()=>{
  const flat=ridgeRain(0), ridge=ridgeRain(2600);
  assert(ridge.rising>0 && ridge.sinking<0);
  assert(ridge.windward>flat.windward && ridge.lee<flat.lee);
});

test('each longer run preserves its shorter prefix and the daily record closes the water budget',async()=>{
  const short=await simulate({...small,days:2});
  const seen=[];
  const week=await simulate({...small,days:7},null,(day,days)=>seen.push([day,days]));
  assert.deepEqual(seen,Array.from({length:7},(_,i)=>[i+1,7]));
  const {daily,mean,totals}=week.weather, n=week.ground.z.length;
  assert.deepEqual(short.weather.daily,daily.slice(0,2*n));
  assert(totals.relativeError<1e-5 && totals.maxEnergyError<1e-5);
  near(sum(daily),totals.precipitation,0.001);
  for(let k=0;k<n;k++) {
    let p=0;
    for(let d=0;d<7;d++) p+=daily[d*n+k];
    near(p/7,mean.rain[k]+mean.snow[k]);
    near(daily[6*n+k],week.state[k*4+3]);
  }
  assert(week.water.carried>0);
  assert(week.sky.airWarming.some(v=>v>0));
  assert(week.sky.temperature.some((v,k)=>Math.abs(v-short.sky.temperature[k])>0.5));
});

test('an interrupted accelerator resumes on the CPU without losing the preceding days', async()=>{
  let calls=0;
  const recovered=await simulate({...small,days:4},async flow=>{
    if (++calls===4) {
      flow.exchange.fill(NaN);
      throw Error('device lost mid-run');
    }
    return {state:transportCPU(flow),name:'reference'};
  });
  assert.equal(calls,4);
  assert.equal(recovered.backend,'CPU');
  assert.equal(recovered.fallback,'device lost mid-run');
  const cpu=await simulate({...small,days:4});
  assert.deepEqual(recovered.weather.daily,cpu.weather.daily);
});

test('a long run remains finite and conservative at the limits of power and spacing',async()=>{
  const m=await simulate({...small,width:32,height:20,ratio:2,separation:60,days:90});
  assert(m.state.every(Number.isFinite));
  assert(m.sky.temperature.every(x=>Number.isFinite(x)&&x>0));
  assert(m.weather.totals.maxWaterError<0.00002);
  assert(m.weather.totals.maxEnergyError<0.00002);
});
