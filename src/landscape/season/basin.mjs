import { material, enthalpy, temperature, fraction } from '../thermal/physics.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { density } from '../magma/feeder.mjs';
import { boiling, vaporLatent } from '../magma/surface.mjs';
import { efficacy } from '../descent/light.mjs';

const lava=material(0),initial=1500,reference=enthalpy(lava,initial),ceiling=enthalpy(lava,boiling);
const environment=300,eps=.95,expansion=3e-5;
// Table is for emitted lumens per watt, not a temperature average.
const photopic=Float64Array.from({length:340},(_,i)=>efficacy(Math.max(300,i*10)));
function lumens(t) {
  const k=Math.floor(t/10);
  return photopic[k]+(photopic[k+1]-photopic[k])*(t/10-k);
}

// Ring volumes are fixed in dense-rock equivalent. A deep reserve at
// 1500 K replaces any material lost from the active top. Record the
// necessary drawdown and debit outgoing material's excess enthalpy.
export function basin(s,src) {
  const radius=s.radiusKm*1000,area=Math.PI*radius**2,n=s.grid*24,dr=radius/n;
  const width=Math.max(src.star.radius*2,src.depth/2);
  const length=Math.min(10000,radius/10);
  const mass=density*s.mixDepth;
  const vector=()=>new Float64Array(n);
  const weights=vector(),a=vector(),h=vector().fill(reference),temp=vector().fill(initial);
  const lower=vector(),diag=vector(),upper=vector(),melt=vector().fill(1);
  const led={input:0,emission:0,vapor:0,ejecta:0,vaporKg:0,overflowKg:0,liquidKg:0};
  const norm=1-Math.exp(-((radius/width)**2));
  for(let i=0;i<n;i++) {
    a[i]=Math.PI*dr*dr*(2*i+1);
    weights[i]=(Math.exp(-((i*dr/width)**2))-Math.exp(-(((i+1)*dr/width)**2)))/norm;
  }
  function energy() {
    let stock=0;
    for(let i=0;i<n;i++)stock+=a[i]*mass*(h[i]-reference);
    return stock;
  }
  function mix(dt) {
    if(!s.speed)return;
    // The same mass exchanges in opposite directions through a ring
    // boundary. Implicit tridiagonal solve conserves mass-weighted heat.
    let inner=0;
    for(let i=0;i<n;i++) {
      const outer=i===n-1?0:dt*s.speed*length*2*Math.PI*(i+1)*(melt[i]+melt[i+1])/2;
      lower[i]=-inner/a[i];upper[i]=-outer/a[i];
      diag[i]=1+(inner+outer)/a[i];
      inner=outer;
    }
    for(let i=1;i<n;i++) {
      const q=lower[i]/diag[i-1];
      diag[i]-=q*upper[i-1];
      h[i]-=q*h[i-1];
    }
    h[n-1]/=diag[n-1];
    for(let i=n-2;i>=0;i--)h[i]=(h[i]-upper[i]*h[i+1])/diag[i];
  }
  function advance(dt,deepJ,lightJ,z,displaced) {
    // For overhead illumination distribute the exact solid angle of
    // concentric disks. Use a stellar-radius floor at partial emergence.
    const altitude=Math.max(z,src.star.radius);
    const whole=1-altitude/Math.hypot(altitude,radius);
    let last=1;
    for(let i=0;i<n;i++) {
      const next=altitude/Math.sqrt(altitude**2+((i+1)*dr)**2);
      h[i]+=(deepJ*weights[i]+lightJ*(last-next)/whole)/(mass*a[i]);
      last=next;
    }
    led.input+=deepJ+lightJ;
    mix(dt);
    let optical=0,vol=0,vaporJ=0,areaMelt=0,meanExcess=0;
    for(let i=0;i<n;i++) {
      const t=temperature(lava,Math.min(h[i],ceiling));
      const mobile=fraction(lava,h[i]);
      // An intact lid admits little heat from depth. Treat 0.5% of
      // each frozen ring as cracks, with full exposure at liquidus.
      const exposed=.005+.995*mobile;
      const outgoing=eps*sigma*exposed*(t**4-environment**4)*dt;
      h[i]-=outgoing/mass;
      led.emission+=outgoing*a[i];
      optical+=lumens(t)*outgoing*a[i]/dt;
      if(h[i]>ceiling) {
        vaporJ+=(h[i]-ceiling)*mass*a[i];
        h[i]=ceiling;
      }
      melt[i]=fraction(lava,h[i]);
      temp[i]=temperature(lava,h[i]);
      vol+=a[i]*s.mixDepth*expansion*(temp[i]-initial);
      areaMelt+=a[i]*melt[i];
      meanExcess+=a[i]*(h[i]-reference);
    }
    led.vapor+=vaporJ;
    led.vaporKg+=vaporJ/(vaporLatent+ceiling-reference);
    const gapBefore=s.gapM+((led.vaporKg+led.overflowKg)/density-vol-displaced)/area;
    const overflowKg=Math.max(0,-gapBefore)*area*density;
    if(overflowKg>0) {
      const f=overflowKg/(area*mass);
      if(f>1)throw RangeError('The active layer cannot supply the modeled overflow. Increase the layer depth or basin radius.');
      led.overflowKg+=overflowKg;
      led.liquidKg+=overflowKg*areaMelt/area;
      led.ejecta+=overflowKg*meanExcess/area;
      for(let i=0;i<n;i++) {
        h[i]+=f*(reference-h[i]);
        temp[i]=temperature(lava,h[i]);
        melt[i]=fraction(lava,h[i]);
      }
    }
    return {gap:Math.max(0,gapBefore),optical,vaporJ,overflowKg,areaMelt:areaMelt/area};
  }
  return {radius,area,h,temp,melt,led,energy,advance};
}
