// Run this optional check with node verify.cjs, without third-party packages.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const source = fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
const engine = source.split('<script id="engine">')[1].split("</script>")[0];
const C = Function(engine+"\nreturn AtlasCore()")();
// Keep the fixed-template benchmarks from the first release.
const config = (changes={}) => ({...C.initial,evolve:false,spacing:150,seed:"7722",mix:1,...changes});
const moving = (changes={}) => ({...C.initial,...changes});
function near(actual,target,tolerance=1e-6){
  assert(Number.isFinite(actual) && Math.abs(actual-target)<tolerance,actual+" vs "+target);
}
const big = C.world(config({count:C.MAX}));
const loc = new Set();
for(const c of big) {
  const key = C.code(c.q,c.r);
  assert(!loc.has(key));
  assert.equal(C.closest(c.x,c.y),key);
  if (c.id) assert([[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]].some(([q,r])=>loc.has(C.code(c.q+q,c.r+r))));
  loc.add(key);
}
for(const n of [1,2,7,13,19,20,37,59,61,127,318,2048,4096]) {
  const small = C.world(config({count:n}));
  assert.equal(small.length,n);
  assert.deepEqual(small,big.slice(0,n));
}
assert.notDeepEqual(C.world(config({seed:'another seed'})),big.slice(0,19));
const check = C.simulate(config({count:7,active:100,absent:0,spacing:100,edits:{0:{kind:"dormant"}}}));
near(check.rows[0].center-273.15,11.6191,.01);
const five = C.simulate(config({count:7,active:100,absent:0,spacing:100,edits:{0:{kind:"dormant"},1:{kind:"absent"}}}));
near(five.rows[0].center-273.15,-8.26,.04);
assert.equal(five.stats.active,5);
// A site surrounded by hot stars can melt outside any caldera.
const closeRing = {count:7,active:100,absent:0,spacing:10,edits:{0:{kind:'dormant'}},rise:1,vent:50};
const molten=C.simulate(config({...closeRing,redD:3.5})).rows[0];
assert(molten.center>1500 && !molten.inCaldera);
assert(C.simulate(config({...closeRing,redD:4})).rows[0].inCaldera);
for(const hot of [0,100]){
  const s = config({count:1,active:100,hot,absent:0});
  const star = C.world(s)[0];
  const [r1,r2] = hot ? [520.55,2186.18] : [20.89,87.73];
  const src=C.sources([star],s,6000);
  near(C.point(r1/s.spacing,0,src,s).k,333.15,.06);
  near(C.point(r2/s.spacing,0,src,s).k,173.15,.06);
  const raw = {...s,wind:0,vent:0,green:0};
  const bare=C.sources([star],raw,6000);
  for(const r of [star.a*1.8,star.h,star.h*3]){
    const expected=.7*star.t**4*star.d**2*star.h/(4*Math.PI*r*(r*r+star.h**2));
    near(C.point(r/s.spacing,0,bare,raw).k,expected**.25,.005);
  }
}
for(const green of [0,50,100,120]){
  for(const t of [0,100,180,198.21,235,270.25,287.9,288,300,400])near(C.thermal(C.outgoing(t,green),green),t,.002);
}
const dark=C.simulate(config({count:13,active:0,absent:100}));
assert.equal(dark.stats.warm,0);
assert.equal(dark.stats.frost,dark.stats.samples);
assert.equal(dark.routes.paths.length,0);
assert(dark.T.every(t=>t===0));
const sample=C.simulate(config());
assert.equal(sample.stats.active,9);
assert.equal(sample.routes.pop,9);
assert.equal(sample.routes.paths.length,8);
assert.equal(sample.stats.samples,sample.rows.reduce((a,b)=>a+b.n,0));
near(sample.stats.area,19*150**2*Math.sqrt(3)/2);
for(const p of sample.routes.paths){
  assert(C.mild(sample.T[p[0]])&&C.mild(sample.T[p.at(-1)]));
  for(const i of p)assert(sample.owner[i]>=0&&C.broad(sample.T[i]));
}
const blocked = new Uint8Array(25),temp=new Float32Array(25).fill(280);
blocked[6]=blocked[12]=2;
assert.equal(C.corridors(temp,blocked,5,1).paths.length,0);
const large = C.simulate(config({count:C.MAX,active:100,absent:0,res:512,spacing:1000,hot:3}));
assert.equal(large.cells.length,C.MAX);
assert(large.n**2*large.stats.active<=C.LIMIT);
assert(large.T.every(Number.isFinite));
assert(Number.isFinite(large.stats.samples)&&large.stats.samples>0);
console.log("Verified 1–4096 hex geometry, seed stability, direct and shared heat, airless limit, route connectivity, and workload cap.");
console.log("Fixed red dwarf sample:", sample.stats);
console.log("4096 active wells:",large.n,"samples per side.");

