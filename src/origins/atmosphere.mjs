import { radiation } from './radiation.mjs';
import { clamp, sites, span } from './geology.mjs';

export const sigma = 5.670374419e-8;
const freezing = 273.15;
export const gravity = 9.81;
const carbonLoad = 9000; // kg of dry ice per square metre at the dark origin
export const triplePressure=611.66;
export const pressureStock = gravity * carbonLoad; // Pa if the entire stock sublimes
export const fusion=334000; // J/kg, water freezing or thawing
export const latent = 2.45e6; // J per kg of water
export const basal = 0.5; // W/m² engineered background flux

// Integrated conductive equilibrium for water ice with k = 651 / T.
// Thickness is in solid metres. Depth is in liquid-equivalent metres.
export function iceThickness(surfaceK, flux, depth) {
  const conductive = 651 * Math.log(freezing / Math.max(1, surfaceK)) / flux;
  return clamp(conductive, 0, depth / 0.917);
}

// NIST Antoine fit for CO2 over solid, 154.26–195.89 K. Below the fit
// use the Clausius-Clapeyron slope and neglect negligible release.
export function carbonFraction(kelvin) {
  if (kelvin < 90) return 0;
  if (kelvin >= 195.89) return 1;
  const t = Math.max(kelvin, 154.26);
  const p = 1e5 * 10 ** (6.81228 - 1301.679 / (t - 3.494));
  return clamp(p * Math.exp(3031 * (1 / t - 1 / kelvin)) / pressureStock);
}

export function boilingPoint(pressure) {
  // Below the triple point there is no stable exposed liquid.
  if (pressure <= triplePressure) return freezing;
  return 1 / (1 / 373.15 - Math.log(pressure / 101325) / 4890);
}

export function evaporationDemand(t) {
  return Math.max(0, 55 * Math.exp(0.036 * (t - 293)) * (1 - Math.exp((freezing - t) / 4)));
}

// Solve a monotone wet surface balance with a bracketed Newton step.
// Extreme fluxes and the finite-water kink retain a bisection fallback.
// The previous slab temperature is usually very close after half a day.
export function wetRoot(available,rad,store,ceiling,limit,prior) {
  let lo=freezing, hi=ceiling;
  let t=prior>lo && prior<hi?prior:(lo+hi)*0.5;
  for (let i=0;i<48;i++) {
    const scale=55*Math.exp(0.036*(t-293)), cold=Math.exp((freezing-t)/4);
    const demand=scale*(1-cold), square=t*t;
    const error=available-rad*square*square-store*t-Math.min(limit,demand);
    if (Math.abs(error)<1e-8) return t;
    if (error>0) lo=t;
    else hi=t;
    if (hi-lo<1e-11) return hi;
    const slope=store+4*rad*square*t+(demand<limit?0.036*demand+0.25*scale*cold:0);
    const next=t+error/slope;
    t=i<10 && next>lo && next<hi?next:(lo+hi)*0.5;
  }
  return hi;
}

// Solve the steady surface loss with a bounded evaporative sink. Any
// surplus at boiling goes into phase change, limited by water inventory.
export function waterBalance(flux, emissivity, pressure, depth, storage=0, previous=0) {
  const rad = emissivity * sigma;
  const dry = (flux / rad) ** 0.25;
  const boil = boilingPoint(pressure);
  if (!depth || dry <= freezing) return { t: dry, evaporation: 0, boiling: false };
  const residual = t => flux - rad * t ** 4 - storage * (t-previous);
  const demand = evaporationDemand;
  let hi = Math.min(boil, Math.max(dry, previous));
  const boiling = residual(hi) >= demand(hi) && pressure > triplePressure;
  if (!boiling && pressure > triplePressure) {
    hi=wetRoot(flux+storage*previous,rad,storage,hi,Infinity,previous);
  }
  // Below triple pressure allocate excess energy to sublimation.
  const changeHeat=pressure<=triplePressure?latent+fusion:latent;
  const evaporation = clamp(residual(hi) * 86400 / changeHeat, 0, depth * 1000);
  let t = hi;
  if (evaporation >= depth*1000 || !storage) {
    if (!storage) t = (Math.max(0, flux - evaporation * changeHeat / 86400) / rad) ** 0.25;
    else {
      t = previous;
      for (let i=0;i<6;i++) t += (residual(t)-evaporation*changeHeat/86400)/(storage+4*rad*t**3);
    }
  }
  return { t, evaporation, boiling };
}

