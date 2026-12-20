import { clamp, random, stepKyr } from './region.mjs';
import { sigma, basal, triplePressure, pressureStock, boilingPoint } from './atmosphere.mjs';
import { unitFlux } from './generations.mjs';

// A compact footprint for each widely spaced site. The outer 30 miles
// taper smoothly into the unmodified bed. Sites lie at least 300 mi apart.
const radius=150;
export function footprint(s,w) {
  const {width,height,miles}=s, dx=miles/width;
  const cx=width/2+w.x/dx, cy=height/2+w.y/dx;
  const cells=[], mantle=[], light=[];
  for (let y=Math.floor(cy-radius/dx);y<cy+radius/dx;y++)
    for (let x=Math.floor(cx-radius/dx);x<cx+radius/dx;x++) {
      const r=dx*Math.hypot(x+0.5-cx,y+0.5-cy);
      if (r>=radius) continue;
      cells.push(y*width+x);
      mantle.push(Math.exp(-((r/53)**2))*clamp((radius-r)/30));
      light.push(unitFlux(r));
    }
  return {cells:Uint32Array.from(cells),mantle:Float64Array.from(mantle),
    light:Float64Array.from(light),events:w.events,w,cycle:0,heat:0,peak:0,melt:0,total:0};
}

// A generation produces overlapping volcanic shields on different
// flanks. Integrate the idealized load response analytically by broadening
// each Gaussian. Normalize the discrete deflection to the applied load.
export function vents(s,site,roughness) {
  const {w,cells,cycle}=site;
  const rng=i=>random(s.seed,w.id,400+cycle*48+i);
  const shields=[];
  const angle=2*Math.PI*rng(0);
  for(let i=0;i<4;i++) {
    const phi=angle+1.57*i+0.9*(rng(1+4*i)-0.5);
    const distance=17+23*rng(2+4*i);
    shields.push({x:w.x+distance*Math.cos(phi),y:w.y+distance*Math.sin(phi),
      spread:(11+9*rng(3+4*i))**2,rate:(i===0?40:21)+16*rng(4+4*i)});
  }
  const {width,height,miles}=s, dx=miles/width;
  const lava=new Float64Array(cells.length), bend=lava.slice();
  let load=0,response=0;
  for(let i=0;i<cells.length;i++) {
    const k=cells[i], x=(k%width+0.5-width/2)*dx, y=(Math.floor(k/width)+0.5-height/2)*dx;
    const r=Math.hypot(x-w.x,y-w.y), taper=clamp((radius-r)/30);
    for(const v of shields) {
      const d2=(x-v.x)**2+(y-v.y)**2;
      const kernel=extra=>v.rate*v.spread/(v.spread+extra)*Math.exp(-0.5*d2/(v.spread+extra));
      lava[i]+=kernel(0);
      bend[i]+=1.12*kernel(32**2)-0.12*kernel(67**2);
    }
    lava[i]*=(1+0.52*roughness[k])*taper*(1-Math.exp(-((r/10)**2)));
    bend[i]*=taper;
    load+=lava[i];
    response+=bend[i];
  }
  // Effective ratio of basalt excess density to displaced mantle
  // excess density, relative to an ocean with density 1,000 kg/m³.
  const compensation=(2850-1000)/(3300-1000);
  for (let i=0;i<cells.length;i++) bend[i]*=compensation*load/response;
  return {lava,bend,load};
}

const relax=t=>1-Math.exp(-stepKyr/t);
const warm=relax(45), meltLag=relax(18), flex=relax(75);
export function erupt(s,g,site,power) {
  if (!site.profile) site.profile=vents(s,site,g.roughness);
  const {cells,mantle,profile}=site;
  const input=Math.sqrt(power);
  site.heat+=warm*(input-site.heat);
  site.peak=Math.max(site.peak,site.heat);
  site.melt+=meltLag*(input-site.melt);
  // Melt supply lags heating. Repeated eruptions encounter an increasingly
  // thick crust. The integrated vent rate and its load use the same factor.
  const amount=stepKyr*site.melt/(1+site.total/510);
  site.total+=amount;
  // At high elevations the available magma pressure can no longer
  // sustain the same extrusion rate. Unemplaced melt remains at depth.
  let emplaced=0;
  for(let i=0;i<cells.length;i++) {
    const k=cells[i];
    const head=clamp((6900-(g.z[k]-g.level))/5500);
    const addition=amount*profile.lava[i]*head;
    g.crust[k]+=addition;
    emplaced+=addition;
  }
  const load=emplaced/profile.load;
  for(let i=0;i<cells.length;i++) {
    const k=cells[i];
    g.target[k]+=load*profile.bend[i];
    g.sag[k]+=flex*(g.target[k]-g.sag[k]);
    g.heat[k]=site.heat*mantle[i];
    g.z[k]=g.basement[k]+g.crust[k]+1850*g.heat[k]-g.sag[k]+g.sediment[k];
  }
}