near(C.birthOdds.reduce((x,y)=>x+y),1);
const births=C.classes.map(()=>0);
for(let gen=1;gen<=50000;gen++)births[C.classes.indexOf(C.drawType(C.initial,"demo",gen))]++;
C.birthOdds.forEach((v,i)=>near(births[i]/50000,v,.006));
for(const [i,kind] of C.classes.entries()){
  const s=moving({count:1,active:100,absent:0,mix:2+i,edits:{0:{kind,year:0,age:0}}});
  const life=s[kind+'Life'],at=C.well(s,0,0,0);
  assert.equal(at(0).kind,kind);
  assert(at(0).uplift<.001 && at(life*.005).ventPulse>.99);
  assert.equal(at(life*.01).ventPulse,0);
  assert.equal(at(-1).phase,'Dormancy');
  const stages=C.cuts.slice(0,5).map(t=>at(Math.round(t*life)).phase);
  assert.deepEqual(stages,C.stages);
  assert(at(life/2).gain<at(Math.round(life*.96)).gain);
  assert(at(life-1).gain<.001);
  assert.equal(at(life).phase,'Dormancy');
  const next=at(life).end;
  assert.equal(at(next).phase,"Formation");
  assert.equal(at(next).age,0);
  for(const year of [0,-2500000,8500000,-5000000,next,0])
    assert.deepEqual(at(year),C.well(s,0,0,0)(year));
  for(const t of [0,life*.5,.97*life,life]){
    const m=C.simulate({...s,year:Math.round(t),res:128});
    const k=64*128+101;
    near(m.T[k],C.point(m.x0+101*m.step,m.y0+64*m.step,C.sources(m.cells,s,10000),s).k,.001);
  }
}
const evolving=C.world(moving({count:100,year:-935000}));
assert.deepEqual(evolving.slice(0,19),C.world(moving({year:-935000})));
const now=C.simulate(C.initial);
assert.equal(now.cells[0].kind,'orange');
assert.equal(now.cells[0].phase,'Decline');
assert.equal(now.stats.groups,1);
assert.equal(now.archive,null);
const death=now.cells[0].end;
assert.equal(death,2819);
const ep=moving({year:death});
const later=C.simulate(ep,true);
assert.equal(later.stats.groups,9);
assert.equal(later.cells[0].phase,'Dormancy');
const a=later.archive;
assert(a.pastOnly>0 && a.current>0);
assert(a.work*a.n*a.n<=C.LIMIT);
assert.equal(a.pastOnly,later.rows.reduce((sum,row)=>sum+row.pastOnly,0));
// Compare individual records with independent climate calculations at every survey date.
const points=[.35,.52,.65,.7,.82].map(f=>Math.floor(a.n*f)+Math.floor(.5*a.n)*a.n);
const trace=points.map(()=>({hits:0,last:0,now:0}));
for(let j=0;j<=a.steps;j++){
  const date=j===a.steps?ep.year:ep.year-ep.lookback+Math.floor((j+.5)*a.dt);
  const stars=C.sources(C.world({...ep,year:date}),ep,10000);
  points.forEach((p,i)=>{
    const k=C.point(a.x0+p%a.n*a.step,a.y0+Math.floor(p/a.n)*a.step,stars,ep).k;
    if(!C.mild(k))return;
    if(j===a.steps)trace[i].now=1;
    else {trace[i].hits++;trace[i].last=j+1}
  });
}
points.forEach((p,i)=>assert.deepEqual(trace[i],{hits:a.hits[p],last:a.last[p],now:a.now[p]}));
assert(trace.some(t=>t.hits));
const voidWorld=C.simulate(moving({count:1,absent:100,active:0}),true);
assert.equal(voidWorld.archive.pastOnly+voidWorld.archive.current,0);
const maxSurvey=C.simulate(moving({count:C.MAX,active:100,absent:0}),true).archive;
assert(maxSurvey.work*maxSurvey.n**2<=C.LIMIT);
console.log("Verified birth frequencies, four lifecycles, replay, history sampling, and large surveys.");

