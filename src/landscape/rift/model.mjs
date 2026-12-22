import { foundation } from '../../origins/geology.mjs';
import { applyPulse, coolColumns } from '../../origins/evolution/experiment.mjs';
import { rock, columns, thermalLift, budget } from '../../origins/evolution/columns.mjs';
import { fractureNetwork } from '../fractures.mjs';
import { terrainState, datum, surface, audit } from '../rock.mjs';
import { spread } from '../spreading.mjs';
import { routeSediment } from '../rivers.mjs';
import { summarize } from '../survey.mjs';
import { settings, catalog, illumination, limits, distributeHeat, deltaK,
  generations, intervalMyr, coolingMyr } from './forcing.mjs';
import { plate, deform, reserveShare, support, relief, checkPlate, relaxationMyr } from './plate.mjs';

const sum = values => values.reduce((a,b)=>a+b,0);
const activeEnd = (generations-1)*intervalMyr+1;
const field = n => new Float64Array(n);

function branch(s,axis,share,rate,name) {
  const n=s.width*s.height;
  return {name,share,rate,g:terrainState(n),p:plate(s,axis),level:field(n),error:0};
}

function topography(b,background,volume) {
  const {p,heat,level,baseHeat,g}=b;
  for(let i=0;i<level.length;i++) {
    level[i]=background[i]+support(p,i)+thermalLift(heat[i]-baseHeat[i]);
  }
  surface(g,level,volume);
}

// The same basal history drives both scenarios. Supply is debited once
// before any lithological differentiation. Unused axial melt returns to
// depth. Inactive controls retain exactly the same feeder allocation.
function deliver(s,base,c,supply,sites,branches) {
  const mass=field(c.input.length);
  for(const site of sites) {
    const parcel=supply(site);
    for(let i=0;i<mass.length;i++) mass[i]+=parcel[i];
  }
  const available=sum(mass)*reserveShare*rock.meltFraction/rock.basalt;
  for(let i=0;i<mass.length;i++) mass[i]*=1-reserveShare;
  const priorM=c.basalt.slice(), priorF=c.light.slice(), residual=c.heat.slice();
  applyPulse(s,base,c,mass,{first:sites[0].start===0});
  const decay=Math.exp(-1/rock.cooling);
  for(let i=0;i<mass.length;i++) residual[i]=Math.max(0,c.heat[i]-decay*residual[i]);
  for(const b of branches) {
    for(let i=0;i<mass.length;i++) {
      b.g.solid.mafic[i]+=c.basalt[i]-priorM[i];
      b.g.solid.felsic[i]+=c.light[i]-priorF[i];
    }
  }
  return {available,energy:sum(residual),sites,start:sites[0].start+0.5};
}

function evolve(s,b,base,c,level,time,dt,available,rain) {
  const {p,g,heat}=b;
  if(b.rate) deform({...s,rate:b.rate},p,g,c,heat,time,dt,available);
  else p.offered+=available;
  topography(b,level,base.volume);
  spread(s,g,{heat},dt,true,true);
  if(rain && s.runoff) {
    topography(b,level,base.volume);
    routeSediment(s,g,0.04*dt,rain);
  }
}

function check(b,c) {
  audit(b.g,c);
  const ref=sum(c.heat);
  b.error=Math.max(b.error,Math.abs(sum(b.heat)-ref)/Math.max(1,ref));
  if (!(b.error<1e-9)) throw Error('Lateral heat budget failed');
}

// Use the same physical distances for all grids. Report both a thermal
// screen of emerged land and diagnostics along the inter-source belt.
function measure(s,b,axis,flux,time,fields) {
  const {p,g,heat}=b, area=(s.dx/1000)**2, w=s.width;
  const stats=summarize({...s,fields:false},g);
  const reach=Math.round(40*w/s.miles);
  let mild=0,hot=0,steam=0,count=0,local=0,low=Infinity,gap=Infinity;
  let opening=0, samples=0, peak=0;
  for(let x=0;x<w;x++) {
    const mi=(x+0.5-w/2)*s.miles/w;
    if(Math.abs(mi)>s.spacing) continue;
    const k=x+w*Math.floor(axis(mi)*w/s.miles+s.height/2);
    low=Math.min(low,p.opening[x]);
    gap=Math.min(gap,deltaK(heat[k]));
    opening+=p.opening[x];
    samples++;
  }
  for(let i=0;i<g.bed.length;i++) {
    peak=Math.max(peak,Math.abs(relief(p,i)));
    if(g.bed[i]<0) continue;
    if(flux) {
      if(flux[i]>limits[1]) hot++;
      else if(flux[i]>=limits[0]) mild++;
      if(flux[i]>=limits[2]) steam++;
    }
    // A fixed-distance height difference avoids conflating pixel size
    // with terrain roughness. Use only pairs of dry cells.
    for(const j of [i%w+reach<w?i+reach:-1,i+reach*w]) {
      if(g.bed[j]>=0) { local+=Math.abs(g.bed[i]-g.bed[j]); count++; }
    }
  }
  const land=stats.land/(s.miles/w)**2;
  const report={...stats,time,share:b.share,rate:b.rate,name:b.name,
    mild:flux && land ? mild/land : null,hot:flux && land ? hot/land : null,
    steam:flux && land ? steam/land : null, localRelief:count?local/count:null,
    minimumK:gap,meanOpeningKm:opening/samples/1000,minimumOpeningKm:low/1000,
    maxOffsetM:peak,newKm3:p.added*area/1000,availableKm3:p.offered*area/1000,
    plateError:checkPlate(p,time),heatError:b.error};
  if(fields) report.map={
    bed:Float32Array.from(g.bed),fault:Float32Array.from(p.old,(_,i)=>relief(p,i)),
    heat:Float32Array.from(heat,deltaK),fresh:Float32Array.from(p.fresh),
    age:Float32Array.from(p.birth,(v,i)=>p.fresh[i]>1 ? time-v/p.fresh[i] : -1),
    cut:Float32Array.from(g.cut),old:Float32Array.from(p.old)
  };
  return report;
}

