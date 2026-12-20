// Water equivalents in mm. Each pixel holds lower vapor, upper vapor,
// suspended condensate, and accumulated surface precipitation.
export function transportCPU({ width, height, faces, params, steps, fallout, initial, sink, hours, exchange }) {
  const row = width * 4, dt=(hours ?? 24)/steps;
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
      const aloft = advect(i, 1);
      const lifted = low*params[i+3] - aloft*(sink?.[i/4] ?? 0);
      const upper = aloft + lifted;
      const lowExcess = Math.max(0, low - lifted - params[i+1]);
      const upperExcess = Math.max(0, upper - params[i+2]);
      const condensed = upperExcess + lowExcess;
      const cloud = advect(i, 2) + condensed;
      const falling = fallout * cloud;
      const vapor = low - lifted - lowExcess;
      // A dry subcloud layer intercepts small drops first. Heavier
      // showers can outlast that deficit. Virga returns vapor and cools air.
      const missing = Math.max(0, params[i+1] - vapor);
      const dry = missing / Math.max(0.001, params[i+1]);
      const virga = Math.min(falling, missing, dry*0.55*falling + missing*0.0006*dt);
      if (exchange) {
        exchange[i+1] += condensed;
        exchange[i+2] += virga;
        exchange[i+3] += cloud/(cloud+0.2);
      }
      next[i] = vapor + virga;
      next[i+1] = upper - upperExcess;
      next[i+2] = cloud - falling;
      next[i+3] = current[i+3] + (falling - virga);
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
