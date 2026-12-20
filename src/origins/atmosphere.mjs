import { clamp, coordinates, sites, span } from './geology.mjs';

export const sigma = 5.670374419e-8;
const freezing = 273.15;
export const gravity = 9.81;
const carbonLoad = 9000; // kg of dry ice per square metre at the dark origin
const pressureStock = gravity * carbonLoad; // Pa if the entire stock sublimes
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
  if (pressure <= 611.66) return freezing;
  return 1 / (1 / 373.15 - Math.log(pressure / 101325) / 4890);
}

// Solve the steady surface loss with a bounded evaporative sink. Any
// surplus at boiling goes into phase change, limited by water inventory.
export function waterBalance(flux, emissivity, pressure, depth, storage=0, previous=0) {
  const rad = emissivity * sigma;
  const dry = (flux / rad) ** 0.25;
  const boil = boilingPoint(pressure);
  if (!depth || dry <= freezing) return { t: dry, evaporation: 0, boiling: false };
  const residual = t => flux - rad * t ** 4 - storage * (t-previous);
  const demand = t => Math.max(0, 55 * Math.exp(0.036 * (t - 293)) * (1 - Math.exp((freezing - t) / 4)));
  let lo = freezing, hi = Math.min(boil, Math.max(dry, previous));
  const boiling = residual(hi) >= demand(hi) && pressure > 611.66;
  if (!boiling && pressure > 611.66) {
    for (let i = 0; i < 36; i++) {
      const mid = (lo + hi) * 0.5;
      if (residual(mid) > demand(mid)) lo = mid;
      else hi = mid;
    }
  }
  // Below triple pressure allocate excess energy to sublimation.
  const evaporation = clamp(residual(hi) * 86400 / latent, 0, depth * 1000);
  let t = hi;
  if (evaporation >= depth*1000 || !storage) {
    if (!storage) t = (Math.max(0, flux - evaporation * latent / 86400) / rad) ** 0.25;
    else {
      t = previous;
      for (let i=0;i<6;i++) t += (residual(t)-evaporation*latent/86400)/(storage+4*rad*t**3);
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
    rain[k] = amount * clamp((sky.temperature[k] - (freezing-1))/3);
    snow[k] = amount - rain[k];
  }
  return { rain, snow };
}

export function surface(config, ground) {
  const wells = sites(config), count = ground.z.length;
  const field = () => new Float32Array(count);
  const incident = field(), geothermal = field(), frost = field(), ice = field();
  const temperature = field(), evaporation = field(), boiling = new Uint8Array(count);
  // Same isotropic, day-averaged geometric dilution as the Atlas direct
  // component. The twin red emitters have a 1.5 mi diameter and 3000 K.
  const h = 16 * 1.5 * Math.SQRT1_2 * (3000 / 1500) ** 2;
  const luminosity = Math.PI * 1.5 ** 2 * sigma * 3000 ** 4;
  let released = 0;
  for (let k = 0; k < count; k++) {
    const [x, y] = coordinates(config, k);
    for (const site of wells) {
      const r = Math.max(h / 16, Math.hypot(x - site.x, y));
      incident[k] += site.power * luminosity * h / (4 * Math.PI ** 2 * r * (r * r + h * h));
    }
    geothermal[k] = basal + 1.5 * ground.heat[k];
    const reference = ((geothermal[k] + 0.63 * incident[k]) / sigma) ** 0.25;
    // Local equilibrium columns supply a shared background atmosphere.
    // The reservoir is partitioned afresh at each geological snapshot.
    temperature[k] = reference;
    frost[k] = carbonLoad * (1 - carbonFraction(reference));
    released += carbonLoad - frost[k];
  }
  const pressure = released * gravity / count;
  const emissivity = 1 - 0.30 * pressure / pressureStock;
  const local = dryPressure(ground.z, temperature, pressure);
  const incidentHeat = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const depth = ground.depth[k], height = Math.max(0, ground.z[k]);
    const flux = incidentHeat[k] = geothermal[k] + (depth ? 0.71 : 0.68) * incident[k];
    const balance = waterBalance(flux, emissivity, local[k], depth);
    temperature[k] = balance.t - 0.0065 * Math.min(height, 8500) * (pressure / pressureStock);
    boiling[k] = Number(balance.boiling);
    evaporation[k] = balance.evaporation;
    ice[k] = iceThickness(temperature[k], geothermal[k], depth);
  }
  return { wells, incident, temperature, evaporation, pressure, frost, ice, boiling,
    incidentHeat, emissivity, dry:local, local:local.slice(), airWarming:field(), airEnergy:new Float64Array(count),
    gasFraction: pressure / pressureStock, boilingK: boilingPoint(pressure) };
}

