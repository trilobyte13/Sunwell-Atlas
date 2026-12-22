import { gravity, crust } from '../thermal/physics.mjs';
import { rock } from '../../origins/evolution/columns.mjs';

// All material accounts use a common dense melt equivalent so freezing
// cannot create volume. The matrix can support shear even when pores drain.
export const density=2700;
export const surfacePressure=101325;
export const load=z=>gravity*(rock.basalt*Math.min(z,crust)+rock.mantle*Math.max(0,z-crust));

export function feeder(s,young) {
  const depth=s.depthKm*1000, radius=1.1*young.radius;
  const area=Math.PI*radius**2;
  const lithostatic=load(depth), liquid=density*gravity*depth;
  const head=lithostatic-liquid;
  // Gas-filled upper void, zero gauge pressure at the rim. With the
  // allowed strengths the brittle bound lies within the basaltic lid.
  const limit=Math.min(depth,s.strengthMPa*1e6/(2*gravity*rock.basalt));
  const initial=s.initialKm*1000;
  const stock=depth*s.meltPct/100;
  // Darcy velocity in m/s. Permeability in the controls is in 10^-9 m².
  const speed=stock?s.permeability*1e-9*head/(depth*s.viscosity):0;
  // Effective permeability decays as (remaining/initial)^3. Integrate
  // exactly over a geological interval, including the dry limit.
  function remaining(seconds) {
    return stock?stock/Math.sqrt(1+2*speed*seconds/stock):0;
  }
  return {depth,radius,area,lithostatic,liquid,head,limit,initial,stock,speed,remaining};
}

export function basin(b) {
  return {gap:Math.min(b.initial,b.limit),slump:Math.max(b.initial-b.limit,0),
    overflow:0,liquidExport:0,feed:0,vapor:0,circulated:0,fallout:0};
}

// Net fluxes are m of dense rock equivalent over the basin. A drawdown
// beyond the strength limit requires replacement by local wall material.
// Beyond the finite neighborhood this is a demand, not guaranteed supply.
export function transfer(b,a,feed,vapor,circulated,liquidFraction,returnPct=0) {
  const fallout=vapor*returnPct/100;
  const gap=a.gap+(vapor-fallout)-feed;
  const excess=Math.max(0,-gap);
  a.slump+=Math.max(0,gap-b.limit);
  a.gap=Math.min(b.limit,Math.max(0,gap));
  a.overflow+=excess;
  a.liquidExport+=excess*liquidFraction;
  a.feed+=feed;
  a.fallout+=fallout;
  a.vapor+=vapor;
  a.circulated+=circulated;
}

export function balance(b,a) {
  const delta=a.gap-b.initial+a.feed+a.slump+a.fallout-a.vapor-a.overflow;
  return Math.abs(delta)/Math.max(1,b.initial+a.vapor+a.overflow);
}
