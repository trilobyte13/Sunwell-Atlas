// Run with node sunwell-audit.cjs [path to Sunwell-Atlas/index.html] [mode]
// Modes: climate (default), profile, ridge, pair, eligibility, origin. Targets v8 baaa66e.
// This loads the trusted, local Atlas engine only. No files are modified.
'use strict';
const fs=require('node:fs'),{performance}=require('node:perf_hooks');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8');
const mode=process.argv[3]||'climate';
let engine=source.split('<script id="engine">')[1].split('</script>')[0];
const times={},now=()=>performance.now();
if(mode==='profile'){
  // Wrap whole calls, outside inner loops. Nested phases overlap.
  for(const name of ['annual','land','substrate','flood','waterCycle','drainageModel','field','ecology','corridors']){
    const anchor='  function '+name+'(';
    if(!engine.includes(anchor))throw Error(name);
    engine=engine.replace(anchor,'  function '+name+'(...args){const t=now();const result=_'+name+'(...args);times.'+name+'=(times.'+name+'||0)+now()-t;return result}\n  function _'+name+'(');
  }
}
const C=Function('times','now',engine+'\nreturn AtlasCore()')(times,now);
const plain={...C.initial,terrain:true,sea:-450,span:1e6,lookback:1e6,seasons:true,iceRoad:true,airHeat:true,oceanHeat:true,windTo:4,seed:'48',spacing:360,tracks:true,localClocks:true,rate:1.6,cutoff:20};
const birth={...plain,airHeat:false,oceanHeat:false,genesis:true,seasons:false,seed:'1757',sea:0,rate:3,relief:130};
const round=x=>+x.toFixed(3);
if(mode==='origin'){
  const m=C.simulate({...birth,res:128,year:0});
  const t=m.T.find((v,k)=>m.owner[k]>=0);
  console.log(JSON.stringify({active:m.stats.active,cells:m.stats.samples,ice:m.stats.ice,
    liquidBelow:m.stats.under,condensationRisk:m.stats.collapse,sampleK:round(t),sampleF:round(1.8*t-459.67)}));
}
function report(tag,config){
  for(const key in times)delete times[key];
  const s={...plain,res:128,...config};
  const t=now(),m=C.simulate(s),ms=now()-t,{n,geo:g,owner,eco,stats,cycle}=m,w=eco.water;
  const b=w.budget,land=[],rain=[],wind=[],eligible=[],z=Array(13).fill(0);
  let hot=0,water=0,rainSum=0,dry=0,arid=0,forests=0,hotRain=0,seaRain=0,iceRain=0,wetArid=0,veryWet=0,wetForest=0,ever=0,dead=0,steamEvap=0,wetEnough=0,hotSea=0,hotSeaEvap=0;
  for(let k=0;k<n*n;k++)if(owner[k]>=0){
    if(w.meanSpeed)wind.push(w.meanSpeed[k]);
    if(g.water[k]){
      water++;seaRain+=w.precip[k];
      if(g.cover[k]===8)hot++;
      if(eco.mean[k]>=373.15){hotRain+=w.precip[k];hotSea++;hotSeaEvap+=w.evap[k]}
      if(eco.mean[k]<273.15)iceRain+=w.precip[k];
      if(cycle&&cycle.low[k]>=373.15){ever++;steamEvap+=w.evap[k];if(w.evap[k]===0)dead++}
      continue;
    }
    const zone=eco.zone[k],p=w.precip[k],forest=zone>=6&&zone<=10&&zone!==8;
    z[zone]++;land.push(k);rain.push(p);rainSum+=p;
    if([4,5,6,7,8,9,10].includes(zone)){
      eligible.push(p);
      if(zone===4)arid++;
      if(zone===4&&p>1000)wetArid++;
      if(forest)forests++;
      if(p>=1000)wetEnough++;
      if(p>=2000){veryWet++;if(forest)wetForest++}
    }
    if(p<250)dry++;
  }
  const pct=(x,n)=>n?round(100*x/n):null;
  const quant=(arr,p=.5)=>arr.length?round(arr.sort((a,b)=>a-b)[Math.floor(arr.length*p)]):null;
  const r={tag,res:n,active:stats.active,total:stats.samples,land:land.length,wet:water,steamPct:pct(hot,water),meanBoiling:hotSea,meanBoilingEvap:round(hotSeaEvap/(hotSea||1)),all24Hot:ever,noAnnualEvap:dead,medianWind:quant(wind),p95Wind:quant(wind,.95),
    landP:quant(rain),landMean:round(rainSum/(land.length||1)),dryPct:pct(dry,land.length),
    landShareP:pct(b.landPrecip,b.precip),hotShareP:pct(hotRain,b.precip/w.years),coldShareP:pct(iceRain,b.precip/w.years),exportPct:pct(b.outflow,b.evap+b.inflow),
    zones:z,eligible:eligible.length,eligMedian:quant(eligible),desPct:pct(arid,eligible.length),forestPct:pct(forests,eligible.length),wetEnough,wetArid,veryWet,wetForest,ms:Math.round(ms)};
  if(mode==='profile'){
    const split={};for(const key in times)split[key]=round(times[key]);
    const start=now();C.simulate({...s,date:12});const dateMs=now()-start;
    console.log(JSON.stringify({tag,res:n,active:stats.active,ms:round(ms),dateMs:round(dateMs),split}));
  }else console.log(JSON.stringify(r));
}
if(mode==='profile'){
 report('warmup',{res:64});
 for(const res of [128,256,128,256])report('plain',{res});
 report('genesis',{...birth,year:1000000,res:128});
 report('genesis coupled',{...birth,year:1000000,res:128,windTo:4,airHeat:true,oceanHeat:true,seasons:true});
}else if(mode==='climate'){
 for(const windSpeed of [12,24,50])report('plain '+windSpeed,{windSpeed});
 report('plain 256',{res:256});
 for(const seed of ['8','1757','7722','2470','987'])report('plain seed '+seed,{seed});
 report('first islands',{...birth,year:1000000,res:128});
 report('first islands coupled',{...birth,year:1000000,res:128,windTo:4,airHeat:true,oceanHeat:true,seasons:true});
}

