import { sigma } from '../../origins/atmosphere.mjs';
import { mile } from '../thermal/physics.mjs';

// CIE photopic observer, 380 to 780 nm sampled at 10 nm. Planck
// exitance per unit wavelength, integrated before conversion to lm/W.
const V=[.000039,.00012,.000396,.00121,.004,.0116,.023,.038,.06,.09098,
  .13902,.20802,.323,.503,.71,.862,.954,.99495,.995,.952,.87,.757,
  .631,.503,.381,.265,.175,.107,.061,.032,.017,.00821,.004102,.002091,
  .001047,.00052,.000249,.00012,.00006,.00003,.000015];
export function efficacy(t) {
  let sum=0;
  for(let i=0;i<V.length;i++) {
    const lambda=(380+10*i)*1e-9;
    sum+=V[i]*3.74177185e-16/(lambda**5*Math.expm1(0.014387769/(lambda*t)));
  }
  return 683*sum*1e-8/(sigma*t**4);
}

const H=8000;
const pi=Math.PI;
// Extinction in an exponential, horizontally uniform atmosphere, even
// for almost horizontal rays. Distances and heights in metres.
export function transmission(length,a,b,optical) {
  const x=Math.abs(a-b)/H;
  const mean=Math.exp(-Math.min(a,b)/H)*(x<1e-8?1:-Math.expm1(-x)/x);
  return Math.exp(-optical*length/H*mean);
}
export const phase=cos=>3*(1+cos*cos)/(16*pi);

// Single Rayleigh scattering. Split the atmosphere at the vertical
// bisector. Integrate in solid angle and length from the closer end in
// plan view to remove BOTH inverse-square singularities. Returns the
// horizontal illuminance per lumen of isotropic emission and, for a
// ground source, the weights by upward direction for the shaft and lake.
export function scatter(range,height,optical,refine=1) {
  const n=48*refine, az=16*refine, steps=36*refine;
  const bins=new Float64Array(n);
  let isotropic=0,lake=0;
  if(optical>0) for(const fromSource of [false,true]) {
    const start=fromSource?height:0;
    for(let j=start?-n:0;j<n;j++) {
      const mu=(j+.5)/n,sin=Math.sqrt(1-mu*mu);
      for(let a=0;a<az;a++) {
        const forward=sin*Math.cos(pi*(a+.5)/az);
        const stop=Math.min(8*range,mu>0?(14*H-start)/mu:-start/mu,
          forward>0?range/(2*forward):Infinity);
        if(stop<=0)continue;
        const stretch=Math.log1p(stop/1500);
        let last=0;
        for(let k=1;k<=steps;k++) {
          const end=1500*Math.expm1(stretch*k/steps);
          const l=(last+end)/2,dl=end-last;
          last=end;
          const z=start+l*mu;
          const dz=z-(fromSource?0:height);
          const other2=range*range+l*l*sin*sin-2*range*l*forward+dz*dz;
          const other=Math.sqrt(other2);
          const incoming=fromSource?l:other,outgoing=fromSource?other:l;
          const up=(z-height)/incoming;
          const cos=(range*range+height*height-l*l-other2)/(2*l*other);
          const v=optical/H*Math.exp(-z/H)*dl*phase(cos)*(z/outgoing)*
            transmission(incoming,height,z,optical)*transmission(outgoing,0,z,optical)/
            (2*n*az*other2);
          isotropic+=v;
          if(!height) {
            bins[Math.min(n-1,Math.floor(n*up))]+=v;
            lake+=4*Math.max(0,up)*v;
          }
        }
      }
    }
  }
  const sums=new Float64Array(n+1);
  for(let i=n-1;i>=0;i--) sums[i]=sums[i+1]+bins[i];
  // A clear hole restricts escaping directions. The intensity inside
  // that cone is unchanged. The origin of the far-field beam is the rim.
  function beam(cut) {
    const x=Math.min(1,Math.max(0,cut))*n,i=Math.floor(x);
    return i===n?0:sums[i]-(x-i)*bins[i];
  }
  return {isotropic,lake,beam};
}

export function point(range,h,optical) {
  const d=Math.hypot(range,h);
  return h*transmission(d,0,h,optical)/(4*pi*d**3);
}

// Horizontal direct illuminance. Integrate the projected stellar disk
// in strips with extinction for each elevation. At the rim the whole
// disk disappears only after the top passes below local ground level.
export function direct(star,z,range,optical,eff) {
  if(z<=-star.radius)return 0;
  const d=Math.hypot(z,range);
  const a=star.radius*range/d;
  let sum=0,weight=0;
  for(let i=0;i<48;i++) {
    const u=(i+.5)/24-1,h=z+a*u;
    const w=Math.sqrt(1-u*u);
    if(h>0)sum+=w*h*transmission(d,0,h,optical);
    weight+=w;
  }
  return eff*star.power*sum/(weight*4*pi*d**3);
}

export function sky(s) {
  const range=s.distanceMi*mile,h=s.plumeKm*1000;
  const rim=scatter(range,0,s.opacity,s.refine);
  const plume=scatter(range,h,s.opacity,s.refine);
  return {range,rim,plumePerW:efficacy(s.plumeK)*(plume.isotropic+point(range,h,s.opacity)),
    lakePerW:efficacy(s.lakeK)*rim.lake};
}
