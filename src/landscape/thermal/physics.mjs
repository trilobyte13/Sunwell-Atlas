import { rock } from '../../origins/evolution/columns.mjs';

export const year = 31557600, mile = 1609.344, oceanK = 273.15;
export const depth = 200000, crust = 8000, maxK = 2600;
export const cp = rock.heatCapacity, latent = 400000, conductivity = 3.3;
export const gravity = 9.81, adiabatic = 0.0004;
const activation = 300000 / 8.314;

// Dry peridotite solidus from Katz et al. (2003), P in GPa. A linear
// melt fraction over an illustrative interval approximates the phase loop.
export function material(z) {
  const pressure = gravity * (rock.basalt*Math.min(z,crust) + rock.mantle*Math.max(0,z-crust)) / 1e9;
  const isCrust = z<crust;
  const solidus = isCrust ? 1253 : 273.15+1085.7+132.9*pressure-5.1*pressure**2;
  const span = isCrust ? 220 : 380;
  const density = isCrust ? rock.basalt : rock.mantle;
  return {density,solidus,span,begin:cp*solidus,end:cp*(solidus+span)+latent};
}

export function enthalpy(m,t) {
  return cp*t + latent*Math.max(0,Math.min(1,(t-m.solidus)/m.span));
}
export function temperature(m,h) {
  if(h<=m.begin) return h/cp;
  if(h>=m.end) return (h-latent)/cp;
  return m.solidus+(h-m.begin)/(cp+latent/m.span);
}
export function fraction(m,h) {
  return Math.max(0,Math.min(1,(h-m.begin)/(m.end-m.begin)));
}

export function viscosity(t,melt) {
  // Effective solid matrix viscosity. The floor bounds the mixing law
  // and should not be interpreted as liquid magma viscosity.
  return Math.max(1e17,Math.min(1e26,1e20*Math.exp(activation*(1/t-1/1623)-20*melt)));
}

export function geotherm(z,hot) {
  const base = hot ? 1623 : 473;
  return oceanK+(base-oceanK)*Math.min(1,z/80000)+adiabatic*Math.max(0,z-80000);
}

// Vertical mixing-length closure. Only an unstable gradient moves extra
// heat upward. No enhancement through an intact cold lid. The plume scale
// and threshold are physical scenario parameters, independent of grid size.
const diffusivity = conductivity/(rock.mantle*cp);
const rayleighScale = rock.mantle*gravity*rock.expansion*80000**4/diffusivity;
export function enhancement(excessGradient,eta) {
  if(excessGradient<=0) return 0;
  const ra = rayleighScale*excessGradient/eta;
  return Math.max(0,Math.min(31,Math.cbrt(ra/1000)-1));
}