if(mode==='ridge'){
  // Prescribe temperature, let sun-driven transport calculate the winds.
  // Heat feedback stays off to isolate water routing and terrain drag.
  function run(label,height,temperature,wet=i=>i<10){
    const s={...plain,airHeat:false,oceanHeat:false,seasons:false,windSpeed:12,spacing:200,sea:0,edgeHumidity:0};
    const n=37,N=n*n,T=new Float32Array(N),z=new Float32Array(N),owner=new Int16Array(N).fill(-1);
    for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
      const k=y*n+x;owner[k]=0;T[k]=temperature(x)+273.15;z[k]=wet(x)?-100:x===18?height:0;
    }
    const g={z,...C.flood(z,owner,n,0,100,true)};
    const w=C.waterCycle(s,g,null,T,owner,n,.08),spot=x=>18*n+x;
    const sample=x=>[round(w.meanX[spot(x)]),round(w.precip[spot(x)]),round(w.evap[spot(x)])];
    console.log(JSON.stringify({label,west:sample(8),approach:sample(17),center:sample(18),ahead:sample(19),lee:sample(22),far:sample(28)}));
  }
  run('flat',0,x=>10+.7*x);
  run('ridge 2800m',2800,x=>10+.7*x);
  run('two cool coasts, central high temperature',0,x=>30-Math.abs(x-18),x=>x<10||x>26);
  run('two hot coasts, central low temperature',0,x=>14+Math.abs(x-18),x=>x<10||x>26);
  run('warm water just below nominal boiling',0,x=>99,()=>true);
  run('water just above nominal boiling',0,x=>101,()=>true);
  // Idealized deep uniform ocean, calm with no vapor imported.
  // Evaporated water can only rain back on the same column in this test.
}
if(mode==='pair'){
  // Fixed twin M suns, center west and center east of a flat, shallow sea.
  for(const [spacing,res] of [[30,129],[40,129],[50,129],[50,257],[55,129],[60,129]]){
    const cfg={...plain,evolve:false,tracks:false,count:7,active:0,absent:0,relief:0,sea:100,
      terrain:true,seasons:false,airHeat:false,oceanHeat:false,res,spacing,
      edits:{1:{kind:'red',d:1.5,t:3000},4:{kind:'red',d:1.5,t:3000}}};
    const m=C.simulate(cfg),w=m.eco.water,k=(res*res-1)/2,offset=Math.round(5*(res-6)/123);
    const sample=i=>[round((m.T[i]-273.15)*1.8+32),round(w.meanX[i]),round(w.meanY[i]),round(w.precip[i]/25.4),round(w.evap[i]/25.4)];
    console.log(JSON.stringify({spacing,res,offsetMi:round(m.step*spacing*offset),active:m.stats.active,water:m.geo.water[k],mid:sample(k),east:sample(k+offset),north:sample(k-res*offset)}));
  }
}

if(mode==='eligibility'){
 for(const [label,s] of [['islands',{...birth,year:1000000,res:128}],['plain',{...plain,res:128}]]){
   const m=C.simulate(s),w=m.eco.water;
   const subset=Array.from(m.owner.keys()).filter(k=>m.owner[k]>=0&&m.eco.zone[k]===4&&w.precip[k]>1000);
   const hot=subset.filter(k=>m.eco.mean[k]>=318.15);
   console.log(JSON.stringify({label,desertAbove1m:subset.length,meanAbove113F:hot.length,zeroMoisture:subset.filter(k=>m.eco.moisture[k]===0).length}));
 }
}
