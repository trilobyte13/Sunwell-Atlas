// The original 336-by-210-mile pair is a reproducible control.
export const span=336;
export const stepKyr=5;
export const maxWells=400;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const defaults=Object.freeze({
  age:160, days:2, count:2, separation:110, ratio:1, seed:48, width:112, height:70,
});

const rowPitch=Math.sqrt(3)/2;
function dimensions(count) {
  const rows=Math.ceil(count/Math.ceil(Math.sqrt(count*1.6*rowPitch)));
  const cols=Math.ceil(count/rows);
  return {cols,rows};
}

// A staggered lattice with a margin around the outermost well centers.
// Preserve the sampled cell aspect ratio even at the resolution limit.
export function survey(count,separation) {
  if (count<=2) return {miles:span,width:112,height:70};
  const {cols,rows}=dimensions(count);
  const miles=Math.max(span,(cols-0.5)*separation+130,1.6*((rows-1)*rowPitch*separation+130));
  const width=Math.min(320,8*Math.ceil(miles/24));
  return {miles,width,height:width*5/8};
}

export function siteStrength(well,time) {
  return well.peak*clamp((time-well.birth)/15)*clamp((well.death-time)/20);
}

export function random(seed,id,channel) {
  let h=seed^Math.imul(id+1,0x9e3779b1)^Math.imul(channel+17,0x85ebca6b);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}

export function sites({count=2,age,separation,ratio,seed}) {
  function well(id,name,x,y,birth,death,peak) {
    const w={id,name,x,y,birth,death,peak};
    w.power=siteStrength(w,age);
    return w;
  }
  if (count===1) return [well(0,'Central',0,0,5,255,1)];
  if (count===2) return [
    well(0,'West',-separation/2,0,5,255,1),
    well(1,'East',separation/2,0,65,425,ratio),
  ];
  const {cols,rows}=dimensions(count);
  // Spread incomplete rows across the region. Keep the exact hex pitch
  // and avoid leaving a single isolated well on the last row.
  const locations=[];
  for (let row=0;row<rows;row++) {
    const length=Math.floor((row+1)*count/rows)-Math.floor(row*count/rows);
    const start=row%2?0:cols-length;
    for (let col=start;col<start+length;col++) locations.push({row,col});
  }
  return locations.map(({row,col},i)=>{
    const x=(col-(cols-1)/2+(row%2?0.25:-0.25))*separation;
    const y=(row-(rows-1)/2)*separation*rowPitch;
    const birth=i===0?5:5*(1+Math.floor(random(seed,i,0)*26));
    const lifetime=5*(38+Math.floor(random(seed,i,1)*49));
    const power=0.75+0.5*random(seed,i,2);
    return well(i,'Well '+(i+1),x,y,birth,birth+lifetime,power);
  });
}

export function coordinates(config,k) {
  const {width,height}=config;
  const dx=(config.miles??span)/width;
  return [(k%width+0.5-width/2)*dx,(Math.floor(k/width)+0.5-height/2)*dx];
}

export function nearestWell(s,wells,k) {
  const [x,y]=coordinates(s,k);
  let nearest=wells[0],best=Infinity;
  for (const well of wells) {
    const d=(x-well.x)**2+(y-well.y)**2;
    if (d<best) {best=d; nearest=well;}
  }
  return nearest;
}
