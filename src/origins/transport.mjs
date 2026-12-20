// Water equivalents in mm. Each pixel holds lower vapor, upper vapor,
// suspended condensate, and accumulated surface precipitation.
export function transportCPU({ width, height, faces, params, steps, fallout, initial, condensation }) {
  const row = width * 4;
  let current = new Float32Array(width * height * 4), next = current.slice();
  if (initial) current.set(initial);
  function advect(i, channel) {
    const f = i + (channel === 0 ? 0 : 2);
    const at = i + channel;
    const self = current[at];
    const e = faces[f], s = faces[f+1];
    const w = i % row ? faces[f-4] : 0;
    const n = i >= row ? faces[f-row+1] : 0;
    return self
      - e * (e < 0 ? current[at+4] : self)
      - s * (s < 0 ? current[at+row] : self)
      + w * (w > 0 ? current[at-4] : self)
      + n * (n > 0 ? current[at-row] : self);
  }
  for (let step = 0; step < steps; step++) {
    for (let i = 0; i < current.length; i += 4) {
      const low = advect(i, 0) + params[i];
      const lifted = low * params[i+3];
      const upper = advect(i, 1) + lifted;
      const lowExcess = Math.max(0, low - lifted - params[i+1]);
      const upperExcess = Math.max(0, upper - params[i+2]);
      if (condensation) condensation[i/4] += lowExcess + upperExcess;
      const cloud = advect(i, 2) + upperExcess + lowExcess;
      const rain = fallout * cloud;
      next[i] = low - lifted - lowExcess;
      next[i+1] = upper - upperExcess;
      next[i+2] = cloud - rain;
      next[i+3] = current[i+3] + rain;
    }
    [current, next] = [next, current];
  }
  return current;
}

export function budget(state, evaporation, initial) {
  let carried = 0, source = 0, airborne = 0, precipitation = 0;
  for (let k = 0; k < evaporation.length; k++) {
    if (initial) carried += initial[4*k] + initial[4*k+1] + initial[4*k+2];
    source += evaporation[k];
    airborne += state[4*k] + state[4*k+1] + state[4*k+2];
    precipitation += state[4*k+3];
  }
  return { source, airborne, precipitation, carried,
    relativeError: Math.abs(airborne + precipitation - source - carried) / Math.max(1, source+carried) };
}
