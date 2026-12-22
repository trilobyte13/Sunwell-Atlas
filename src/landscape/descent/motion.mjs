import { gravity, mile } from '../thermal/physics.mjs';
import { density } from '../magma/feeder.mjs';
import { history } from '../magma/parameters.mjs';
import { types } from '../conduit/tracks.mjs';

export const defaults=Object.freeze({
  type:'G',stage:1,solarK:5800,expansion:20,periodHr:24,belowPct:10,
  turnKm:32,radiusKm:25,bedKm:60,gapKm:0.25,refillM:0,
  distanceMi:500,opacity:0.1,lakeK:1600,plumeK:2200,plumeKm:10,plumePct:0.1,
  lagMin:15,closure:0.5,background:0,threshold:0.1,refine:1,thermal:'balance',areaPct:100
});
export const limits={
  solarK:[5400,6000],expansion:[10,256],periodHr:[8,256],belowPct:[1,75],
  turnKm:[1,250],radiusKm:[2,400],bedKm:[5,500],gapKm:[0,100],refillM:[0,10000],
  distanceMi:[50,3000],opacity:[0,0.5],lakeK:[300,3300],plumeK:[1000,3300],
  plumeKm:[1,50],plumePct:[0,100],lagMin:[0,300],closure:[0,1],
  background:[0,100000],threshold:[0.001,100],areaPct:[1,100]
};
export function settings(input={}) {
  for(const key of Object.keys(input)) if(!Object.hasOwn(defaults,key)) throw RangeError('Unknown '+key);
  const s={...defaults,...input};
  if(!['balance','fixed'].includes(s.thermal))throw RangeError('Invalid surface budget');
  for(const [key,[lo,hi]] of Object.entries(limits)) {
    if(!Number.isFinite(s[key])||s[key]<lo||s[key]>hi) throw RangeError('Invalid '+key);
  }
  if(!types.includes(s.type)||![1,2].includes(s.refine)||!Number.isInteger(s.stage)||
      s.stage<0||s.stage>=history(s.type,s).knots.length) throw RangeError('Invalid stellar stage or precision');
  if(s.gapKm>=s.bedKm) throw RangeError('The liquid surface must lie above the bed.');
  if(s.distanceMi*mile<3*s.radiusKm*1000) throw RangeError('Place the observer at least three well radii from the axis.');
  return s;
}

// Height is positive above the rim. Tangent speed at the rim is the
// same on both sides. Each Hermite arc stops at its far turning point.
export function motion(s,high) {
  const period=s.periodHr*3600,depth=s.turnKm*1000;
  const lower=period*s.belowPct/200,upper=period/2-lower;
  const speed=Math.min(Math.PI*high/(2*upper),2.5*depth/lower);
  function arc(t,span,length) {
    const u=t/span,k=speed*span/length;
    return {distance:length*u*(k+u*(3-2*k+u*(k-2))),
      rate:length/span*(1-u)*(k+(6-3*k)*u)};
  }
  function at(t) {
    const x=Math.abs(t)-lower;
    const a=x>=0?arc(x,upper,high):arc(-x,lower,depth);
    return {z:x>=0?a.distance:-a.distance,v:Math.sign(t)*a.rate};
  }
  // Seconds from the low turn to this height on either branch.
  function crossing(height) {
    if(height<=-depth)return 0;
    if(height>=high)return period/2;
    let lo=0,hi=period/2;
    for(let j=0;j<48;j++) {
      const t=(lo+hi)/2;
      if(at(t).z<height)lo=t;else hi=t;
    }
    return (lo+hi)/2;
  }
  return {period,lower,depth,high,speed,at,crossing};
}

export function cap(r,h) {
  h=Math.max(0,Math.min(2*r,h));
  return Math.PI*h*h*(r-h/3);
}

export function setup(s,type=s.type,stage=s.stage) {
  const life=history(type,s);
  const star=life.at(life.knots[stage][0]);
  const r=star.radius,w=s.radiusKm*1000,area=Math.PI*w*w;
  const track=motion(s,life.star.heightMi*mile);
  const reason=r>=w?'Wider than the mouth':r+track.depth>s.bedKm*1000?'Hits the bed':null;
  if(reason)return {type,star,reason};
  const initial=s.gapKm*1000;
  // At the brim, the submerged cap is largest at the lower turn.
  const capacity=cap(r,r+track.depth)/area;
  const first=Math.max(0,capacity-initial)*area;
  const drawdown=Math.max(initial,capacity);
  const refill=Math.min(s.refillM,drawdown);
  const next=drawdown-refill;
  const spill=area*Math.max(0,capacity-next);
  const post=next+spill/area;
  return {type,star,reason,r,w,area,track,initial,first,refill,next,spill,post,
    displaced:cap(r,2*r),hidden:track.crossing(-r),
    covered:track.depth<=r?0:track.crossing(-r-post+cap(r,2*r)/area)};
}

// Incompressible, quasi-static free surface. On descent overflowing
// melt is removed as soon as it crosses the rim. On ascent it stays out.
export function surface(b,t) {
  const {z,v}=b.track.at(t);
  const {r,area}=b;
  const offset=t<0?b.next:b.post;
  const spill=t<0?Math.max(0,cap(r,r-z)-area*offset):b.spill;
  const empty=offset+(t<0?spill/area:0);
  let gap=empty;
  if(z-r < -empty) {
    if(z+r <= -empty+b.displaced/area)gap=Math.max(0,empty-b.displaced/area);
    else {
      let lo=0,hi=empty;
      for(let i=0;i<38;i++){
        const mid=(lo+hi)/2;
        if(mid+cap(r,r-z-mid)/area>empty)hi=mid;else lo=mid;
      }
      gap=(lo+hi)/2;
    }
  }
  const h=Math.max(0,Math.min(2*r,r-z-gap));
  const volume=cap(r,h);
  const ring=Math.PI*h*(2*r-h);
  const bypass=Math.abs(v)*ring/(area-ring);
  return {t,z,v,gap,volume,bypass,spill,wet:h/(2*r),
    cover:Math.max(0,-gap-z-r),pressure:density*gravity*Math.max(0,-gap-z)};
}

// A wake of one stellar radius is allowed to close under a fraction
// of the ideal hydrostatic inflow speed. Use the same margin before
// resurfacing. The open-channel comparison skips closure altogether.
export function seal(b,s) {
  if(!s.closure||!b.covered)return 0;
  const dt=b.covered/(256*s.refine);
  let width=b.r;
  for(let j=0;j<256*s.refine;j++) {
    const t=b.covered-j*dt;
    const {cover}=surface(b,t-dt/2);
    const speed=s.closure*Math.sqrt(2*gravity*cover);
    if(speed*dt>=width)return Math.max(0,t-width/speed);
    width-=speed*dt;
  }
  return 0;
}
