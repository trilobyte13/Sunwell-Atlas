import { sigma } from '../atmosphere.mjs';

// Ratios from Schröder & Smith (2008), Table 1, through the AGB tip.
// The 10-mile Atlas reference is 5772 K. These are samples, not durations.
const phases = [
  ['Young', 0.89, 5596], ['Mature', 1, 5772], ['Late main sequence', 1.37, 5751],
  ['First giant', 256, 2602], ['Helium burning', 11.2, 4667], ['Late giant', 149, 3200],
];
export const defaultExpansion = 20;

export function solarTrack(expansion = defaultExpansion) {
  if (!Number.isFinite(expansion) || expansion<10 || expansion>256)
    throw RangeError('Peak expansion must be between 10 and 256');
  // Compress only expansion beyond the terminal main sequence. Pin both
  // ends in log space so the full-scale track reproduces the source radii.
  const exponent = Math.log(expansion/1.37)/Math.log(256/1.37);
  return phases.map(([phase,r,t]) => {
    const ratio = r<=1.37 || expansion===256 ? r :
      r===256 ? expansion : 1.37*(r/1.37)**exponent;
    const diameterMi = 10*ratio;
    const luminosityW = Math.PI*(diameterMi*1609.344)**2*sigma*t**4;
    return {phase,diameterMi,kelvin:t,luminosityW,relative:ratio**2*(t/5772)**4};
  });
}

// Instantaneous, unobstructed beam on a horizontal surface in vacuum.
// The photosphere stays clear of the plane. No change in intrinsic power.
export function directLight(star,distanceMi,heightMi=200) {
  if (!(Number.isFinite(distanceMi) && distanceMi>=0 && Number.isFinite(heightMi) && heightMi>=0))
    throw RangeError('Invalid distance or height');
  const height = Math.max(heightMi, star.diameterMi/2+5);
  const range = Math.hypot(distanceMi,height);
  return {centerMi:height, wattsM2:star.luminosityW*height/(4*Math.PI*range**3*1609.344**2)};
}