// Fixed low coastal inlet, enclosed bowl and a spill pass of known height.
const basinN=9;
const bed=new Float32Array(81).fill(20),inside=new Int16Array(81).fill(-1);
for(let i=1;i<=7;i++)for(let j=1;j<=7;j++)inside[i*basinN+j]=0;
bed[37]=-8;bed[38]=-5;bed[39]=10;bed[40]=-10;bed[41]=-5;
const bowl=(level,fill)=>C.flood(bed,inside,basinN,level,fill);
const lake=bowl(0,50);
assert.equal(lake.water[38],1);
assert.equal(lake.depth[38],5);
assert.equal(lake.water[40],2);
assert.equal(lake.depth[40],10);
assert.equal(lake.depth[40]+bed[40],lake.depth[41]+bed[41]);
assert.equal(bowl(0,100).depth[40],20);
assert.equal(bowl(0,0).water[40],0);
assert.equal(bowl(12,0).water[40],1);
assert.equal(bowl(12,0).depth[40],22);
assert.equal(C.cover(274,2,30,0,.09),2);
assert.equal(C.cover(255,2,1000,0,.09),4);
assert.equal(C.cover(255,1,100,0,.09),5);
assert.equal(C.cover(255,2,1000,0,0),6);
assert.equal(C.cover(374,1,1000,0,.1),8);
near(C.cooled(288,{z:[2000],depth:[0]},0,{sea:0}),275);
const coast=moving({terrain:true,sea:-400,lookback:1000000});
const shore=C.simulate(coast,true),g=shore.geo;
assert(shore.stats.sea>0 && shore.stats.lake>0 && shore.stats.under>0);
assert(shore.stats.old>0 && shore.stats.mild>0);
assert.equal(shore.stats.wet,shore.stats.sea+shore.stats.lake+shore.stats.steam);
assert(shore.archive.underwater>0 && shore.archive.underwater<=shore.archive.pastOnly);
assert.equal(shore.archive.underwater,shore.rows.reduce((n,r)=>n+r.drowned,0));
for(const route of shore.routes.paths)for(const k of route)assert(!g.water[k]);
const strata=C.eruptions(coast,shore.cells[0]);
assert(strata.length===6&&strata[0].live);
for(let i=1;i<strata.length;i++)assert(strata[i].death<strata[i-1].birth);
const after=C.simulate({...coast,year:130000});
assert.notDeepEqual(g.z,after.geo.z);
assert.deepEqual(C.simulate(coast).geo.z,g.z);
const seaUp=C.simulate({...coast,sea:600});
assert.deepEqual(seaUp.geo.z,g.z);
for(let k=0;k<g.water.length;k++)if(g.water[k]===1)assert.equal(seaUp.geo.water[k],1);
const flat=C.simulate({...coast,relief:0,sea:20});
assert.equal(flat.stats.wet,flat.stats.samples);
assert.equal(flat.stats.warm,0);
assert.equal(flat.routes.paths.length,0);
const off=C.simulate({...coast,terrain:false});
assert.deepEqual(now.T,off.T);
const full=C.simulate({...coast,count:4096,res:128,year:500000},true);
assert(full.T.every(Number.isFinite)&&full.geo.depth.every(d=>Number.isFinite(d)&&d>=0));
assert(full.archive.work*full.archive.n**2<=C.LIMIT);
console.log('Verified basin spill, flooding, ice, lapse rate, land routes, replay, 4096-hex surveys and drowned sites.',
  shore.archive.underwater,'of',shore.archive.traces,'samples, peak hex',1+shore.rows.findIndex(r=>r.drowned===Math.max(...shore.rows.map(v=>v.drowned))));

const climate={...coast,seasons:true,iceRoad:true};
const summer=C.simulate(climate);
const winter=C.simulate({...climate,date:18});
assert.equal(summer.stats.polarDay,summer.stats.samples);
assert.equal(winter.stats.polarNight,winter.stats.samples);
assert.equal(summer.cycle,winter.cycle);
assert.notDeepEqual(winter.T,summer.T);
assert(summer.stats.productive>0&&summer.stats.seasonalSea>0&&winter.routes.iceLinks>0);
for(const m of [summer,winter]){
  const y=m.cycle;
  assert(y.series.every(k=>Number.isFinite(k)&&k>=0));
  for(let k=0;k<m.T.length;k++){
    assert.equal(m.T[k],y.series[k*24+m.s.date]);
    assert(y.low[k]<=m.T[k]&&y.high[k]>=m.T[k]);
    assert(y.grow[k]<=360&&y.sail[k]+y.frozen[k]<=360);
  }
  for(const p of m.routes.paths)for(const k of p){
    if(m.geo.water[k])assert(C.crossing(y.series,k*24,m.s.date));
    else assert(C.broad(m.T[k]));
  }
  for(const profile of y.calendar.light.slice(1,3))
    near(profile.reduce((sum,h)=>sum+h,0)/24,12);
}
const limited=C.simulate({...climate,date:18,iceRoad:false});
assert.equal(limited.routes.iceLinks,0);
for(const p of limited.routes.paths)assert(p.every(k=>!limited.geo.water[k]));
const equilibrium=C.simulate({...climate,swing:0});
assert.deepEqual(equilibrium.T,shore.T);
assert(equilibrium.cycle.high.every((v,k)=>v===equilibrium.cycle.low[k]));
const split=C.simulate({...climate,seed:'7722',spacing:160,lag:180,cutoff:3,date:0,res:128});
assert(split.stats.polarDay>0&&split.stats.polarNight>0);
// Matched annual heat input. The ocean damps and delays the temperature peak.
const storage=C.storage(climate);
function exampleSurface(depth,temperature){
  const series=new Float32Array(24),base=C.outgoing(temperature,climate.green);
  const slush=C.climate(climate,storage,base,.85*base,0,{water:[depth>0],depth:[depth],z:[climate.sea-depth]},0,series,0);
  const radiated=series.reduce((sum,t)=>sum+C.outgoing(t,climate.green),0)/24;
  near(radiated,base,.025);
  return {amplitude:Math.max(...series)-Math.min(...series),peak:series.indexOf(Math.max(...series)),slush};
}
const ocean=exampleSurface(500,300),dry=exampleSurface(0,300);
assert(ocean.amplitude<dry.amplitude&&ocean.peak>dry.peak);
assert(exampleSurface(500,280).slush!==0);
const direct=config({seasons:true,count:1,active:100,absent:0,vent:0,wind:0,inertia:0,lag:0,cutoff:0});
const starList=C.sources(C.world(direct),direct,1000);
const sampleAt=C.probeClimate(direct,starList,.4,0,null,0,C.storage(direct));
near(sampleAt.series[18],0);
const midpoint=C.point(.4,0,starList,direct).power;
near(sampleAt.series[6],C.thermal(2*midpoint,direct.green),.001);
near(sampleAt.series[0],C.thermal(midpoint,direct.green),.001);
const withVent={...direct,vent:10};
assert(C.probeClimate(withVent,C.sources(C.world(withVent),withVent,1000),.4,0,null,0,C.storage(withVent)).series[18]>0);
const hugeYear=C.simulate({...climate,count:4096,active:100,absent:0,res:512});
assert(hugeYear.cycle.series.every(Number.isFinite));
assert(hugeYear.n**2*hugeYear.stats.active<=C.LIMIT);
console.log("Verified seasonal energy balance, land/ocean lag, daylight, thaw, ice routes, equinox compatibility and 4096 active wells.");

