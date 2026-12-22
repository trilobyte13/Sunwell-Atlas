// Compare identical cell locations in two legacy histories. All relief terms
// are signed metres relative to the contemporaneous sea, before rounding.
import { validate } from '../src/origins/model.mjs';
import { evolveHistory } from '../src/origins/history.mjs';
import { coordinates } from '../src/origins/region.mjs';

const terms = ['cooling', 'emplacement', 'flexure', 'erosion', 'deposition', 'sea', 'net'];
const dates = [160, 255, 350, 500, 2000];

function coast(s, prior, current, fixed, paused, onCell) {
  const rows = ['West', 'East'].map(side => ({
    side, from: prior.age, to: s.age, drowned: 0, alsoUnderwater: 0, drownedAfterPause: 0,
    ...Object.fromEntries(terms.map(k => [k, 0])),
  }));
  const a = prior.ground, b = current.ground;
  for (let i = 0; i < b.z.length; i++) {
    if (a.z[i] < 0 || b.z[i] >= 0) continue;
    const [x, y] = coordinates(s, i);
    const row = rows[Number(x >= 0)];
    const cut = b.removed[i] - a.removed[i];
    const parts = {
      cooling: 1850 * (b.heat[i] - a.heat[i]),
      emplacement: b.crust[i] - a.crust[i],
      flexure: a.sag[i] - b.sag[i],
      erosion: -cut, deposition: b.sediment[i] - a.sediment[i] + cut,
      sea: a.level - b.level, net: b.z[i] - a.z[i],
    };
    const {net, ...causes} = parts;
    const residual = Object.values(causes).reduce((a,b) => a+b, 0) - net;
    if (!(Math.abs(residual) < 1e-6)) throw Error('Unattributed coastal change at cell ' + i);
    row.drowned++;
    row.alsoUnderwater += Number(fixed.ground.z[i] < 0);
    row.drownedAfterPause += Number(paused.ground.z[i] < 0);
    for (const key of terms) row[key] += parts[key];
    onCell?.({from:prior.age, to:s.age, side:row.side, i, x, y, ...parts,
      finalHeight:b.z[i], finalNoErosion:fixed.ground.z[i], finalPaused:paused.ground.z[i]});
  }
  for (const row of rows) {
    for (const key of terms) row[key] = row.drowned ? row[key] / row.drowned : null;
  }
  return rows;
}

export function controls(onCell) {
  const series = [], transitions = [], cache = {}, control = {};
  let prior;
  for (const age of dates) {
    const s = validate({history:true, count:2, separation:500, seed:48, detail:384, age});
    const current = evolveHistory(s, cache);
    const fixed = evolveHistory({...s, erosionUntil:0}, control);
    for (const run of [current, fixed]) {
      const {history:h, ground:g} = run;
      series.push({age, erosion:run===current, landMi2:h.land, seaM:g.level, highM:h.high,
        addedKm3:h.added, erodedKm3:h.eroded, waterError:h.waterError, sedimentErrorKm3:h.sedimentError});
    }
    if (prior) {
      const paused = evolveHistory({...s, erosionUntil:prior.age});
      transitions.push(...coast(s, prior, current, fixed, paused, onCell));
    }
    prior = {age, ground:current.ground};
  }
  return {seed:48, miles:500, width:384, timeUnit:'kyr', coastUnit:'mean signed metres', series, transitions};
}
