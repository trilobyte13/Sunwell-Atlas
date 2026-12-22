// Stocks are kg/m², energy J/m², heights metres and time Myr.
// These are test parameters for a closed column, not calibrated rock properties.
export const rock = Object.freeze({
  mantle:3300, water:1000, basalt:2850, light:2700, dense:3550, root:3250,
  meltFraction:0.20, yield:0.42, extractionCost:1.2e6, remeltCost:0.55e6,
  energyPerMelt:3.1e6, heatCapacity:1000, expansion:3e-5,
  cooling:18, foundering:5, flexure:0.12, strengthening:27,
  referenceDepth:20000, minimumRoot:40000, minimumStrength:0.75,
});

export function columns(size) {
  const names = ['input','basalt','light','firstLight','dense','root','strengthened',
    'returned','supplied','spent','heat','lost','sag','disrupted','processed'];
  return Object.fromEntries(names.map(name => [name, new Float64Array(size)]));
}

// A positive thickness replaces dense mantle. Count this once when loading
// the plate. The entire small basin uses a submerged reference density.
const contrast = rock.mantle - rock.water;
const support = density => (rock.mantle - density) / (density * contrast);
const basalt = support(rock.basalt), light = support(rock.light);
const dense = support(rock.dense), root = support(rock.root);
export function coldSupport(c,i) {
  return basalt*c.basalt[i] + light*c.light[i] + dense*c.dense[i] + root*c.root[i];
}
export function crustDepth(c,i) {
  return c.basalt[i]/rock.basalt + c.light[i]/rock.light + c.dense[i]/rock.dense;
}
export const thermalLift = joules => rock.expansion * joules / (rock.mantle*rock.heatCapacity);

// Each prescribed pulse taps a finite parcel. Wet remelting acts on the
// buried fraction of the pulse. No pre-existing crust is consumed twice.
export function emplace(c,i,source,energy,hydration,first,strip=true) {
  c.input[i] += source;
  c.supplied[i] += energy;
  const melt = Math.min(source*rock.meltFraction, energy/rock.extractionCost);
  const left = energy - melt*rock.extractionCost;
  const depth = crustDepth(c,i) + 0.5*melt/rock.basalt;
  const burial = Math.min(1, Math.max(0, (depth-4000)/12000));
  const reworked = Math.min(melt*0.65*hydration*burial, left/rock.remeltCost);
  const felsic = reworked*rock.yield;
  const used = melt*rock.extractionCost + reworked*rock.remeltCost;
  c.spent[i] += used;
  c.heat[i] += energy - used;
  c.processed[i] += melt;
  c.basalt[i] += melt - reworked;
  c.light[i] += felsic;
  if (first) c.firstLight[i] += felsic;
  c.dense[i] += reworked - felsic;

  // Reheating can strip older depleted mantle before the new residue joins.
  const dose = melt/(rock.referenceDepth*rock.basalt);
  const damage = strip ? 1.1*dose : 0;
  const survival = Math.exp(-damage);
  const stripped = c.root[i]*(1-survival);
  c.disrupted[i] += stripped;
  c.strengthened[i] *= survival;
  if (c.inherited) c.inherited[i] *= survival;
  const residue = melt*(1/rock.meltFraction - 1);
  // Integrate uniform addition during concurrent removal. Otherwise the
  // last whole substep incorrectly escapes all damage.
  const deposited = residue*0.86*hydration;
  const retained = deposited*(damage ? -Math.expm1(-damage)/damage : 1);
  c.disrupted[i] += deposited - retained;
  c.root[i] += retained - stripped;
  // Includes unused source, residual mantle that escapes and older stripped rock.
  c.returned[i] += source - melt - retained + stripped;
}

// Exact unforced interval. Integrate the time-dependent load from the
// sinking dense layer, and strength rate 1 / (1 + thermalLift / 450 m).
export function interval(dt) {
  const cooling = -Math.expm1(-dt/rock.cooling);
  const foundering = -Math.expm1(-dt/rock.foundering);
  const flex = -Math.expm1(-dt/rock.flexure);
  const lag = (1/rock.dense-dense) * (rock.flexure/(rock.foundering-rock.flexure)
    * (flex-foundering) - (1-flex)*foundering);
  return {dt,cooling,foundering,flex,lag};
}

export function relax(c,i,{dt,cooling,foundering,flex,lag}) {
  const initialDense = c.dense[i];
  const initialHeat = thermalLift(c.heat[i]);
  const sink = initialDense*foundering;
  c.dense[i] -= sink;
  c.returned[i] += sink;
  const released = c.heat[i]*cooling;
  c.heat[i] -= released;
  c.lost[i] += released;
  // Cool, retained residue progressively stiffens. Thermal damage is also
  // accounted for by stripping when another feeder crosses this column.
  const coolTime = dt + rock.cooling*Math.log1p(-initialHeat*cooling/(450+initialHeat));
  c.strengthened[i] += (c.root[i]-c.strengthened[i]) * -Math.expm1(-coolTime/rock.strengthening);
  const equilibriumSag = crustDepth(c,i) - coldSupport(c,i);
  c.sag[i] += (equilibriumSag-c.sag[i])*flex + initialDense*lag;
}

export function budget(c,cellM2) {
  const out = {};
  for (const name of ['input','processed','basalt','light','firstLight','dense','root',
    'returned','disrupted','supplied','spent','heat','lost']) {
    let sum = 0;
    for (const value of c[name]) {
      if (!(value >= 0 && Number.isFinite(value))) throw Error('Invalid stock ' + name);
      sum += value;
    }
    out[name] = sum*cellM2;
  }
  out.massError = Math.abs(out.input - out.basalt - out.light - out.dense - out.root - out.returned) /
    Math.max(1,out.input);
  out.heatError = Math.abs(out.supplied - out.spent - out.heat - out.lost) / Math.max(1,out.supplied);
  if (!(out.massError < 1e-10 && out.heatError < 1e-10)) throw Error('Column budget did not close');
  return out;
}