// The stellar sequence uses one reference Sun. Check the conditional mass
// sampler, the low-mass branch and the expanded high-mass branch separately.
{
  assert.deepEqual(C.reference(1,10),{d:10,t:5772});
  for(const [i,kind] of C.classes.entries()){
    const a=C.edges[i],b=C.edges[i+1];
    for(const u of [0,.1,.5,.9,.999999]){
      const mass=C.birthMass(kind,u);
      assert(mass>=a-1e-10&&mass<=b);
      const ref=C.reference(mass,10);
      assert(ref.d>=C.reference(a,10).d-1e-10&&ref.t<=C.reference(b,10).t);
    }
  }
  const solar=age=>C.track('sun',1,age,10,5772,10);
  near(solar(.41).gain,1);
  assert(solar(.978).diameter>100*solar(.41).diameter);
  assert(solar(.978).temperature<solar(.41).temperature);
  assert(solar(.998).diameter<1&&solar(.998).temperature>5772);
  const red=age=>C.track('red',.18,age,1.5,3000,10);
  assert(red(.97).temperature>red(.5).temperature);
  assert(red(.993).diameter<red(.99).diameter);
  const s=moving({localClocks:true,tracks:true,count:C.MAX});
  const batch=C.world(s);
  assert(batch.every(C.validPeriods));
  assert(new Set(batch.map(c=>c.dayHours)).size>240);
  assert(new Set(batch.map(c=>c.orbitDays)).size>2000);
  assert.deepEqual(C.world({...s,count:10}),batch.slice(0,10));
  for(const [hours,days,ok] of [[8,1,true],[7,1,false],[8,0,false],[24,1,false],[256,10,false],
    [256,11,true],[256,2922,true],[257,2922,false],[8,2923,false],[8.5,2,false]]){
    assert.equal(C.validPeriods({dayHours:hours,orbitDays:days}),ok);
  }
  // Equinox must light half of a rotation, even for an odd number of hours.
  for(const dayHours of [8,9,12,24,25,256]){
    const a=C.schedule({...s,swing:0},{dayHours,orbitDays:360,seasonPhase:0});
    near(a.mean,1,.003);
    if(24%dayHours===0)assert(a.daily.every(hours=>hours===12));
  }
  const settings={...s,count:1,active:100,absent:0,seasons:true,res:128,vent:0,wind:0,cutoff:0};
  const solve=(h,d)=>C.simulate({...settings,periods:{0:{dayHours:h,orbitDays:d}}});
  const short=solve(8,1),long=solve(256,2922);
  const profile=C.schedule(settings,short.cells[0]);
  assert(profile.wave.every(x=>x===profile.wave[0]));
  assert.equal(long.cells[0].orbitDays,2922);
  const p=C.schedule(settings,long.cells[0]);
  assert(p.wave.some(x=>x===1)&&p.wave.some(x=>x===-1));
  assert(long.cycle.normal.mean.every(Number.isFinite));
  assert(long.cycle.hours.every(h=>h>=0&&h<=24));
  const winter=C.simulate({...long.s,date:18});
  assert.deepEqual(long.eco.zone,winter.eco.zone);
  assert.deepEqual(long.eco.mean,winter.eco.mean);
  const c=long.cells[0],distance=Math.max(300,2*c.a);
  const pass=C.forcing(1,settings),terms=C.starTerms(c,settings);
  C.orbital(c,terms,distance**2,0,pass,0);
  const direct=c.gain*5.670374419e-8*c.d**2*c.t**4*c.h/(4*Math.PI*distance*(distance**2+c.h**2));
  near(pass.solar[0][0],p.mean*direct,1e-5*Math.max(1,direct));
  for(let j=0;j<24;j++){
    near(pass.today[j],direct*p.daily[j]/12,1e-5*Math.max(1,direct));
    assert.equal(C.daylight(long.cycle,0,j),p.daily[j]);
  }
  assert.equal(C.EARTH,340.25);
  // Synchronous duplicate suns double the energy without double-counting daylight.
  const list=C.sources([c],settings,1000),st=C.storage(settings);
  const probe=items=>C.probeClimate(settings,items,1,0,null,0,st);
  assert.deepEqual(probe(list).light,probe([...list,...list]).light);
  console.log('Verified stellar anchors, clock bounds, variable seasons, stable biomes, incident radiation and overlapping daylight.');
}
{
  const s=moving({seed:'1757',genesis:true,tracks:true,terrain:true,spacing:360,res:128,relief:130,rate:3});
  const a=C.simulate(s),b=C.simulate({...s,year:1000000});
  assert.equal(a.stats.wet,a.stats.samples);
  assert.equal(a.stats.active,0);
  assert(b.stats.wet<b.stats.samples&&b.stats.wet>0);
  assert(b.geo.mantle.some(v=>v>0)&&b.geo.mantle.some(v=>v<0));
  assert(b.geo.sediment.some(v=>v>0));
  assert(C.world({...s,rate:0,year:10000000}).every(c=>!c.live));
  const shore=C.world({...s,year:1000000,sea:2000});
  assert.deepEqual(shore,b.cells);
  const first=rate=>C.world({...s,rate}).filter(c=>c.first).map(c=>c.first);
  assert(first(6).every((v,i)=>v<first(3)[i]));
  console.log('Verified sea origin, formation rate, uplift, subsidence, erosion and independence from sea level.');
}

