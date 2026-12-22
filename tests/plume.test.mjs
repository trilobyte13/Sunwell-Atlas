import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {absorbed,capacity,route,plumeYear} from '../src/landscape/climate/plume.mjs';
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);

test('thermal absorption has transparent and opaque limits and converges in angle',()=>{
  assert.equal(absorbed(0),0);
  assert.equal(absorbed(100),1);
  close(absorbed(.1),absorbed(.1,4096),.00001);
  assert.ok(absorbed(.03)<absorbed(.1)&&absorbed(.1)<absorbed(.3));
  assert.throws(()=>absorbed(-1),RangeError);
});

test('the outflow can export only absorbed power up to its enthalpy capacity',()=>{
  close(capacity(245,20),2*capacity(245,10),1);
  close(capacity(245,20,100),capacity(245,40,50),1);
  assert.equal(capacity(150,0),0);
  assert.deepEqual(route(100,15,.2),{exported:15,local:5,unabsorbed:80});
  assert.deepEqual(route(100,90,.2),{exported:20,local:0,unabsorbed:80});
  assert.throws(()=>route(100,90,1.2),RangeError);
});

test('a partial-bin winter is weighted by duration and the input is unchanged',()=>{
  const f={dt:1,bins:2,year:2,basinHeat:[10,30],winter:{begin:-.25,end:.75,longest:1}};
  const a=plumeYear(f,245,{speed:0});
  close(a.stats.winterW,25,1e-9);
  assert.equal(a.stats.winterShare,0);
  close(a.stats.localJ+a.stats.unabsorbedJ,40,1e-9);
  assert.deepEqual(f.basinHeat,[10,30]);
});

test('replays reproduce both archived sites and keep the heat budget closed',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../docs/'+name+'-audit.json',import.meta.url))).runs;
  const runs=read('plume'),old=read('climate');
  for(const [key,baseline] of [['harbor','FmonthsDeep'],['coast','coast']]) {
    const {mi,results:r}=runs[key],q=old[baseline].rows.find(x=>x.distance===mi);
    close(r.reference.minF,1.8*q.min-459.67,1e-5);
    close(r.reference.maxF,1.8*q.max-459.67,1e-5);
    close(r.reference.iceM,q.ice,1e-5);
    for(const v of Object.values(r)) {
      assert.ok(v.climateResidual<1e-7);
      if(v.fraction!==undefined) {
        assert.ok(v.residual<1e-9);
        assert.ok(v.winterShare<=v.fraction+1e-10);
      }
    }
    assert.ok(r.strong.winterShare>=r.middle.winterShare && r.middle.winterShare>=r.slow.winterShare);
  }
});