// A plume spreads in the free atmosphere. Opposing momenta cancel near
// the weaker well. Surface air is drawn inward and diverted by relief.
export function circulation(config, ground, sky) {
  const { width, height } = config, count = width * height, miles = span / width;
  const velocity = new Float32Array(4 * count);
  const faces = new Float32Array(4 * count);
  const params = new Float32Array(4 * count);
  const dominance = new Float32Array(count);
  const heightAt = k => Math.max(0, ground.z[k]);
  for (let k = 0; k < count; k++) {
    const [x, y] = coordinates(config, k);
    const i = 4 * k;
    let u = 0, v = 0, sum = 0;
    for (const well of sky.wells) {
      const r = Math.hypot(x - well.x, y);
      const momentum = well.power / (1 + (r / 40) ** 2);
      const scale = 37 * Math.sqrt(sky.gasFraction) * momentum / Math.hypot(9, r);
      u += scale * (x - well.x);
      v += scale * y;
      sum += momentum;
      dominance[k] += Math.sign(well.x) * momentum;
    }
    if (sum > 0) dominance[k] /= sum;
    velocity[i] = -0.48 * u;
    velocity[i+1] = -0.48 * v;
    velocity[i+2] = u;
    velocity[i+3] = v;
  }
  // Each face has one signed velocity, shared by its two neighbors.
  // A closed perimeter lets us check the water inventory exactly.
  let maxFlow = 0;
  for (let k = 0; k < count; k++) {
    const i = k * 4;
    for (let c = 0; c < 4; c++) {
      const vertical = c % 2;
      if (vertical ? k >= count - width : k % width === width - 1) continue;
      const j = k + (vertical ? width : 1);
      const jump = Math.abs(heightAt(k) - heightAt(j));
      const drag = Math.exp(-jump / (c < 2 ? 1400 : 8500));
      faces[i+c] = 0.5 * (velocity[i+c] + velocity[4*j+c]) * drag;
    }
  }
  // Use actual outward flux, separately for each layer. This limits every
  // column's loss to 80% of its inventory without fourfold oversampling.
  for (let k=0;k<count;k++) for (const c of [0,2]) {
    const i=k*4+c;
    const out=Math.max(0,faces[i])+Math.max(0,faces[i+1])+
      (k%width ? Math.max(0,-faces[i-4]) : 0) +
      (k>=width ? Math.max(0,-faces[i-4*width+1]) : 0);
    maxFlow=Math.max(maxFlow,out);
  }
  const steps = Math.max(48, Math.ceil(24*maxFlow/(0.8*miles)));
  const dt = 24 / steps;
  for (let k = 0; k < count; k++) {
    const i = 4 * k, east = faces[i], south = faces[i+1];
    const west = k % width ? faces[i-4] : 0;
    const north = k >= width ? faces[i-4*width+1] : 0;
    const convergence = Math.max(0, west - east + north - south) / miles;
    const rise = (j, speed) => speed > 0 ? speed * Math.max(0, heightAt(j) - heightAt(k)) : 0;
    const lift = (rise(k+1, east) + rise(k-1, -west)
      + rise(k+width, south) + rise(k-width, -north)) / (miles * 1800);
    const t = sky.temperature[k]+sky.airWarming[k];
    const p = sky.local[k];
    params[i] = sky.evaporation[k] / steps;
    params[i+1] = saturation(t, 1300, p);
    // A rising parcel cools as it expands to the outflow pressure.
    // Terrain forces further ascent. Vapor above saturation becomes
    // suspended condensate, so it can travel before reaching the ground.
    const upperP = 0.28*p;
    const upperT = Math.max(50,t * 0.28**0.22 - 0.0055*heightAt(k));
    params[i+2] = saturation(upperT, 1200, upperP);
    params[i+3] = 1 - Math.exp(-dt * (0.02 + convergence + lift + Math.min(2, sky.evaporation[k] / 35)));
    for (let c = 0; c < 4; c++) {
      const previous = c % 2 ? (k >= width ? faces[i-4*width+c] : 0) : (k % width ? faces[i-4+c] : 0);
      velocity[i+c] = 0.5 * (faces[i+c] + previous);
    }
  }
  for (let j = 0; j < faces.length; j++) faces[j] *= dt / miles;
  return { width, height, velocity, dominance, faces, params, steps, fallout: 1 - Math.exp(-dt / 2) };
}
