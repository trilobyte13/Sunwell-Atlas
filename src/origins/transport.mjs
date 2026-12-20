// Water equivalents in mm. Each pixel holds lower vapor, upper vapor,
// suspended condensate, and accumulated surface precipitation.
export function transportCPU({ width, height, faces, params, steps, fallout, initial, sink, hours, exchange, work={} }) {
  const row = width * 4, dt=(hours ?? 24)/steps;
  // Keep the initial field intact for the post-step budget check.
  const pool=work.water ??=Array.from({length:3},()=>new Float32Array(width*height*4));
  let current=initial ?? pool[0];
  const a=current===pool[0]?pool[2]:pool[0];
  const b=current===pool[1]?pool[2]:pool[1];
  let next=a;
  const down=sink ?? new Float32Array(width*height);
  for (let step=0;step<steps;step++) {
    for (let i=0;i<current.length;i+=4) {
      // Gather each face once for all three advected fields. Preserve
      // the shader's arithmetic order so CPU recovery stays reproducible.
      let low=current[i], aloft=current[i+1], cloudIn=current[i+2];
      if (i%row!==row-4) {
        const u=faces[i], v=faces[i+2];
        const j=v<0 ? i+4 : i;
        low-=u*(u<0 ? current[i+4] : current[i]);
        aloft-=v*current[j+1];
        cloudIn-=v*current[j+2];
      }
      if (i<current.length-row) {
        const u=faces[i+1], v=faces[i+3];
        const j=v<0 ? i+row : i;
        low-=u*(u<0 ? current[i+row] : current[i]);
        aloft-=v*current[j+1];
        cloudIn-=v*current[j+2];
      }
      if (i%row!==0) {
        const u=faces[i-4], v=faces[i-2];
        const j=v>0 ? i-4 : i;
        low+=u*(u>0 ? current[i-4] : current[i]);
        aloft+=v*current[j+1];
        cloudIn+=v*current[j+2];
      }
      if (i>=row) {
        const u=faces[i-row+1], v=faces[i-row+3];
        const j=v>0 ? i-row : i;
        low+=u*(u>0 ? current[i-row] : current[i]);
        aloft+=v*current[j+1];
        cloudIn+=v*current[j+2];
      }
      low+=params[i];
      const lifted = low*params[i+3] - aloft*down[i/4];
      const upper = aloft + lifted;
      const lowExcess = Math.max(0, low - lifted - params[i+1]);
      const upperExcess = Math.max(0, upper - params[i+2]);
      const condensed = upperExcess + lowExcess;
      const cloud = cloudIn + condensed;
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
    current=next;
    next=next===a?b:a;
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
