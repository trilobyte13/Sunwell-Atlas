// Axial isotropic source. Outgoing power per unit direction cosine
// is constant. At each cylindrical segment, remove directions intercepted
// by that wall or its ledge. A wider segment cannot see through a neck.
export function direction(radii,dz,z,sign,weight,hits) {
  const n=radii.length;
  const first=Math.max(0,Math.min(n-1,Math.floor(z/dz)));
  let mu=0;
  if(z<0) mu=-z/Math.sqrt(z*z+radii[0]*radii[0]);
  const enter=mu;
  for(let i=first; i>=0 && i<n; i+=sign) {
    const distance=Math.abs((sign===1 ? i+1 : i)*dz-z);
    const next=distance/Math.sqrt(distance*distance+radii[i]*radii[i]);
    if(next>mu) {
      hits[i]+=weight*(next-mu);
      mu=next;
    }
  }
  return {end:weight*(1-mu),plane:weight*enter};
}

export function ray(radii,dz,z,weight,hits) {
  if(!Number.isFinite(z)||z>=radii.length*dz) throw RangeError('Emitter below modeled shaft');
  const down=direction(radii,dz,z,1,weight/2,hits);
  const sky=z<0 ? weight/2 : direction(radii,dz,z,-1,weight/2,hits).end;
  return {sky,ground:down.plane,base:down.end};
}

// Minimum clearance of the swept sphere. Below the turnaround it is
// only the spherical cap that needs to fit into deeper segments.
export function clearance(radii,dz,turn,r) {
  let gap=Infinity;
  for(let i=0;i<radii.length && i*dz<turn+r;i++) {
    const below=Math.max(0,i*dz-turn);
    gap=Math.min(gap,radii[i]-Math.sqrt(Math.max(0,r*r-below*below)));
  }
  return Math.min(gap,radii.length*dz-turn-r);
}

// Integrate each part of a cycle by phase. Slower motion near a turning
// point increases residence time naturally. When the descent is blocked,
// even the lowest position clears the rim. Luminosity never changes with z.
export function shine(radii,dz,turn,radius,height,below,points,hits) {
  const gap=clearance(radii,dz,turn,radius);
  const enters=gap>=0 && below>0;
  const duty=enters?below:0;
  hits.fill(0);
  let sky=0,ground=0,base=0;
  function sample(z,weight) {
    const f=ray(radii,dz,z,weight,hits);
    sky+=f.sky;ground+=f.ground;base+=f.base;
  }
  for(let i=0;i<points;i++) {
    const u=Math.sin(Math.PI*0.5*(i+0.5)/points);
    const low=enters ? 0 : radius;
    if(duty<1) sample(-(low+(Math.max(height,radius)-low)*u),(1-duty)/points);
    if(duty>0) sample(turn*u,duty/points);
  }
  return {gap,enters,sky,ground,base};
}
