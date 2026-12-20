// Sum the isotropic light of equal-height sources in a single grid.
// Powers may differ. Use a single extra row of storage for arbitrary
// positions. A repeated lattice gets one shared kernel of squared offsets.
export function radiation(width,height,spacing,wells,altitude,luminosity) {
  const flux=new Float32Array(width*height), dx2=new Float64Array(width);
  const factor=luminosity*altitude/(4*Math.PI**2);
  const h2=altitude*altitude, floor=h2/256;
  let table;
  for (const site of wells) {
    if (!site.power) continue;
    const x=site.x/spacing+width/2-0.5;
    const y=(site.y??0)/spacing+height/2-0.5;
    // Only exactly aligned sites may share this table. Off-grid wells
    // retain their true coordinates and distant radiation is never cut off.
    if (wells.length>=16 && Number.isInteger(x) && Number.isInteger(y) &&
        x>=0 && x<width && y>=0 && y<height) {
      if (!table) {
        table=new Float64Array(width*height);
        for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
          const d=Math.max(floor,(i*i+j*j)*spacing*spacing);
          table[j*width+i]=factor/(Math.sqrt(d)*(d+h2));
        }
      }
      let k=0;
      for (let j=0;j<height;j++) {
        const start=Math.abs(j-y)*width;
        for (let i=0;i<width;i++) flux[k++]+=site.power*table[start+Math.abs(i-x)];
      }
      continue;
    }
    for (let i=0;i<width;i++) dx2[i]=((i-x)*spacing)**2;
    const power=site.power*factor;
    let k=0;
    for (let j=0;j<height;j++) {
      const dy2=((j-y)*spacing)**2;
      for (let i=0;i<width;i++) {
        const d=Math.max(floor,dx2[i]+dy2);
        flux[k++]+=power/(Math.sqrt(d)*(d+h2));
      }
    }
  }
  return flux;
}