export function runRift(input={}, progress) {
  const {fields=false, ...parameters}=input;
  const s=settings(parameters);
  const {waves,axis,mean,minimum}=catalog(s);
  const base=foundation(s), n=base.basement.length, c=columns(n);
  const supply=fractureNetwork(s,{aligned:true});
  // A full two-by-two comparison separates thermal uplift from motion.
  const branches=[
    branch(s,axis,0,0,'Local heat'),
    branch(s,axis,0,s.rate,'Local heat + strain'),
    branch(s,axis,s.share,0,'Shared heat'),
    branch(s,axis,s.share,s.rate,'Shared heat + strain')
  ];
  const zero=field(n), shared=field(n), pulses=[];
  for(const b of branches) {
    b.baseHeat=c.heat;
    b.heat=b.share ? shared : c.heat;
  }
  function heatAt(t) {
    if(!s.share) return;
    for(let i=0;i<n;i++) shared[i]=c.heat[i]*(1-s.share);
    for(const pulse of pulses) {
      const age=t-pulse.start;
      const energy=pulse.energy*s.share*Math.exp(-(age-0.5)/rock.cooling);
      distributeHeat(s,shared,pulse.sites,energy,age);
    }
  }
  let time=0, flux;
  const tick=1/(s.refine*(s.rate*1000>0.9*s.dx?2:1));
  function step(dt,available=0,rain=null) {
    const level=datum(base,c,zero,0);
    for(const b of branches) evolve(s,b,base,c,level,time,dt,available,rain);
    time+=dt;
  }
  function cool(dt) {
    coolColumns(c,dt);
    heatAt(time+dt);
  }
  function snapshot(light) {
    const level=datum(base,c,zero,0);
    return branches.map(b=>{
      check(b,c);
      topography(b,level,base.volume);
      return measure(s,b,axis,light,time,fields);
    });
  }
  for(const [wave,sites] of waves.entries()) {
    const pulse=deliver(s,base,c,supply,sites,branches);
    pulses.push(pulse);
    heatAt(time+1);
    flux=illumination(s,sites);
    // A wet-time sensitivity test. Darkness and extreme heating produce
    // no local rain. This does not predict actual precipitation.
    const rain=Float64Array.from(flux,q=>Math.min(1,Math.max(0,(q-limits[0])/70),
      Math.max(0,(limits[2]-q)/220)));
    for(let t=0;t<1;t+=tick) step(tick,pulse.available*tick,rain);
    for(const b of branches) check(b,c);
    progress?.(wave+1,generations+1);
    if(time===activeEnd) break;
    // Quiet deformation consumes no new mantle melt.
    for(let t=1;t<intervalMyr;t+=tick) { cool(tick); step(tick); }
  }
  const active=snapshot(flux);
  // End the imposed forcing when the last feeder shuts off. Allow the
  // fault relief to relax and the ductile layer to keep flowing.
  for(let elapsed=0;elapsed<coolingMyr;) {
    const dt=Math.min(4/s.refine,coolingMyr-elapsed);
    cool(dt);
    const level=datum(base,c,zero,0);
    for(const b of branches) {
      const decay=Math.exp(-dt/relaxationMyr);
      for(let x=0;x<s.width;x++) b.p.offset[x]*=decay;
      topography(b,level,base.volume);
      spread(s,b.g,{heat:b.heat},dt,true,true);
    }
    time+=dt;
    elapsed+=dt;
  }
  const cooled=snapshot(null);
  progress?.(generations+1,generations+1);
  return {s,mean,minimum,waves,active,cooled,budget:budget(c,s.dx**2),
    flux:fields ? Float32Array.from(flux) : undefined};
}
