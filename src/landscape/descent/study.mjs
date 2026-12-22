import { gravity, cp } from '../thermal/physics.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { density } from '../magma/feeder.mjs';
import { boiling } from '../magma/surface.mjs';
import { types } from '../conduit/tracks.mjs';
import { settings, setup, seal, surface } from './motion.mjs';
import { sky, efficacy, direct } from './light.mjs';

// Resolve disk crossings, immersion and the instant of closure separately
// from the large, bright upper part of the arc. Sample each bin at center.
function intervals(b,sealed,refine) {
  const edges=[0,sealed,b.covered,b.hidden,b.track.lower,b.track.crossing(b.r),b.track.period/2];
  const sorted=[...new Set(edges)].sort((a,c)=>a-c);
  const pos=[];
  for(let j=1;j<sorted.length;j++) {
    const a=sorted[j-1],span=sorted[j]-a;
    const n=refine*(16+Math.ceil(384*span/b.track.period));
    for(let i=0;i<n;i++)pos.push({t:a+span*(i+.5)/n,dt:span/n});
  }
  return [...pos.slice().reverse().map(({t,dt})=>({t:-t,dt})),{t:0,dt:0},...pos];
}

export function mechanics(b,frames) {
  let work=0,returned=0,drag=0,peakSpeed=0,peakBypass=0,peakPressure=0,wetSeconds=0;
  for(const f of frames) {
    if(f.wet===0)continue;
    const speed=Math.abs(f.v);
    const h=2*b.r*Math.min(.5,f.wet);
    const frontal=Math.PI*h*(2*b.r-h);
    const buoyancy=density*gravity*f.volume*speed*f.dt;
    if(f.v<0)work+=buoyancy;else returned+=buoyancy;
    // Illustrative isolated sphere drag. Confinement and vapor can change Cd.
    drag+=.5*density*.47*frontal*speed**3*f.dt;
    peakSpeed=Math.max(peakSpeed,speed);
    peakBypass=Math.max(peakBypass,f.bypass);
    peakPressure=Math.max(peakPressure,f.pressure);
    wetSeconds+=f.dt;
  }
  return {work,returned,drag,peakSpeed,peakBypass,peakPressure,wetSeconds};
}

// A first-order delay moves the selected share of captured heat into
// luminous ejecta. Initialize at the periodic fixed point and use the
// exact mean output of each bin. Integrated output equals integrated input.
export function delayed(frames,getPower,lag,period) {
  if(!lag)return frames.map(getPower);
  const step=(start,target,dt)=>start+(target-start)*(-Math.expm1(-dt/lag));
  let end=0;
  for(const f of frames)end=step(end,getPower(f),f.dt);
  let p=end/(-Math.expm1(-period/lag));
  return frames.map(f=>{
    const input=getPower(f),next=step(p,input,f.dt);
    const output=f.dt?input+(p-next)*lag/f.dt:p;
    p=next;
    return Math.max(0,output);
  });
}

// Compare the same descent with and without closure of a vapor channel.
// Count only light emitted while the entire photosphere is below the
// rim. This deliberately excludes extra heat during partial contact.
function lighting(s,b,frames,air,closed,name) {
  const period=b.track.period,P=b.star.power,eff=efficacy(b.star.kelvin);
  const fPlume=s.plumePct/100;
  let captured=0,escaping=0;
  for(const f of frames) {
    const below=Math.abs(f.t)<b.hidden;
    const sealed=below&&Math.abs(f.t)<closed;
    // Open end member has a clear line through the whole mouth. A narrow
    // real wake would generally admit less light. Sky transport uses the
    // same directional intensity on the remaining upward rays.
    const cut=sealed?1:Math.max(0,-f.z)/Math.hypot(f.z,b.w);
    const skyW=below?P*(1-cut)/2:0;
    const input=below?P-skyW:0;
    const beam=below?air.rim.beam(cut)*P*eff:0;
    captured+=f.dt*input;
    escaping+=f.dt*skyW;
    f[name]={beam,sealed,input};
  }
  const out=delayed(frames,f=>f[name].input*fPlume,s.lagMin*60,period);
  const budget=captured*(1-fPlume)/period;
  const radiation=.95*sigma*b.area*s.areaPct/100;
  const equilibrium=(budget/radiation)**.25;
  const lakeK=s.thermal==='fixed'?s.lakeK:Math.max(300,Math.min(equilibrium,boiling));
  const lakeW=radiation*lakeK**4;
  const glow=air.rim.lake*efficacy(lakeK)*lakeW;
  let minimum=Infinity,dark=0,plumeJ=0,center=null,best=0,longest=0;
  let stored=0,low=0,high=0;
  for(let i=0;i<frames.length;i++) {
    const f=frames[i],v=f[name];
    v.plume=air.plumePerW*out[i];
    v.lake=glow;
    v.lux=s.background+v.plume+v.lake+f.disk+v.beam;
    v.dark=f.hidden&&v.lux<=s.threshold;
    if(v.dark) {dark+=f.dt;best+=f.dt;longest=Math.max(longest,best);}else best=0;
    if(f.hidden)minimum=Math.min(minimum,v.lux);
    if(f.t===0)center=v;
    // Buffer required if the non-plume heat leaves steadily. Positive
    // residual exports or geothermal imports are also taken as steady.
    stored+=f.dt*(v.input*(1-fPlume)-budget);
    low=Math.min(stored,low);
    high=Math.max(stored,high);
    plumeJ+=out[i]*f.dt;
  }
  const excessJ=Math.abs(budget-lakeW)<=1e-12*budget?0:(budget-lakeW)*period;
  const residual=Math.abs(2*b.hidden*P-escaping-plumeJ-lakeW*period-excessJ)/Math.max(1,P*period);
  if(!(residual<1e-9))throw Error('Hidden energy balance failed');
  const bufferM=(high-low)/(density*cp*100*b.area*s.areaPct/100);
  return {captured,escaping,equilibrium,lakeK,lakeW,excessJ,plumeJ,bufferM,minimum:b.hidden?minimum:null,
    dark,longest,center,glow,residual};
}

export function simulate(s,air,type=s.type,stage=s.stage,keep=true) {
  const b=setup(s,type,stage);
  if(b.reason)return b;
  const sealed=seal(b,s),eff=efficacy(b.star.kelvin);
  const frames=intervals(b,sealed,s.refine).map(({t,dt})=>{
    const f=surface(b,t);
    const hidden=Math.abs(t)<b.hidden;
    const disk=hidden?0:direct(b.star,f.z,air.range,s.opacity,eff);
    return {...f,dt,hidden,disk};
  });
  const mechanical=mechanics(b,frames);
  const flood=lighting(s,b,frames,air,sealed,'flood');
  const open=lighting(s,b,frames,air,0,'open');
  const {track,...geometry}=b;
  return {...geometry,high:track.high,period:track.period,trackTime:track.lower,sealed,mechanical,flood,open,frames:keep?frames:[]};
}

export function study(input={}) {
  const s=settings(input),air=sky(s);
  const main=simulate(s,air);
  const classes=types.map(type=>simulate(s,air,type,1,false));
  return {s,main,classes};
}
