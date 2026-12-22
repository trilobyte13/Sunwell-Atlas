import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { airColumn,adjust,environment,ascent,saturation } from '../src/landscape/column/air.mjs';
import { illumination,screen,night,sensitivity } from '../src/landscape/column/light.mjs';

function close(a,b,e=1e-8) {
  assert.ok(Math.abs(a-b)<=e,`${a} versus ${b}, tolerance ${e}`);
}

test('pressure decreases smoothly across the tropopause',()=>{
  const levels=[0,1000,11999,12000,12001,16000].map(z=>environment(z).pressure);
  for(let i=1;i<levels.length;i++)assert.ok(levels[i]<levels[i-1]);
  close(levels[0],101325);
  assert.ok(levels[3]-levels[4]<5);
});
test('condensation preserves moist enthalpy and water',()=>{
  const a=adjust(258,.014,50000);
  assert.ok(a.rain>0 && a.t>258);
  close(a.q,saturation(a.t,50000));
  close(a.q+a.rain,.014);
  close(1004.6*a.t+2.5e6*a.q,1004.6*258+2.5e6*.014,1e-6);
  assert.equal(adjust(320,.012,101325).rain,0);
  const humid=ascent(10,.018);
  close(humid.waterIn,humid.liquid+humid.vaporOut);
  assert.ok(humid.base>0&&humid.liquid>0);
  assert.equal(ascent(30,0).liquid,0);
  assert.equal(ascent(350,.018).liquid,0);
});
test('a pulse leaves both a cooling tail and a settling tail',()=>{
  const a=airColumn(245),b=airColumn(245,{emissivity:0});
  const pulse=a.step(7200,6.5e16,2e16,1e9);
  const insulated=b.step(7200,6.5e16,2e16,1e9);
  assert.ok(pulse.rock>0&&pulse.radiated>0&&pulse.excess<insulated.excess);
  const tail=a.step(7200,0,0,0);
  assert.ok(tail.excess>0&&tail.excess<pulse.excess&&tail.rock<pulse.rock);
  for(const x of [pulse,tail])close((x.exported+x.radiated+x.returned+x.stored/7200-x.input)/pulse.input,0,1e-10);
  assert.throws(()=>airColumn(245,{rockShare:1.1}),RangeError);
  assert.throws(()=>airColumn(245,{humidity:.5}),RangeError);
});
test('a visible photon is transmitted, scattered or absorbed once',()=>{
  for(const x of [screen(0,0),screen(.005,.01),screen(1,2)]) {
    assert.ok(x.dry+x.wet+x.through<=1+1e-12);
    assert.ok(x.through>=0&&x.dry>=0&&x.wet>=0);
  }
  const source={lake:1,beam:.5,hot:.1,shaft:1,lumens:3};
  close(illumination(source,{through:1,redirect:0}),1.6);
  close(illumination(source,{through:0,redirect:.5},0),.1);
  close(illumination(source,{through:0,redirect:.5}),2.1);
});
test('a flash of scattered light breaks a continuous night',()=>{
  const f={p:{s:{threshold:.1}},year:3,bins:3,dt:1,
    night:[-1.5,-.5,.5].map(l=>({l,r:l+1,lake:.04,beam:0,hot:0,lumens:1,shaft:0}))};
  const q=night(f,[0,.2,0].map(redirect=>({through:.5,redirect})));
  close(q.days.scatter*86400,1);
  close(q.days.clear*86400,3);
  close(q.days.screen*86400,3);
  const spans=sensitivity(f,[0,.2,0].map(redirect=>({through:.5,redirect})));
  close(spans[0],q.days.screen);
  close(spans.at(-1),q.days.scatter);
  for(let i=1;i<spans.length;i++)assert.ok(spans[i]<=spans[i-1]);
});
test('live short cycle agrees with the input power inventory',async()=>{
  const {record}=await import('../src/landscape/column/source.mjs');
  const {experiment}=await import('../src/landscape/column/study.mjs');
  const f=record({yearDays:1,periodHr:8,distance:900});
  const total=a=>a.reduce((s,v)=>s+v*f.dt,0);
  close(total(f.radiation)/(f.audit.plumeLight+f.audit.emission),1);
  close(total(f.exhaust),f.audit.exhaust,1e-8*Math.max(1,f.audit.exhaust));
  const q=experiment(f);
  assert.ok(q.budget.residual<1e-8&&q.light.days.clear<=f.winter.longest/86400+1e-9);
});
test('both archived sites reproduce clear nights and close three ledgers',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'-audit.json',import.meta.url))).runs;
  const runs=read('column'),prior=read('climate');
  for(const [name,base] of [['harbor','FmonthsDeep'],['coast','coast']]) {
    const {site,results}=runs[name];
    const row=prior[base].rows.find(q=>q.distance===site.distance);
    close(results.reference.light.days.clear*86400,row.dark.longest,.01);
    close(results.reference.light.low.clear,row.minimum,1e-6);
    close(results.reference.climate.minF,results.highLift.climate.minF);
    close(results.reference.climate.minF,results.lowLift.climate.minF);
    for(const x of Object.values(results)) {
      assert.ok(x.light.days.screen>=x.light.days.clear-1e-8);
      assert.ok(x.light.days.screen>=x.light.days.scatter-1e-8);
      assert.ok(x.budget.residual<1e-8&&x.budget.rockResidual<1e-8&&x.budget.waterResidual<1e-8);
      assert.ok(x.climate.climateResidual<1e-7&&x.budget.parcelError<1e-9);
    }
  }
});
