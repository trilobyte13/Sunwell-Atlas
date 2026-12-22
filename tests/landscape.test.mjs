import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {random} from '../src/origins/region.mjs';
import {columns,rock} from '../src/origins/evolution/columns.mjs';
import {province} from '../src/origins/evolution/province.mjs';
import {drainage} from '../src/origins/drainage.mjs';
import {routeSediment} from '../src/landscape/rivers.mjs';
import {terrainState,move,excavate,audit} from '../src/landscape/rock.mjs';
import {mobility,spread} from '../src/landscape/spreading.mjs';
import {mobileMelt,redistribute} from '../src/landscape/lava.mjs';
import {fractureNetwork} from '../src/landscape/fractures.mjs';
import {validate,simulation,comparison} from '../src/landscape/survey.mjs';
import {chainSites,transect} from '../src/landscape/chain.mjs';

const sum=x=>x.reduce((a,b)=>a+b,0);
const near=(a,b,e=1e-9)=>assert(Math.abs(a-b)<=e*Math.max(1,Math.abs(b)),a+' vs '+b);
const s={width:7,height:7,dx:16093.44,miles:70,viscosity:3e20,runoff:1};
const center=24;

test('priority flood emits each receiver before its tributaries, including the old heap regression',()=>{
  for(let seed=1;seed<32;seed++) {
    const z=Array.from({length:49},(_,i)=>i<7||i>=42||i%7===0||i%7===6?-1:1+Math.floor(random(seed,i,0)*20));
    const {land,down}=drainage(z,7);
    assert.equal(land.length,25);
    for(const [i,k] of land.entries()) assert(land.indexOf(down[k])<i);
  }
});

test('motion preserves each lithology and uses the sediment store first',()=>{
  const c=columns(2),g=terrainState(2);
  c.basalt[0]=g.solid.mafic[0]=10*rock.basalt;
  c.light[0]=g.sediment.felsic[0]=2*rock.light;
  near(excavate(g,0,g.sediment,1,3),3);
  near(g.sediment.felsic[1],c.light[0]);
  near(g.solid.mafic[0],9*rock.basalt);
  move(g.sediment,1,g.solid,0,1);
  audit(g,c);
  g.solid.mafic[1]=1;
  assert.throws(()=>audit(g,c),/budget/);
});

test('spreading requires thick hot rock and a gradient, without edge leaks',()=>{
  for(const i of [center,0]) {
    const g=terrainState(49), c=columns(49);
    g.solid.mafic[i]=c.basalt[i]=35000*rock.basalt;
    c.heat[i]=1e14;
    spread(s,g,c,1);
    assert.equal(g.flowVolume,0);
    g.bed[i]=500;
    const other=structuredClone(g);
    spread(s,g,c,1);
    spread(s,other,c,1,true);
    assert(g.flowVolume>other.flowVolume && other.flowVolume>0);
    assert(g.bed[i]<500 && g.bed[i]>=0);
    if(!i) assert.equal(g.solid.mafic[6],0);
    audit(g,c);audit(other,c);
  }
  assert.equal(mobility(15000,1e15,s.viscosity),0);
  assert.equal(mobility(30000,0,s.viscosity),0);
});

test('river transport moves finite bedrock into channels and marine fans without creating sediment',()=>{
  const g=terrainState(49),c=columns(49);
  g.bed.fill(-200);
  for(const i of [23,24,25]) {
    g.bed[i]=500;
    c.basalt[i]=g.solid.mafic[i]=rock.basalt*600;
  }
  routeSediment({...s,runoff:0},g,5);
  assert.equal(g.riverVolume,0);
  routeSediment(s,g,0.2);
  assert(g.marineVolume>0 && g.riverVolume>=g.marineVolume);
  near(sum(g.sediment.mafic)/rock.basalt,g.riverVolume);
  assert(g.sediment.mafic.filter(v=>v>0).length>3);
  audit(g,c);
});