// Hypsometric height adjustment for a CO₂ column. Renormalize after
// elevation correction to preserve the total mass released by sublimation.
export function dryPressure(z, temperatures, mean) {
  const weights = new Float64Array(z.length);
  let total = 0;
  for (let k=0;k<z.length;k++) {
    const scaleHeight = 188.9 * Math.max(90, temperatures[k]) / gravity;
    weights[k] = Math.exp(-Math.max(0,z[k])/scaleHeight);
    total += weights[k];
  }
  for (let k=0;k<z.length;k++) weights[k] *= mean*z.length/total;
  return weights;
}

// Approximate saturation column in mm from vapor pressure, the specific
// gas constant for water vapor and the effective thickness of the layer.
export function saturation(t, depth, pressure) {
  const vapor = 611.66*Math.exp((t < freezing ? 6139 : 5420)*(1/freezing-1/t));
  return Math.min(vapor,pressure)*depth/(461.5*t);
}

// Partition accumulated liquid equivalent using surface temperature.
// The transition from 30.2 to 35.6 °F approximates mixed precipitation.
export function precipitation(sky, state) {
  const rain = new Float32Array(sky.temperature.length);
  const snow = new Float32Array(rain.length);
  for (let k=0; k<rain.length; k++) {
    const amount = state[4*k+3];
    rain[k] = sky.hydrostatic?.[k]<=triplePressure ? 0 : amount * clamp((sky.temperature[k] - (freezing-1))/3);
    snow[k] = amount - rain[k];
  }
  return { rain, snow };
}

export const emitterHeight=16*1.5*Math.SQRT1_2*(3000/1500)**2;
export const luminosity=Math.PI*1.5**2*sigma*3000**4;

export function surface(config, ground, wells=sites(config), background) {
  const count = ground.z.length;
  const field = () => new Float32Array(count);
  const geothermal = field(), frost = field(), ice = field();
  const temperature = new Float64Array(count), evaporation = field(), boiling = new Uint8Array(count);
  // Same isotropic, day-averaged geometric dilution as the Atlas direct
  // component. The red emitters have a 1.5 mi diameter and 3000 K.
  const h=emitterHeight;
  const incident = radiation(config.width,config.height,(config.miles??span)/config.width,wells,h,luminosity);
  let released = 0;
  for (let k = 0; k < count; k++) {
    geothermal[k] = basal + 1.5 * ground.heat[k];
    const reference = ((geothermal[k] + 0.63 * incident[k]) / sigma) ** 0.25;
    // Local equilibrium columns supply a shared background atmosphere.
    // The reservoir is partitioned afresh at each geological snapshot.
    temperature[k] = reference;
    frost[k] = carbonLoad * (1 - carbonFraction(reference));
    released += carbonLoad - frost[k];
  }
  const pressure = background ?? released * gravity / count;
  const emissivity = 1 - 0.30 * pressure / pressureStock;
  const local = dryPressure(ground.z, temperature, pressure);
  const incidentHeat = new Float64Array(count), sublimating=new Uint8Array(count);
  for (let k = 0; k < count; k++) {
    const depth = ground.depth[k], height = Math.max(0, ground.z[k]);
    const flux = incidentHeat[k] = geothermal[k] + (depth ? 0.71 : 0.68) * incident[k];
    const balance = waterBalance(flux, emissivity, local[k], depth);
    temperature[k] = balance.t - 0.0065 * Math.min(height, 8500) * (pressure / pressureStock);
    boiling[k] = Number(balance.boiling);
    evaporation[k] = balance.evaporation;
    ice[k] = iceThickness(temperature[k], geothermal[k], depth);
    // The current mask is fixed for one weather run. A warm, exposed
    // low-pressure column can sublime even if its ice skin is unresolved.
    sublimating[k]=Number(depth>0 && local[k]<=triplePressure && !ice[k]);
  }
  return { wells, incident, sublimating, temperature, evaporation, pressure, frost, ice, boiling,
    incidentHeat, geothermal, emissivity, hydrostatic:local, dry:local.slice(), local:local.slice(),
    anomaly:field(), cloud:field(), airWarming:field(), airEnergy:new Float64Array(count),
    gasFraction: pressure / pressureStock, boilingK: boilingPoint(pressure) };
}