// Symmetric coasts and a north-south ridge. Keeping the temperature fixed
// isolates orographic rainout from the temperature lapse rate.
{
  const ridge=(C,change={},ridge=2300,t=291.15)=>{
 const n=35,N=n*n,T=new Float32Array(N).fill(t),owner=new Int16Array(N).fill(-1),z=new Float32Array(N).fill(200),s={...C.initial,spacing:200,...change};
 for(let j=2;j<n-2;j++)for(let i=2;i<n-2;i++){
  const k=j*n+i;owner[k]=0;z[k]=i<9||i>=n-9?-100:i===17?ridge:200;
 }
 const g={z,...C.flood(z,owner,n,0,100,true)};
 const w=C.waterCycle(s,g,null,T,owner,n,.08);
 return {w,g,T,n,owner,s};
};
  function checkWater(w){
    const b=w.budget,q=w.flow,r=w.sediment;
    const balance=(x,y)=>near(x,y,1e-8*Math.max(1,Math.abs(x),Math.abs(y)));
    balance(b.inflow+b.evap,b.precip+b.outflow);
    balance(b.landPrecip,b.landEvap+b.runoff+b.storage);
    balance(q.generated,q.coast+q.closed+q.exported);
    balance(r.removed,r.deposited+r.exported);
    for(const key of ['precip','evap','soil','snow','runoff','snowfall','series','discharge']){
      assert(w[key].every(x=>Number.isFinite(x)&&x>=0),key);
    }
    assert(w.stress.every(x=>x>=0&&x<=1));
    assert(w.bed.every(Number.isFinite));
  }
  // Thermal circulation has no prescribed direction. A uniform sea must
  // remain calm and a reversing temperature gradient must reverse its winds.
  {
    const {g,owner,n,T,s}=ridge(C,{windTo:4,windSpeed:24,seasons:true},200);
    const count=n*n,center=17*n+17;
    const series=new Float32Array(count*24).fill(292);
    const run=(changes={})=>C.waterCycle({...s,...changes},g,{series},T,owner,n,.08);
    const still=run();
    checkWater(still);
    assert(still.windX.every(v=>v===0)&&still.windY.every(v=>v===0));
    assert.equal(still.reversal.reversing,0);
    for(let k=0;k<count;k++)for(let j=0;j<24;j++){
      const angle=j<12?1:-1;
      series[k*24+j]=g.water[k]?292:292+angle*15*(1-Math.abs(k%n-17)/10);
    }
    const two=run();
    checkWater(two);
    const l=center-1,r=center+1;
    assert(C.windAt(two,s,l,0)[0]>0&&C.windAt(two,s,r,0)[0]<0);
    assert(C.windAt(two,s,l,12)[0]<0&&C.windAt(two,s,r,12)[0]>0);
    near(C.windAt(two,s,l,0)[0],-C.windAt(two,s,r,0)[0]);
    near(C.windAt(two,s,l)[0],0,.001);
    assert(two.meanSpeed[l]>2);
    assert.equal(two.reversal.regime[l],3);
    assert.equal(two.reversal.regime[center-5],2);
    assert(two.series[l]>3*two.series[count*13+l]);
    assert(two.series[center]>two.series[l]);
    const noWind=run({windSpeed:0});
    checkWater(noWind);
    assert.equal(noWind.budget.landPrecip,0);
    assert.equal(noWind.reversal.monsoons,0);
    for(let k=0;k<count;k++)series.fill(277+(k%n),k*24,k*24+24);
    const open=run({edgeHumidity:25});
    checkWater(open);
    assert(open.budget.inflow>0&&open.budget.outflow>0);
    assert(open.windY.every(v=>v===0));
    assert.equal(open.reversal.reversing,0);
    for(let k=0;k<count;k++)series.fill(277+Math.floor(k/n),k*24,k*24+24);
    const rotated=run({edgeHumidity:25});
    checkWater(rotated);
    assert(rotated.windX.every(v=>v===0));
    assert(C.windAt(rotated,s,center,0)[1]>0);
    near(C.windAt(open,s,center,0)[0],C.windAt(rotated,s,center,0)[1]);
    // Snow alone cannot count as a wet monsoon. A brief gust cannot
    // qualify as a persistent wind reversal.
    const windX=new Int8Array(24).fill(18),windY=new Int8Array(24),rain=new Float32Array(24);
    const testSeries=new Float32Array(24).fill(260);
    const regime=()=>C.reversalMap({windX,windY,series:rain},{series:testSeries},1,[0]).regime[0];
    rain.fill(30,0,3);windX[4]=-18;
    assert.equal(regime(),1);
    windX.fill(-18,3,6);
    assert.equal(regime(),2);
    testSeries.fill(293);
    assert.equal(regime(),3);
    rain.fill(20);
    assert.equal(regime(),2);
    console.log('Verified converging winds, mirrored and rotated flow, calm air, open edges and sustained wet-season reversals.');
  }
  {
    const cfg=moving({terrain:true,seasons:true,localClocks:true,tracks:true,windTo:4,windSpeed:24,
      seed:'8',mix:3,spacing:1250,sea:0,count:7,active:85,absent:0,swing:100,rate:1.6,res:128});
    const model=C.simulate(cfg),w=model.eco.water;
    checkWater(w);
    assert(w.reversal.monsoons>0&&w.reversal.monsoons<w.reversal.reversing);
    assert(w.meanSpeed.every(v=>v>=0&&v<=cfg.windSpeed+.001));
    const alternate=C.simulate({...cfg,date:19,waterView:9});
    assert.equal(w,alternate.eco.water);
    assert.deepEqual(model.eco.zone,alternate.eco.zone);
    assert(w.windX.some((x,k)=>k<model.n**2&&x!==w.windX[k+19*model.n**2]));
    const fixed=C.simulate({...cfg,windTo:0});
    assert.equal(fixed.cycle,model.cycle);
    assert.equal(fixed.eco.water.reversal,null);
    assert.notDeepEqual(w.precip,fixed.eco.water.precip);
    const carved=C.simulate({...cfg,riverYears:1000});
    assert(carved.geo.riverChange.some(v=>v!==0));
    checkWater(carved.eco.water);
    const unchanging=C.simulate({...cfg,seasons:false});
    assert.equal(unchanging.eco.water.reversal,null);
    checkWater(unchanging.eco.water);
    assert(C.windAt(unchanging.eco.water,unchanging.s,0,23).every(Number.isFinite));
    console.log('Verified asynchronous sun-driven weather, stable climate zones, thermal erosion and prescribed mode compatibility.');
  }
  const {w:east,n}=ridge(C),west=ridge(C,{windTo:2}).w;
  const peak=17*n+17;
  assert(east.precip[peak]>east.precip[peak-2]);
  assert(east.precip[peak-2]>2*east.precip[peak+2]);
  near(east.precip[peak-2],west.precip[peak+2],.01);
  near(east.precip[peak+2],west.precip[peak-2],.01);
  checkWater(east);checkWater(west);
  assert(east.bed.some(v=>v>0)&&east.bed.some(v=>v<0));
  for(const windTo of [0,1,2,3]){
    const {w}=ridge(C,{windTo,edgeHumidity:45,soilLimit:65});
    checkWater(w);
    assert(w.soil.every(v=>v<=65.001));
    assert(w.budget.inflow>0);
  }
  const frozen=ridge(C,{},2300,268).w;
  assert.equal(frozen.budget.evap,0);
  assert.equal(frozen.budget.precip,0);
  const wintry=ridge(C,{edgeHumidity:40},2300,268).w;
  checkWater(wintry);
  assert(wintry.snow.some(v=>v>0));
  assert.equal(wintry.flow.generated,0);
  const calm=ridge(C,{windSpeed:0}).w;
  checkWater(calm);
  assert.equal(calm.budget.outflow,0);
  assert.equal(calm.budget.landPrecip,0);
  const s=moving({terrain:true,seasons:true,sea:-450,spacing:360,seed:'48',tracks:true,
    localClocks:true,rate:1.6,cutoff:20,res:96});
  const one=C.simulate(s),two=C.simulate({...s,date:18}),w=one.eco.water;
  checkWater(w);
  assert.deepEqual(one.eco.zone,two.eco.zone);
  assert.equal(w,two.eco.water);
  assert(w.series.some((v,i)=>i<one.n**2&&v!==w.series[i+18*one.n**2]));
  assert(w.snowfall.some(x=>x>0));
  assert(w.snowfall.every((x,k)=>x<=w.precip[k]+.001));
  assert(w.flow.coast>0&&w.flow.closed>0);
  const changed=C.simulate({...s,windTo:2});
  assert.equal(changed.cycle,one.cycle);
  assert.notDeepEqual(changed.eco.zone,one.eco.zone);
  assert.notDeepEqual(changed.eco.water.precip,w.precip);
  const shaped=C.simulate({...s,riverYears:25000});
  assert.notDeepEqual(shaped.geo.z,one.geo.z);
  assert(shaped.geo.riverChange.every(v=>Math.abs(v)<=50.001));
  assert(shaped.geo.riverChange.some(v=>v>0)&&shaped.geo.riverChange.some(v=>v<0));
  assert(shaped.geo.riverDuration>0&&shaped.geo.riverDuration<=25000);
  for(let k=0;k<w.bed.length;k++)near(shaped.geo.z[k]-one.geo.z[k],w.bed[k]*shaped.geo.riverDuration/1000,.002);
  checkWater(shaped.eco.water);
  const shifted=C.simulate({...s,riverYears:25000,windTo:2});
  assert.notDeepEqual(shaped.geo.z,shifted.geo.z);
  assert.deepEqual(C.simulate(s).geo.z,one.geo.z);
  const shared=C.simulate({...s,localClocks:false,fill:100});
  checkWater(shared.eco.water);
  assert.equal(shared.eco.water.flow.closed,0);
  assert.deepEqual(shared.eco.zone,C.simulate({...shared.s,date:0}).eco.zone);
  const steady=C.simulate({...s,seasons:false});
  checkWater(steady.eco.water);
  assert.equal(steady.eco.water.series.length,steady.n**2);
  assert.equal(C.simulate({...s,terrain:false}).eco.water,null);
  console.log('Verified rain shadows, atmospheric and soil budgets, snow, discharge, sediment, river shaping and clock independence.');

  // Circulation tests use an isolated strait with a single warm patch.
  function checkExchange(w){
    checkWater(w);
    const ex=w.exchange,b=ex.budget,water=w.budget;
    near(b.air,0,1e-5);
    near(b.sea,0,1e-5);
    near(b.air+b.sea+b.latent,b.radiation+b.storage,1e-4);
    near(ex.gained-ex.lost,water.inflow-water.outflow,1e-4);
    for(const name of ['air','sea','delta','netWater'])assert(ex[name].every(Number.isFinite));
    for(let k=0;k<w.precip.length;k++){
      near(ex.netWater[k],w.precip[k]-w.evap[k],.02+.000002*w.precip[k]);
    }
  }
  {
    const n=13,size=n*n,owner=new Int16Array(size).fill(-1);
    const g={water:new Uint8Array(size).fill(1),depth:new Float32Array(size).fill(25)};
    const channel=Array.from({length:9},(_,x)=>6*n+2+x);
    for(const k of channel)owner[k]=0;
    const run=(windTo=0,changes={},temp=18)=>{
      const s=moving({airHeat:true,oceanHeat:true,windTo,windSpeed:16,...changes});
      const order=windTo?[...channel].reverse():channel;
      const ex=C.exchangeGrid(s,g,owner,n,16,order,1);
      for(const k of order)ex.prepare(k,k===channel[2]?35:k===channel[3]?temp:18,false);
      ex.step(null,15);
      for(const k of order)ex.apply(k,15,true,0,true);
      return ex;
    };
    const right=run(),left=run(2);
    for(const ex of [right,left]){
      near(ex.output.budget.sea,0);
      near(ex.output.budget.air,0);
      for(const flow of [ex.sensible,ex.ocean]){
        assert(flow[channel[2]]<0);
        assert(flow[channel[4]]>0);
      }
    }
    assert(right.ocean[channel[4]]>left.ocean[channel[4]]);
    assert(right.sensible[channel[4]]>left.sensible[channel[4]]);
    assert(right.output.currentX[channel[4]]===32&&left.output.currentX[channel[4]]===-32);
    for(const boundary of ['land','lake','shallow','ice','boiling']){
      g.water[channel[3]]=boundary==='land'?0:boundary==='lake'?2:1;
      g.depth[channel[3]]=boundary==='shallow'?.5:25;
      const ex=run(0,{},boundary==='ice'?-5:boundary==='boiling'?110:18);
      for(const k of channel.slice(3))near(ex.ocean[k],0);
      assert.equal(ex.output.currentX[channel[3]],0);
      if(boundary==='land')assert(ex.sensible[channel[4]]>0);
    }
    assert(run(0,{drift:0}).ocean.every(x=>x===0));
    assert(run(0,{windSpeed:0}).sensible.every(x=>x===0));
    assert(run(0,{windSpeed:0}).ocean.every(x=>x===0));
  }
  {
    const dry=ridge(C,{airHeat:true,windSpeed:18,edgeHumidity:0});
    const humid=ridge(C,{airHeat:true,windSpeed:18,edgeHumidity:100});
    const k=17*dry.n+2;
    for(const {w} of [dry,humid]){
      checkExchange(w);
      near(w.exchange.budget.latent+w.exchange.budget.aloft,2.45*(w.budget.inflow-w.budget.outflow),1e-4);
    }
    assert(dry.w.evap[k]>humid.w.evap[k]);
    assert(Math.max(...humid.T)<310);
    assert(dry.w.exchange.netWater[k]<0&&dry.w.exchange.delta[k]<0);
    assert(dry.w.exchange.netWater.some((x,k)=>x>0&&!dry.g.water[k]));
    assert(dry.w.budget.outflow>0);
    const frozen=ridge(C,{oceanHeat:true},2300,268);
    assert(frozen.w.exchange.sea.every(x=>!x));
    assert(frozen.w.exchange.currentX.every(x=>!x));
    assert(frozen.w.exchange.delta.every(x=>!x));
  }
  {
    const settings=moving({terrain:true,sea:-450,seasons:true,iceRoad:true,seed:'48',
      spacing:360,tracks:true,localClocks:true,rate:1.6,cutoff:20,res:64,windTo:4,airHeat:true,oceanHeat:true});
    const m=C.simulate(settings),w=m.eco.water,ex=w.exchange;
    checkExchange(w);
    near(ex.budget.latent+ex.budget.aloft,2.45*(w.budget.inflow-w.budget.outflow),1e-4);
    assert(ex.delta.some(x=>x>1)&&ex.delta.some(x=>x< -1));
    assert(ex.sea.some(x=>x>1)&&ex.sea.some(x=>x< -1));
    assert(m.T.every(t=>Number.isFinite(t)&&t>=0));
    for(let k=0;k<m.n*m.n;k++){
      if(m.owner[k]<0)continue;
      near(m.T[k],m.cycle.series[24*k+settings.date]);
      if(m.geo.water[k]!==1)near(ex.sea[k],0);
      let open=0;
      for(let j=0;j<24;j++){
        const t=m.cycle.series[k*24+j],i=j*m.n*m.n+k;
        const liquid=t>273.15&&t<373.15&&!(m.cycle.slush[k]&(1<<j));
        if(m.geo.water[k]&&liquid)open+=15;
        if(ex.currentX[i]||ex.currentY[i])assert(liquid&&m.geo.water[k]===1);
      }
      assert.equal(m.cycle.sail[k],open);
    }
    const today=C.simulate({...settings,date:13,waterView:10});
    assert.equal(today.eco,m.eco);
    assert.equal(today.cycle,m.cycle);
    const still=C.simulate({...settings,windSpeed:0});
    assert(still.eco.water.exchange.delta.every(x=>x===0));
    assert(still.eco.water.exchange.currentY.every(x=>!x));
    const changed=C.simulate({...settings,windSpeed:8});
    assert.notDeepEqual(changed.cycle.series,m.cycle.series);
    const before=C.simulate({...settings,airHeat:false,oceanHeat:false});
    for(let i=0;i<m.n*m.n;i++)if(m.owner[i]>=0)near(m.eco.mean[i]-before.eco.mean[i],ex.delta[i],.0002);
    assert.deepEqual(still.cycle.series,before.cycle.series);
    assert(before.cycle.slush.some(x=>x!==0));
    assert.deepEqual(still.cycle.slush,before.cycle.slush);
    for(const change of [{airHeat:false},{oceanHeat:false},{seasons:false},{localClocks:false,riverYears:1000}]){
      const r=C.simulate({...settings,...change});
      checkExchange(r.eco.water);
      assert(r.T.every(t=>Number.isFinite(t)&&t>=0));
      if(change.airHeat===false)assert(r.eco.water.exchange.air.every(x=>!x));
      if(change.oceanHeat===false)assert(r.eco.water.exchange.sea.every(x=>!x));
    }
    console.log('Verified heat and vapor budgets, moisture removal, current reversals, ocean barriers and climate feedback.');
  }
}