test('mobile melt moves downhill once and quenches at the sea. Submerged rock stays put',()=>{
  const g=terrainState(49),c=columns(49);
  g.bed.fill(-10);g.bed[center]=100;
  g.solid.mafic.fill(rock.basalt*40);
  c.basalt.set(g.solid.mafic);
  const sample={radius:100,read:()=>({maxMelt:20,deepest:20})};
  redistribute(s,g,{x:0,y:0},sample);
  near(g.lavaVolume,20);
  near(g.solid.mafic[center]/rock.basalt,20);
  near(sum(g.meltMoved),20);
  audit(g,c);
  assert.equal(mobileMelt({maxMelt:3,deepest:10}),0);
  g.bed.fill(100);
  redistribute(s,g,{x:0,y:0},sample);
  near(g.lavaVolume,20);
});

test('fracture memory changes pathways but preserves supply and repeatability',()=>{
  const cfg=validate({width:96});
  const old={x:0,y:0,id:0,start:0},now={x:50,y:25,id:1,start:2};
  const supply=fractureNetwork(cfg);
  supply(old);
  const a=supply(now),b=fractureNetwork(cfg)(now);
  assert.notDeepEqual(a,b);near(sum(a),sum(b));
  assert.deepEqual(b,fractureNetwork(cfg)(now));
  assert.throws(()=>supply(old),RangeError);
});

test('no light and no runoff isolate the spreading branch and replay deterministic stages',()=>{
  const opts={width:48,runoff:0,absorption:0,fields:true};
  const t=comparison(opts);
  assert.equal(t.stages.length,6);
  assert.deepEqual(t.stages[1].map.bed,t.stages[2].map.bed);
  assert.deepEqual(t.stages[2].map.bed,t.stages[3].map.bed);
  assert.equal(t.stages[3].movedKm3,0);
  assert.deepEqual(simulation(opts,[1]).stages[0].map.bed,t.stages[1].map.bed);
  for(const v of t.stages) assert(v.massError<1e-9 && v.waterError<1e-9);
  assert.throws(()=>simulation(opts,[3,4]),RangeError);
});

test('stage zero agrees with the published cooled province',()=>{
  const old=province({width:96});
  const fresh=simulation({width:96},[0]).stages[0];
  near(old.landMi2,fresh.land);
  near(old.high,fresh.high);
  near(old.shape.compactness,fresh.shape.compactness);
});

test('chain samples the five source locations on a continuous axial section',()=>{
  const sites=chainSites(150);
  assert.deepEqual(sites.map(x=>x.x),[-300,-150,0,150,300]);
  assert.throws(()=>chainSites(500),RangeError);
  const cfg=validate({width:48});
  const bed=new Float32Array(cfg.width*cfg.height).fill(10);
  const t=transect(cfg,bed,150);
  assert.equal(t.raisedShare,1);
  assert.equal(t.exposedShare,1);
  assert.equal(t.profile.at(-1).x,300);
});

test('archived reference maps, matched histories and ridge calculations are consistent',()=>{
  const load=name=>readFileSync(new URL('../'+name,import.meta.url));
  const previews=JSON.parse(gunzipSync(load('src/landscape/reference.json.gz')));
  const data=JSON.parse(load('docs/landscape-audit.json'));
  for(const r of data.regions) {
    assert.equal(r.stages.length,6);
    if(r.width!==192 || r.refine!==1) continue;
    const sample=previews['survey'+r.seed];
    if(sample) for(const v of r.stages) {
      near(sample.stages[v.stage].high,v.high);
      near(sample.stages[v.stage].land,v.land);
      near(sample.stages[v.stage].erodedKm3,v.erodedKm3);
    }
  }
  for(const r of data.chains.filter(r=>r.width===192)) {
    const sample=previews['chain'+r.spacing];
    near(sample.trials[1].axis.least,r.trials[1].minimum);
    assert.equal(r.trials[1].minimum>1000,r.spacing<300);
  }
});
