import { material, enthalpy, geotherm, depth, maxK, mile } from './physics.mjs';
import { ray } from '../conduit/rays.mjs';

// Finite annuli. Preserve the coarse faces under refinement. A cylinder
// has the same area as a square territory of the chosen stellar spacing.
export function mesh(s) {
  const radius=s.spacingMi*mile/Math.sqrt(Math.PI);
  const edges=[0];
  for(let r=0,dr=4000;r<radius;) {
    if(radius-r<1.5*dr) dr=radius-r;
    if(s.refine===2) edges.push(r+dr/2);
    edges.push(r+=dr);
    if(r>=120000) dr=Math.min(50000,dr*1.15);
  }
  const w=edges.length-1, h=50*s.refine, dz=depth/h, n=w*h;
  const mid=edges.slice(1).map((v,i)=>(v+edges[i])/2);
  const areas=edges.slice(1).map((v,i)=>Math.PI*(v**2-edges[i]**2));
  const rows=Array.from({length:h},(_,j)=>{
    const z=(j+0.5)*dz;
    const m=material(z);
    return {...m,z,initial:enthalpy(m,geotherm(z,s.hot)),limit:enthalpy(m,maxK)};
  });
  const mass=new Float64Array(n);
  for(let i=0;i<n;i++) mass[i]=rows[Math.floor(i/w)].density*areas[i%w]*dz;
  return {radius,edges,mid,areas,rows,w,h,dz,n,mass};
}

// Normalized heat deposition, integrated over each radial annulus.
// The footprint is how far unresolved magma transfers absorbed energy,
// distinct from both the stellar radius and the surface illumination.
export function footprint(grid,s,name,position=0.5) {
  const {w,h,n,dz,rows,edges}=grid;
  const radial=new Float64Array(w), vertical=new Float64Array(h);
  const length=Math.max(s.footprintKm*1000,s.diameterMi*mile/2);
  const weight=r=>Math.exp(-((r/length)**2));
  for(let x=0;x<w;x++) radial[x]=weight(edges[x])-weight(edges[x+1]);
  const center=150000*(name==='Formation'?1:name==='Emergence'?1-position:position);
  if(name==='Oscillation' && !s.uniform) {
    // Keep the original absorbed energy. Only redistribute it in depth
    // using the enclosed portion of a sinusoidal cycle in a fixed opening.
    const bore=new Float64Array(h).fill(0.55*s.diameterMi*mile);
    const count=128*s.refine;
    for(let j=0;j<count;j++)
      ray(bore,dz,32000*Math.sin(Math.PI/2*(j+0.5)/count),1/count,vertical);
  } else {
    for(let y=0;y<h;y++) {
      if(name==='Oscillation') vertical[y]=Math.max(0,Math.min(dz,32000-y*dz));
      else vertical[y]=Math.exp(-(((rows[y].z-center)/12000)**2));
    }
  }
  const sum=a=>a.reduce((t,x)=>t+x,0);
  const scale=1/(sum(radial)*sum(vertical));
  const parts=new Float64Array(n);
  for(let i=0;i<n;i++) parts[i]=scale*radial[i%w]*vertical[Math.floor(i/w)];
  return parts;
}
