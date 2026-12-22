import { settings as starSettings, track } from '../conduit/tracks.mjs';

export const defaults=Object.freeze({
  solarK:5800, expansion:20, periodHr:24, clearanceKm:32, motion:'brisk',
  depthKm:32, initialKm:0.25, strengthMPa:150, meltPct:15,
  permeability:10, viscosity:50, exchange:0.02,
  skinM:0.1, opacity:0.01, wind:0.1, airSpeed:30, returnPct:0, refine:1, timeRefine:1
});
export const limits=Object.freeze({
  solarK:[5400,6000],expansion:[10,256],periodHr:[8,256],clearanceKm:[0,200],
  depthKm:[8,60],initialKm:[0,32],strengthMPa:[10,300],meltPct:[0,35],
  permeability:[0,1000],viscosity:[5,1000],exchange:[0,0.2],
  skinM:[0.01,1],opacity:[0,1],wind:[0,5],airSpeed:[1,150],returnPct:[0,100]
});

export function settings(input={}) {
  for(const key of Object.keys(input)) {
    if(!Object.hasOwn(defaults,key)) throw RangeError('Unknown option '+key);
  }
  const s={...defaults,...input};
  for(const [k,[min,max]] of Object.entries(limits)) {
    if(!Number.isFinite(s[k]) || s[k]<min || s[k]>max) throw RangeError('Invalid '+k);
  }
  if(!['brisk','slow'].includes(s.motion)||![1,2].includes(s.refine)||![1,2].includes(s.timeRefine))
    throw RangeError('Invalid integration mode');
  if(s.initialKm>s.depthKm) throw RangeError('Initial cavity exceeds the feeder depth.');
  return s;
}

export function history(type,s) {
  return track(type,starSettings({solarK:s.solarK,expansion:s.expansion}));
}
