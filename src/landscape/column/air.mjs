import { absorbed,capacity } from '../climate/plume.mjs';
import { sigma } from '../../origins/atmosphere.mjs';

const cp=1004.6,L=2.5e6,g=9.80665,Rd=287.04,baseK=298;
const lapse=.0065,tropopause=12000,top=16000;
const tropK=baseK-lapse*tropopause;
const tropP=101325*(tropK/baseK)**(g/(Rd*lapse));

export function environment(z) {
  const t=baseK-lapse*Math.min(z,tropopause);
  const pressure=z<=tropopause?101325*(t/baseK)**(g/(Rd*lapse)):
    tropP*Math.exp(-g*(z-tropopause)/(Rd*tropK));
  return {t,pressure};
}

export function saturation(t,p) {
  const e=611.657*Math.exp(L/461.5*(1/273.16-1/t));
  return e>=p?Infinity:.622*e/(p-e);
}

// Pseudoadiabatic adjustment conserves cp*T + L*q in each pressure layer.
// q is kg water vapor per kg dry air. Condensed liquid is removed.
export function adjust(t,q,p) {
  if(q<=saturation(t,p))return {t,q,rain:0};
  let a=0,b=q;
  for(let i=0;i<32;i++) {
    const rain=(a+b)/2;
    if(q-rain>saturation(t+L*rain/cp,p))a=rain;else b=rain;
  }
  const rain=(a+b)/2;
  return {t:t+L*rain/cp,q:q-rain,rain};
}

// Prescribed rise, with equal amounts of dry inlet air and entrainment
// by the top. Use dry-air mass fractions to track the separate water ledger.
export function ascent(excess,humidity=0.012,levels=32) {
  const dz=top/levels;
  let mass=.5,q=humidity,t=baseK+excess,wet=.5*q,condensed=0,moment=0;
  let base=null,neutral=null;
  for(let j=1;j<=levels;j++) {
    const z=j*dz,ambient=environment(z);
    const entrain=.5/levels;
    const vapor=Math.min(humidity*Math.exp(-z/2500),.8*saturation(ambient.t,ambient.pressure));
    const next=mass+entrain;
    t=((t-g*dz/cp)*mass+ambient.t*entrain)/next;
    q=(q*mass+vapor*entrain)/next;
    wet+=vapor*entrain;
    mass=next;
    const x=adjust(t,q,ambient.pressure);
    t=x.t;q=x.q;
    if(x.rain>0&&base===null)base=z;
    if(t<ambient.t&&neutral===null)neutral=z;
    condensed+=x.rain*mass;
    moment+=x.rain*mass*z;
  }
  return {topK:t,base,neutral,liquid:condensed,waterIn:wet,vaporOut:q*mass,
    height:condensed?moment/condensed:0};
}

export const defaults=Object.freeze({speed:20,tau:.1,rockShare:.001,humidity:.012,
  layerPa:30000,storePa:30000,returnHours:12,emissivity:.8,life:600,rise:10,levels:32});

export function airColumn(radiusKm,options={}) {
  const s={...defaults,...options};
  for(const [key,v] of Object.entries(s)) {
    if(!Object.hasOwn(defaults,key)||!Number.isFinite(v)||v<0)throw RangeError('Invalid '+key);
  }
  if(!(radiusKm>0&&s.speed&&s.storePa&&s.layerPa&&s.returnHours&&s.life&&s.levels)||
    !Number.isInteger(s.levels)||s.rockShare>1||s.emissivity>1||s.humidity>saturation(baseK,101325))
    throw RangeError('Invalid column parameters');
  const area=Math.PI*(1000*radiusKm)**2,absorb=absorbed(s.tau);
  const C=area*s.storePa/g*cp,flow=capacity(radiusKm,s.speed,1,s.layerPa)/cp;
  const conduct=.5*flow*cp,back=C/(3600*s.returnHours);
  let excess=0,water=0,rock=0,waterMoment=0;
  const cool=d=>area*s.emissivity*sigma*((baseK+d)**4-baseK**4);
  const state=()=>({heat:C*excess,water,rock});
  function step(dt,radiation,exhaust,minerals) {
    const input=absorb*radiation+s.rockShare*exhaust,old=excess;
    // Implicit finite heat store. Only outward sensible heat is supplied
    // to climate. Moist enthalpy is redistributed within the rising air.
    const slope=C/dt+conduct+back,target=input+C/dt*old;
    excess=target/slope;
    for(let i=0;i<6;i++)
      excess-=(slope*excess+cool(excess)-target)/(slope+4*area*s.emissivity*sigma*(baseK+excess)**3);
    const profile=ascent(excess,s.humidity,s.levels);
    const vapor=flow*profile.liquid/area,dust=s.rockShare*minerals/area;
    const oldWater=water,oldRock=rock;
    const change=-Math.expm1(-dt/s.life);
    water+=change*(vapor*s.life-water);
    waterMoment+=change*(vapor*s.life*profile.height-waterMoment);
    rock+=change*(dust*s.life-rock);
    return {input,exported:conduct*excess,returned:back*excess,radiated:cool(excess),
      stored:C*(excess-old),excess,profile,water,rock,waterHeight:water?waterMoment/water:0,
      rockHeight:Math.min(top,s.rise*s.life),vapor,dust,
      removedWater:oldWater+dt*vapor-water,removedRock:oldRock+dt*dust-rock};
  }
  return {step,state,area,flow,absorb};
}
