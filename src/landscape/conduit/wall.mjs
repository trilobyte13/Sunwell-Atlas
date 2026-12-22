import { material, geotherm, viscosity, enthalpy, conductivity, gravity, year } from '../thermal/physics.mjs';

export const depth=150000;
const skin=100; // effective thermal layer in m, independent of the numerical mesh
const strength=150e6;

export function open(s,source) {
  const n=60*s.refine, dz=depth/n;
  const initial=1.1*source.radius;
  const radii=new Float64Array(n).fill(initial), bank=new Float64Array(n);
  const rows=[];
  let openingJ=0, initialKg=0;
  for(let i=0;i<n;i++) {
    const z=(i+0.5)*dz,m=material(z),t0=geotherm(z,true);
    const pressure=gravity*(2850*Math.min(8000,z)+3300*Math.max(0,z-8000));
    const difference=pressure*(1-s.supportPct/100);
    const liquidus=m.solidus+m.span;
    const heat=enthalpy(m,liquidus)-enthalpy(m,t0);
    const lift=gravity*z*s.ventPct/100;
    const cost=m.density*(heat+lift);
    // Enthalpy equivalent of the surface layer per metre of radius.
    // At the retreat threshold it has reached liquidus.
    const capacity=2*Math.PI*dz*skin*m.density*heat;
    const tau=skin**2*m.density*heat/(conductivity*(liquidus-t0));
    const row={z,t0,liquidus,heat,lift,cost,capacity,tau,density:m.density,difference,
      risk:t0<1000 && 2*difference>strength};
    rows.push(row);
    openingJ+=Math.PI*initial**2*dz*cost;
    initialKg+=Math.PI*initial**2*dz*m.density;
  }
  // A conditional starting shaft. Test whether the forward hemisphere
  // could supply enough energy during the ascent, before assuming it did.
  const headW=source.power*s.emergencePct/200;
  return {initial,radii,bank,rows,dz,initialKg,openingJ,initialM3:Math.PI*initial**2*depth,
    headJ:headW*s.transitYr*year,minRiseYr:headW ? openingJ/(headW*year) : null,
    removedKg:0,closedKg:0,removedM3:0,closedM3:0,conductedJ:0,meltJ:0,
    liftJ:0,excessJ:0,closureJ:0,usedJ:0};
}

// Analytic heating with conductive loss to the host rock. A moving
// front pays both for removed material and for greater wall area.
export function heatFront(row,r,bank,power,dt,dz,limit) {
  const {tau,capacity,cost}=row, full=capacity*r;
  const steady=power*tau;
  const fraction=-Math.expm1(-dt/tau);
  const next=bank+(steady-bank)*fraction;
  if(next<=full || steady<=full) {
    return {r,bank:next,conducted:power*dt-(next-bank),excess:0};
  }
  const delay=tau*Math.log1p((full-bank)/(steady-full));
  const remaining=Math.max(0,dt-delay);
  const available=(power-full/tau)*remaining;
  const cross=Math.PI*dz*cost, width=capacity/(2*cross);
  // Rationalize the root to preserve sub-metre changes in wide shafts.
  const x=r+width;
  const add=(available/cross)/(Math.sqrt(x*x+available/cross)+x);
  const radius=Math.min(limit,r+add);
  const consumed=(radius-r)*(cross*(r+radius)+capacity);
  return {r:radius,bank:capacity*radius,
    conducted:power*dt-(full-bank)-available,
    excess:radius===limit?Math.max(0,available-consumed):0};
}

// Newtonian cylindrical closure with a pressure difference between
// the conduit and host. The strength diagnostic is separate from creep.
// Only the thin heated skin softens the surrounding load-bearing rock.
export function stepWall(state,s,flux,hits,dt,limit) {
  const {rows,radii,dz,bank}=state;
  for(let i=0;i<rows.length;i++) {
    const row=rows[i],before=radii[i], power=flux*hits[i]*s.workPct/100;
    const front=heatFront(row,before,bank[i],power,dt,dz,limit);
    const volume=Math.PI*dz*(front.r-before)*(front.r+before);
    const moved=volume*row.density;
    state.removedM3+=volume;
    state.removedKg+=moved;
    state.usedJ+=power*dt;
    state.meltJ+=moved*row.heat;
    state.liftJ+=moved*row.lift;
    state.conductedJ+=front.conducted;
    state.excessJ+=front.excess;
    const fraction=front.bank/(row.capacity*front.r);
    const bulk=row.t0+fraction*(row.liquidus-row.t0)*skin/(front.r+skin);
    const closed=Math.exp(-row.difference*dt/(2*viscosity(bulk,0)));
    const radius=Math.max(1e-6,front.r*closed);
    const fill=Math.PI*dz*(front.r-radius)*(front.r+radius);
    state.closedM3+=fill;
    state.closedKg+=fill*row.density;
    bank[i]=front.bank*(radius/front.r);
    state.closureJ+=front.bank-bank[i];
    radii[i]=radius;
  }
}

export function inspect(state,remnantRadius) {
  const {radii,bank,rows,dz}=state;
  let volume=0,mass=0,stored=0,plugJ=0,firstPlug=null,risk=0;
  for(let i=0;i<rows.length;i++) {
    const v=Math.PI*dz*radii[i]**2;
    volume+=v;mass+=v*rows[i].density;
    stored+=bank[i];
    if(rows[i].risk) risk+=dz;
    if(radii[i]<remnantRadius) {
      if(firstPlug===null) firstPlug=i*dz;
      plugJ+=(Math.PI*dz*remnantRadius**2-v)*rows[i].cost;
    }
  }
  const massError=Math.abs(mass+state.closedKg-state.removedKg-state.initialKg)/
    (state.initialKg+state.removedKg);
  const energyError=Math.abs(state.usedJ-stored-state.meltJ-state.liftJ-state.excessJ-
    state.conductedJ-state.closureJ)/Math.max(1,state.usedJ);
  if(!(massError<1e-9 && energyError<1e-7)) throw Error('Wall budget failed. Mass '+massError+', heat '+energyError);
  return {massError,energyError,stored,plugJ,firstPlug,volume,risk};
}
