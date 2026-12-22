import { rock, coldSupport, thermalLift, crustDepth } from '../origins/evolution/columns.mjs';
import { ocean } from '../origins/evolution/experiment.mjs';

// Each process works with mass per unit area in equal-area cells.
// Two components retain their original density after transport. The
// sediment layer is loose material, never counted twice in the substrate.
export const layer=n=>({mafic:new Float64Array(n),felsic:new Float64Array(n)});
export const thickness=(a,i)=>a.mafic[i]/rock.basalt+a.felsic[i]/rock.light;
const supportM=(rock.mantle/rock.basalt-1)/(rock.mantle-rock.water);
const supportF=(rock.mantle/rock.light-1)/(rock.mantle-rock.water);
const support=(a,i)=>supportM*a.mafic[i]+supportF*a.felsic[i];
const dry=1-rock.water/rock.mantle;

export function terrainState(n) {
  const field=()=>new Float64Array(n);
  return {bed:field(),solid:layer(n),sediment:layer(n),meltMoved:field(),cut:field(),
    maxWaterError:0,peakError:0,flowVolume:0,riverVolume:0,lavaVolume:0,marineVolume:0};
}

export function move(a,i,b,j,fraction) {
  const m=a.mafic[i]*fraction, f=a.felsic[i]*fraction;
  a.mafic[i]-=m;
  a.felsic[i]-=f;
  b.mafic[j]+=m;
  b.felsic[j]+=f;
  return m/rock.basalt+f/rock.light;
}

// Erosion and melting reach the loose surface layer first.
export function excavate(g,i,to,j,depth) {
  let actual=0;
  for(const src of [g.sediment,g.solid]) {
    const available=thickness(src,i);
    if(available>0) actual+=move(src,i,to,j,Math.min(1,(depth-actual)/available));
    if(actual>=depth) break;
  }
  return actual;
}

// The deep column is the immutable source of emplacement and mantle
// response for matched branches. Remove its local crust support once,
// then add the current, redistributed surface load of each branch.
export function datum(base,c,background,broad) {
  const n=c.input.length;
  const field=new Float64Array(n);
  for(let i=0;i<n;i++) {
    const reference=coldSupport(c,i);
    const transient=crustDepth(c,i)-c.sag[i]-reference;
    field[i]=base.basement[i]+broad*background[i]+thermalLift(c.heat[i])+transient+
      reference-supportM*c.basalt[i]-supportF*c.light[i];
  }
  return field;
}

export function surface(g,field,volume) {
  const z=g.bed;
  for(let i=0;i<z.length;i++) z[i]=field[i]+support(g.solid,i)+support(g.sediment,i);
  const sea=ocean(z,volume);
  for(let i=0;i<z.length;i++) {
    z[i]-=sea.level;
    if(z[i]>0) z[i]*=dry;
  }
  g.sea=sea.level*dry;
  g.maxWaterError=Math.max(g.maxWaterError,sea.error);
}

// The two lithologies must each close, even if the combined mass does.
export function audit(g,c) {
  for(const [key,source] of [['mafic',c.basalt],['felsic',c.light]]) {
    let expected=0,kept=0;
    for(let i=0;i<source.length;i++) {
      const a=g.solid[key][i],b=g.sediment[key][i];
      if(!(a>=0 && b>=0 && Number.isFinite(a+b))) throw Error('Invalid '+key+' stock at '+i);
      expected+=source[i];
      kept+=a+b;
    }
    g.peakError=Math.max(g.peakError,Math.abs(kept-expected)/Math.max(1,expected));
  }
  if(!(g.peakError<1e-9 && g.maxWaterError<1e-9))
    throw Error('Landscape budget failed at relative mass '+g.peakError+' and water '+g.maxWaterError);
}
