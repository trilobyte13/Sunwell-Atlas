import { foundation, tension } from './geology.mjs';
import { stepKyr, siteStrength } from './region.mjs';
import { historySites, ambientPressure } from './generations.mjs';
import { footprint, erupt, shoreline, erosionClimate, erode } from './landforms.mjs';

function start(s) {
  const {basement,strength,roughness,volume}=foundation(s);
  const field=()=>new Float64Array(basement.length);
  const sites=historySites(s).map(w=>footprint(s,w));
  const active=Uint32Array.from(sites.flatMap(site=>Array.from(site.cells)));
  return {time:0,sites,active,basement,roughness,strength,volume,z:basement.slice(),
    heat:field(),crust:field(),target:field(),sag:field(),sediment:field(),removed:field(),
    runoff:field(),glacial:field(),water:field(),change:field(),emerged:field(),drowned:field(),first:field(),highest:basement.slice(),
    level:0,pressure:0,land:[],shallows:[],riverCut:0,record:[{year:0,area:0,level:0,active:0}]};
}

function step(s,g,time) {
  const dx=s.miles/s.width;
  const powers=g.sites.map(site=>{
    const {events}=site;
    if (events[site.cycle+1]?.birth<=time) {
      site.cycle++;
      site.profile=null;
      site.melt=0;
    }
    const power=siteStrength(events[site.cycle],time);
    if (time>events[0].birth) erupt(s,g,site,power);
    return power;
  });
  g.pressure=ambientPressure(s.separation,powers);
  g.level=shoreline(g);
  if (time <= (s.erosionUntil ?? Infinity) && g.shallows.length) {
    g.sites.forEach((site,i)=>erosionClimate(g,site,powers[i],g.pressure));
    erode(g,s.width,dx);
    g.level=shoreline(g);
  }
  let exposed=0;
  for (const k of g.active) {
    g.highest[k]=Math.max(g.highest[k],g.z[k]-g.level);
    if (g.z[k]>=g.level) {
      exposed++;
      if (!g.first[k]) g.first[k]=time;
      if (!g.emerged[k]) g.emerged[k]=time;
    } else if (g.emerged[k]) {
      g.drowned[k]=time;
      g.emerged[k]=0;
    }
  }
  g.record.push({year:time,area:exposed*(dx*dx),level:g.level,active:powers.filter(p=>p>0).length});
  g.time=time;
}

// Snapshot arrays must remain independent when the worker transfers them.
function snapshot(s,g) {
  const {level,volume}=g, n=g.z.length;
  const z=g.z.slice(),depth=new Float64Array(n),support=new Float64Array(n);
  const sinking=new Float64Array(n),extension=new Float64Array(n),duration=new Float64Array(n);
  let water=0,balance=0,land=0,high=-Infinity,former=0,added=0,removed=0;
  for(let k=0;k<n;k++) {
    z[k]-=level;
    depth[k]=Math.max(0,-z[k]);
    support[k]=1850*g.heat[k]-g.sag[k];
    high=Math.max(high,z[k]);
    water+=depth[k];
    balance+=g.sediment[k];
    added+=g.crust[k];
    removed+=g.removed[k];
    if (z[k]>=0) {
      land++;
      duration[k]=g.time-g.emerged[k];
    }
    else if (g.first[k]) former++;
  }
  for (const site of g.sites) for (let i=0;i<site.cells.length;i++) {
    const k=site.cells[i];
    sinking[k]=1850*(site.peak-site.heat)*site.mantle[i];
    extension[k]=tension(support,k,s.width,s.miles)/g.strength[k];
  }
  const waterError=Math.abs(water-volume)/volume;
  if (!Number.isFinite(waterError+balance+high+added) || waterError>1e-9 || Math.abs(balance)>1e-6*Math.max(1,removed))
    throw Error('Geological water or sediment balance failed');
  const area=(s.miles/s.width)**2, volumeFactor=area*1.609344**2/1000;
  const ground={z,depth,heat:g.heat.slice(),crust:g.crust.slice(),sag:g.sag.slice(),
    sediment:g.sediment.slice(),removed:g.removed.slice(),first:g.first.slice(),
    duration,drowned:g.drowned.slice(),highest:g.highest.slice(),sinking,extension,level,volume};
  return {ground,pressure:g.pressure,wells:historySites(s),history:{
    record:g.record.slice(),land:land*area,former:former*area,high,waterError,
    added:added*volumeFactor,eroded:removed*volumeFactor,river:g.riverCut*volumeFactor,
    sedimentError:Math.abs(balance)*volumeFactor}};
}

export function evolveHistory(s,cache={},progress) {
  const key=[s.seed,s.separation,s.count,s.width,s.height,s.miles,s.ratio,s.erosionUntil ?? Infinity].join('/');
  if (cache.key!==key || !cache.state || cache.state.time>s.age) {
    cache.state=start(s);
    cache.key=key;
  }
  const g=cache.state;
  for(let t=g.time+stepKyr;t<=s.age;t+=stepKyr) {
    step(s,g,t);
    if (t%100===0 && t<s.age) progress?.(t,s.age);
  }
  return snapshot(s,g);
}
