import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configure } from '../src/landscape/climate/parameters.mjs';
import { geometry,illuminate } from '../src/landscape/climate/forcing.mjs';
import { mixer,seaFlux,iceEnergy,freezing,columnModel } from '../src/landscape/climate/balance.mjs';
import { study,matches } from '../src/landscape/climate/study.mjs';
import { sigma } from '../src/origins/atmosphere.mjs';
import { day } from '../src/landscape/season/clocks.mjs';

const archive=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'-audit.json',import.meta.url))).runs;
const runs=archive('climate'),season=archive('season');
const sample=(name,mi=900)=>runs[name].rows.find(q=>q.distance===mi);
function close(a,b,tol) {
  assert.ok(Math.abs(a-b)<=tol,`${a} differs from ${b} by more than ${tol}`);
}

test('the climate uses the seasonal star clock and validated physical settings',()=>{
  for(const x of [{periodHr:24,yearDays:1},{extra:50},{radiusKm:5},{diffusion:-1},
    {emissivity:0},{sea:100},{cycles:1.5},{depth:NaN},{bad:4}])assert.throws(()=>configure(x),RangeError);
  for(const type of 'MKGF') {
    const p=configure({type,extra:777});
    assert.ok(p.distances.includes(777));
    assert.ok(p.distances[0]*1609.344>=3e3*p.s.radiusKm);
  }
});

test('starlight is the integral over each annulus and deposited heat is normalized',()=>{
  const g=geometry(configure());
  const flux=new Float64Array(g.n);
  const sum=a=>a.reduce((v,f,i)=>v+f*g.area[i],0);
  illuminate(g,-10,1,flux);
  assert.equal(sum(flux),0);
  close(sum(g.deposition),1,1e-12);
  const h=1.5e6;
  illuminate(g,h,1,flux);
  close(sum(flux),.5*h*(1/Math.hypot(h,g.edge[0])-1/Math.hypot(h,g.edge.at(-1))),1e-12);
});

test('implicit atmospheric transport conserves heat on unequal areas and smooths a spike',()=>{
  const g=geometry(configure()),a=new Float64Array(g.n).fill(255);
  const sum=()=>a.reduce((v,t,i)=>v+t*g.area[i],0);
  const mix=mixer(g,1.1e7,.5,7200);
  mix(a);
  for(const v of a)close(v,255,1e-9);
  a[4]=355;
  const initial=sum();
  mix(a);
  close(sum()/initial,1,1e-12);
  assert.ok(a[3]>255 && a[5]>255 && a[4]<355);
  const saved=a.slice();
  mixer(g,1.1e7,0,7200)(a);
  assert.deepEqual(a,saved);
});

test('a frozen column conducts through its lid and starts melting at the freezing point',()=>{
  const ice=seaFlux(-iceEnergy,2e8,250,0,.5,.61*sigma);
  assert.ok(ice.skin<freezing && ice.net<0);
  close(ice.net,-2.2*(freezing-ice.skin),1e-5);
  const melt=seaFlux(-iceEnergy,2e8,300,800,.5,.61*sigma);
  assert.equal(melt.skin,freezing);
  assert.ok(melt.net>0);
});

test('uniform dry equilibrium remains stationary without a basin source',()=>{
  const p=configure({sea:0,geothermal:0}),g=geometry(p);
  const incident=new Float64Array(g.n).fill(.61*sigma*288**4/.69);
  const c=columnModel(p.c,g,{dt:3600,bins:1,incident,basinHeat:[0]});
  c.temp.fill(288);
  c.cycle();
  for(const t of c.temp)close(t,288,1e-8);
});

test('live one-day year and displayed temperatures match the reference',()=>{
  const s=study({yearDays:1,periodHr:8},true);
  const q=s.rows.find(v=>v.distance===900);
  close(q.min,sample('shortYear').min,1e-6);
  close(q.dark.longest,sample('shortYear').dark.longest,1e-5);
  close(q.series[0].day,-.5,1e-10);
  close(q.series.at(-1).day,.5,1e-10);
  close(Math.max(...q.series.map(v=>v.top)),q.max,1e-6);
});

test('winter optics reproduce the original 500 and 1000 mile experiments',()=>{
  for(const key of ['winter','distant']) {
    const r=season[key],q=sample('coast',r.s.distanceMi);
    close(q.minimum,r.summary.winter.minimum,1e-9);
    close(q.dark.longest,r.summary.winter.longest,1e-4);
  }
  assert.equal(sample('coast',500).darkLow,null);
});

test('ocean storage moderates land extremes without moving the horizon',()=>{
  const sites=['inland','shelf','coast','deep'].map(k=>sample(k));
  for(let i=1;i<sites.length;i++) {
    const x=sites[i-1],y=sites[i];
    assert.ok(x.min<y.min && x.max>y.max);
    close(x.dark.longest,y.dark.longest,1e-6);
  }
  assert.ok(sample('coast').min<sample('coast').darkLow);
  assert.ok(sample('coast').min>sample('noCapture').min);
});

test('the seasonal and annual screens reject drift and are consistent at double resolution',()=>{
  for(const key of ['coast','deep','inland','F']) {
    const fine=key==='F'?'Ffine':key+'Fine';
    const mi=key==='F'?1061:900;
    const a=sample(key,mi),b=sample(fine,mi);
    close(a.min,b.min,.5);close(a.max,b.max,.5);
    close(a.dark.longest,b.dark.longest,1800);
    const fits=k=>runs[k].rows.filter(q=>matches(q)).map(q=>q.distance);
    assert.deepEqual(fits(key),fits(fine));
  }
  const favorable=sample('F',1061);
  assert.ok(matches(favorable) && matches(sample('deep')));
  assert.ok(!matches({...favorable,iceDelta:.2}) && !matches({...favorable,boiled:true}));
  assert.ok(!matches(sample('coast')) && matches(sample('coast'),30,-10,104));
});

test('the annual minimum follows sunrise and deeper mixing can keep a long winter ice free',()=>{
  for(const [key,mi] of [['coast',900],['F',1061],['FmonthsDeep',1061]]) {
    const q=sample(key,mi);
    assert.ok(q.coldTime>runs[key].winter.end && q.min<q.darkLow);
  }
  const shallow=sample('Fmonths',1061),deep=sample('FmonthsDeep',1061);
  close(deep.dark.longest/day,146,.05);
  close(shallow.dark.longest,deep.dark.longest,1e-6);
  assert.ok(shallow.ice>.9 && deep.ice===0 && deep.min>freezing);
});

test('audited cases close the energy budget and keep darkness within the burial',()=>{
  for(const s of Object.values(runs)) {
    assert.ok(s.budget.residual<1e-7 && s.basin.error<1e-7);
    for(const q of s.rows) {
      assert.ok(q.min<=q.mean && q.mean<=q.max && q.dark.longest<=s.winter.longest+1e-3);
      assert.ok(q.darkLow===null || (q.darkLow>=q.min-1e-8 && q.darkLow<=q.max+1e-8));
    }
  }
  assert.ok(sample('extreme').dark.longest>639*day);
});
