import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog,settings,presets,illumination,limits,pairBand,distributeHeat,diffusionKm} from '../src/landscape/rift/forcing.mjs';
import {advect,plate,checkPlate,deform,initialM} from '../src/landscape/rift/plate.mjs';
import {runRift} from '../src/landscape/rift/model.mjs';
import {terrainState,thickness} from '../src/landscape/rock.mjs';
import {spread} from '../src/landscape/spreading.mjs';
import {simulation} from '../src/landscape/survey.mjs';
import {columns,rock} from '../src/origins/evolution/columns.mjs';
import {directLight} from '../src/origins/evolution/stellar.mjs';

const near=(a,b,tolerance=1e-9)=>assert(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)),a+' vs '+b);
const sum=a=>a.reduce((x,y)=>x+y,0);
const s=settings({width:192});
const ref=JSON.parse(readFileSync(new URL('../docs/rift-audit.json',import.meta.url))).results;

test('three simultaneous sources obey a bound on live separation independent of resolution',()=>{
  for(const spacing of [300,450,900,1500]) {
    const a=catalog(settings({width:192,spacing})), b=catalog(settings({width:768,spacing}));
    assert.deepEqual(a.waves,b.waves);
    assert(a.minimum>=0.8*spacing);
    assert.equal(a.waves.length,7);
    for(const [j,sites] of a.waves.entries()) {
      assert.equal(sites.length,3);
      assert(sites.every(q=>q.start===5*j));
    }
  }
  for(const opt of [{rate:13},{spacing:1510},{share:-0.5},{seed:NaN},{type:'toString'},{width:193}])
    assert.throws(()=>settings(opt),RangeError);
  assert.throws(()=>simulation({width:48},[0],null,{sites:catalog(s).waves[0]}),/non-overlapping/);
});

test('migrating older wells preserves the active locations and light field',()=>{
  const a=catalog(s), b=catalog({...s,history:'staggered'});
  assert.notDeepEqual(a.waves[0],b.waves[0]);
  assert.deepEqual(a.waves.at(-1),b.waves.at(-1));
  for(const v of b.waves) assert(v[1].x-v[0].x>=0.8*s.spacing);
});

test('pair distances invert irradiance and illumination adds absorbed power before temperature',()=>{
  for(const type of Object.keys(presets)) {
    const a=settings({type,altitude:200});
    const band=pairBand(a,type);
    for(const [k,flux] of [['hot',limits[1]],['cold',limits[0]],['steam',limits[2]]]) {
      const value=2*directLight(presets[type],band[k]/2,a.altitude).wattsM2*a.absorption*a.duty;
      if(band[k]) near(value,flux);
      else assert(value<=flux);
    }
  }
  const pt={x:10,y:10}, flux=illumination(s,[pt,pt]);
  near(flux[(s.height/2)*s.width+s.width/2],2*directLight(presets.M,0,90).wattsM2*0.65*0.5);
  assert.equal(sum(illumination(s,[])),0);
  near(diffusionKm(100000),1.77645,0.0001);
  assert.throws(()=>diffusionKm(-1),RangeError);
});

test('lateral redistribution broadens with age at constant total heat even near a boundary',()=>{
  const fields=[0.5,10].map(age=>{
    const a=new Float64Array(s.width*s.height);
    distributeHeat(s,a,[{x:0,y:0},{x:1530,y:0}],1e15,age);
    near(sum(a),1e15);
    return a;
  });
  assert(Math.max(...fields[1])<Math.max(...fields[0]));
});

test('one split donor moves rock, sediment and age moments exactly once',()=>{
  const grid={width:2,height:5}, g=terrainState(10);
  const p={old:new Float64Array(10),fresh:new Float64Array(10),birth:new Float64Array(10),velocity:new Float64Array(10)};
  const arrays=[p.old,p.fresh,p.birth,g.sediment.mafic,g.solid.felsic];
  for(const a of arrays) a[4]=100;
  p.velocity.set([-0.3,0,-0.2,0,0.4,0,0.3,0]);
  advect(grid,p,g);
  for(const a of arrays) assert.deepEqual([...a],[0,0,20,0,40,0,40,0,0,0]);
});

test('cold plate stays intact, imposed extension conserves the old sheet and cannot borrow melt',()=>{
  const a=settings({width:768,rate:12});
  const n=a.width*a.height, g=terrainState(n),c=columns(n),p=plate(a,()=>0);
  assert.throws(()=>deform(a,p,g,c,c.heat,0,1,0),/time step/);
  deform(a,p,g,c,c.heat,0,0.5,0);
  assert(p.old.every(x=>x===initialM));
  c.heat.fill(1e14);
  deform(a,p,g,c,c.heat,0.5,0.5,5);
  near(sum(p.fresh),5);near(sum(p.birth),3.75);
  assert(p.old.some(x=>x<initialM) && p.old.some(x=>x>initialM));
  near(sum(p.shape),0);
  checkPlate(p,1);
  p.old[5]=-1;
  assert.throws(()=>checkPlate(p,1),/Invalid/);
});

test('a four-face export cannot drain the 16 km brittle lid',()=>{
  const g=terrainState(9),c=columns(9);
  g.bed[4]=1e7; c.heat[4]=1e14;
  g.solid.mafic[4]=16100*rock.basalt;
  spread({...s,width:3},g,c,1,true,true);
  assert(g.flowVolume>0 && thickness(g.solid,4)>=16000-1e-9);
});

test('quick replay agrees with audit, resolves cooling and conserves each lithology',()=>{
  const result=runRift({width:192,fields:true});
  const saved=ref.find(r=>r.s.width===192);
  assert.deepEqual(result.waves,catalog(s).waves);
  for(const [i,row] of result.active.entries()) {
    near(row.high,saved.active[i].high);near(row.erodedKm3,saved.active[i].erodedKm3);
    near(row.meanOpeningKm,saved.active[i].meanOpeningKm);
    const later=result.cooled[i];
    near(row.newKm3,later.newKm3);
    assert(later.maxOffsetM<=row.maxOffsetM);
    assert.equal(later.mild,null);
    assert.equal(later.time-row.time,60);
    assert.deepEqual(row.map.fresh,later.map.fresh);
    for(let k=0;k<row.map.age.length;k++) {
      if(row.map.age[k]>=0) near(later.map.age[k]-row.map.age[k],60,1e-6);
    }
  }
  assert(result.active[3].minimumOpeningKm>result.active[1].minimumOpeningKm);
  assert.equal(result.active[2].newKm3,0);
});

test('zero rate, zero transport and zero runoff isolate their own effects',()=>{
  const r=runRift({width:192,share:0,rate:0,runoff:0,fields:true});
  for(const a of r.active) {
    assert.deepEqual(a.map.bed,r.active[0].map.bed);
    assert.equal(a.meanOpeningKm+a.newKm3+a.erodedKm3,0);
  }
});

test('resolution and budget checks across all archived runs',()=>{
  for(const r of ref) {
    for(const a of [...r.active,...r.cooled]) {
      assert(Math.max(a.massError,a.heatError,a.plateError,a.waterError)<1e-9);
      assert(a.newKm3<=a.availableKm3 && a.minimumOpeningKm<=a.meanOpeningKm);
    }
    if(r.s.width===768) {
      const base=ref.find(v=>v.s.seed===r.s.seed && v.s.width===384);
      for(const [i,a] of r.active.entries()) {
        near(a.land,base.active[i].land,0.05);
        near(a.erodedKm3,base.active[i].erodedKm3,0.05);
        near(a.newKm3,base.active[i].newKm3,0.05);
      }
    }
  }
});
