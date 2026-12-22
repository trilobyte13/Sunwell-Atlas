import { gravity } from '../thermal/physics.mjs';
import { cap } from '../descent/motion.mjs';
import { sky, scatter, efficacy, transmission } from '../descent/light.mjs';
import { advect } from '../magma/surface.mjs';
import { basin } from './basin.mjs';
import { source } from './clocks.mjs';

// Disk projection including a local horizon on the neighbor bearing.
// The horizon screen blocks direct light. Diffuse light is left intact.
export function directLux(src,z,optical,luminosity) {
  const r=src.star.radius,range=src.distance;
  const horizon=range*Math.tan(src.ridge);
  if(z+r<horizon)return 0;
  const d=Math.hypot(range,z);
  if(z-r>=horizon && z>10*r)return luminosity*z*transmission(d,0,z,optical)/(4*Math.PI*d**3);
  let sum=0,total=0;
  for(let j=0;j<16;j++) {
    const u=(j+.5)/8-1,weight=Math.sqrt(1-u*u);
    const h=z+r*range/d*u;
    total+=weight;
    if(h>horizon)sum+=weight*h*transmission(d,0,h,optical);
  }
  return luminosity*sum/(total*4*Math.PI*d**3);
}

function optics(s,local,src) {
  const air=sky({distanceMi:local.distanceMi,opacity:s.opacity,refine:1,plumeK:2200,plumeKm:10,lakeK:1500});
  const knots=[0,2500,10000,25000,50000,90000];
  const table=knots.map(h=>h?scatter(src.distance,h,s.opacity).isotropic:air.rim.isotropic);
  function diffuse(z) {
    if(z<=0)return air.rim.isotropic;
    for(let i=1;i<knots.length;i++) {
      if(z<=knots[i])return table[i-1]+(table[i]-table[i-1])*(z-knots[i-1])/(knots[i]-knots[i-1]);
    }
    // High above the molecular layer, approximate downward scattering
    // with a local plane-parallel column and half the removed flux.
    const d=Math.hypot(src.distance,z);
    const high=.5*z/(4*Math.PI*d**3)*(1-transmission(d,0,z,s.opacity));
    return high+(table.at(-1)-high)*Math.exp(-(z-knots.at(-1))/30000);
  }
  return {air,diffuse};
}

export function well(local,s) {
  const src=source(local,s),b=basin(s,src);
  const {air,diffuse}=optics(s,local,src);
  const r=src.star.radius,p=src.star.power,lm=efficacy(src.star.kelvin)*p;
  const plumeTime=900;
  // Cycle-averaged depth of the rising hot pathway. Keep the reservoir
  // and plume through dawn, daily turns and changes of season.
  const riseTime=src.depth/s.rise;
  let hot=0,plume=0,gap=s.gapM,wake=r;
  const totals={hit:0,plumeLight:0,exhaust:0};
  function stock() {return b.energy()+hot+plume;}
  function audit() {
    const l=b.led;
    return {...totals,...l,hot,plume,stock:stock()};
  }
  function advance(t,dt,light=true,signal=null) {
    const z=src.height(t),hidden=z<=-r;
    const cover=-gap-z-r;
    let open=1;
    if(cover<=0 || b.melt[0]<.4)wake=r;
    else {
      const distance=s.closure*Math.sqrt(2*gravity*cover)*dt;
      open=distance>0?Math.min(1,wake/distance):1;
      wake=Math.max(0,wake-distance);
    }
    const sealed=hidden && open===0;
    const cut=Math.max(0,-z)/Math.hypot(z,b.radius);
    const f=1-open*(1+z/Math.hypot(z,b.radius))/2;
    const hit=p*f*dt;
    totals.hit+=hit;
    const submerged=Math.min(1,Math.max(0,(r-z)/(2*r)));
    const buried=hit*submerged;
    const toPlume=buried*s.plumePct/100;
    const old=hot;
    hot=advect(hot,(buried-toPlume)/dt,dt,riseTime);
    const rising=old-hot+buried-toPlume;
    const displaced=cap(r,r-z-gap);
    const previous=b.led.emission;
    const x=b.advance(dt,rising,hit-buried,z,displaced);
    gap=x.gap;
    const vaporLight=x.vaporJ*s.vaporPct/100;
    const radiant=toPlume+vaporLight;
    const prior=plume;
    plume=advect(plume,radiant/dt,dt,plumeTime);
    const emitted=prior-plume+radiant;
    totals.plumeLight+=emitted;
    totals.exhaust+=x.vaporJ-vaporLight;
    // Reuse one evolving basin for many observing distances. Keep
    // photopic lumens separate from the energy available to the climate.
    if(signal) {
      signal.z=z;signal.hidden=hidden;signal.open=open;signal.cut=cut;
      signal.lumens=x.optical;signal.plumeW=emitted/dt;
      signal.basinW=(b.led.emission-previous+emitted)/dt;
    }
    if(!light)return;
    const disk=hidden?0:directLux(src,z,s.opacity,lm);
    const beam=lm*(z>=0?diffuse(z):open*air.rim.beam(cut));
    const lake=x.optical*air.rim.lake,cloud=emitted/dt*air.plumePerW;
    const screened=hidden||z+r<=src.distance*Math.tan(src.ridge);
    return {z,hidden,screened,sealed,disk,beam,lake,cloud,lux:disk+beam+lake+cloud,
      gap,hot,peak:b.temp[0],edge:b.temp.at(-1),melt:x.areaMelt,hit,vapor:x.vaporJ};
  }
  return {src,b,advance,audit};
}

export function budget(a,z) {
  const d={};
  for(const key of Object.keys(a))d[key]=z[key]-a[key];
  // Vapor entering the plume is internal, so only the nonradiative
  // exhaust appears alongside escaped light in the combined balance.
  const output=d.emission+d.exhaust+d.plumeLight+d.ejecta+d.stock;
  d.error=Math.abs(output-d.hit)/Math.max(1,Math.abs(d.hit),Math.abs(output));
  if(!(d.error<1e-7))throw Error('Thermal balance failed: '+d.error);
  return d;
}