// Solve raised sea level from displacement and the portion of each
// column above the waterline. All unchanged cells started underwater.
export function shoreline(g) {
  let displaced=0;
  const possible=g.shallows;
  possible.length=0;
  for(const k of g.active) {
    displaced+=g.z[k]-g.basement[k];
    if (g.z[k]>=0) possible.push(k);
  }
  const n=g.z.length;
  let high=displaced/n;
  for(let i=0;i<24;i++) {
    let dry=0;
    for(const k of possible) dry+=Math.max(0,g.z[k]-high);
    const next=(displaced-dry)/n;
    if (Math.abs(next-high)<1e-9) return next;
    high=next;
  }
  return high;
}

// Relative rainfall and ice abrasion potential, fixed over a geological
// step. This is an energy proxy, independent of any short weather sample.
export function erosionClimate(g,site,power,pressure) {
  const boil=boilingPoint(pressure), rad=sigma*(1-0.3*pressure/pressureStock);
  const {cells,light}=site;
  for (let i=0;i<cells.length;i++) {
    const k=cells[i], z=g.z[k]-g.level;
    if (z<-800) continue;
    const temp=((basal+1.5*g.heat[k]+0.68*power*light[i])/rad)**0.25-
      0.0065*Math.max(0,z)*pressure/pressureStock;
    const liquid=pressure>triplePressure && temp<boil;
    g.runoff[k]=liquid?clamp((temp-265)/18)*clamp((boil-temp)/22):0;
    g.glacial[k]=power>0?clamp(1-Math.abs(temp-261)/21):0;
  }
}

// Steepest descent on eight neighbors. Only the exposed land routes
// runoff. Drops and discharges use the previous surface for the whole step.
// Sinks keep all arriving sediment. No material crosses the map boundary.
export function erode(g,width,dx) {
  const {z,level,sediment,runoff,glacial,water,change,land}=g;
  const dist=dx*1609.344;
  land.length=0;
  for(const k of g.shallows) if(z[k]>=level) {
    land.push(k);
    water[k]=runoff[k]*dx*dx;
  }
  land.sort((i,j)=>z[j]-z[i]);
  const offsets=[-width,width,-1,1,-width-1,-width+1,width-1,width+1];
  for(const k of land) {
    let dest=k, slope=0;
    for(let i=0;i<8;i++) {
      const j=k+offsets[i];
      const drop=(z[k]-z[j])*(i>=4?Math.SQRT1_2:1);
      if(drop>slope) {slope=drop;dest=j;}
    }
    if(dest===k) continue;
    const grade=slope/dist, drop=z[k]-z[dest];
    // Stream-power proxy with a bounded incision per step. Wave attack
    // occurs at an open shoreline. Ice and dry rock retain weaker creep.
    const fluvial=0.65*Math.sqrt(water[k])*grade;
    const ice=12*glacial[k]*grade;
    const wave=z[dest]<level?runoff[k]*clamp(1-(z[k]-level)/450)*1.5:0;
    const creep=0.003*drop*Math.min(1,(3/dx)**2);
    const collapse=0.22*Math.max(0,slope-0.30*dist);
    const cut=Math.min(drop*0.24,creep+collapse+stepKyr*(fluvial+ice+wave));
    if(z[dest]>=level) water[dest]+=water[k];
    // Incoming sediment may continue down the channel in the same step.
    const carried=Math.max(0,change[k])*Math.min(0.84,0.2*Math.sqrt(water[k]));
    const transfer=cut+carried;
    change[k]-=transfer;
    change[dest]+=transfer;
    g.removed[k]+=cut;
    g.riverCut+=Math.min(cut,stepKyr*fluvial);
  }
  for(const k of g.active) {
    const delta=change[k];
    if (!delta) continue;
    sediment[k]+=delta;
    z[k]+=delta;
    change[k]=0;
  }
}
