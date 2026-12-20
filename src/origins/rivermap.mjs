import { clamp, span } from './geology.mjs';

const soil=[['#a68c5d','Dry soil'],['#549976','Moist'],['#257678','Saturated']];
const snow=[['#897b63','Bare'],['#769ead','1 mm'],['#c4e0e9','10 mm'],['#ffffff','100+ mm']];
const ice=[['#897b63','None'],['#5986a1','5 m'],['#94cce3','10 m'],['#effbff','15+ m']];
export const waterLayers={
  rivers:[soil.concat([['#86f2ff','Flow'],['#2498ce','Ponded water']]),
    'Wider channels carry more water. Dots mark stored water in depressions. Select a point to trace its route.'],
  snow:[snow,'Snowpack at the end of this weather run, measured as liquid water.'],
  ice:[ice,'Potential ice thickness after 30 years of repeating this weather. The estimate excludes seasons and ice flow.'],
};

export function waterView(model,focus) {
  const {width,height,separation}=model.s;
  const scale=focus==='all'?1:3;
  const dx=focus==='west'?-separation/2:separation/2;
  const left=clamp(Math.round(width*(0.5+dx/span-0.5/scale)),0,width-width/scale);
  const top=Math.floor(height*(1-1/scale)/2);
  const visible=k=>k>=0 && k%width+0.5>=left && k%width+0.5<left+width/scale &&
    Math.floor(k/width)+0.5>=top && Math.floor(k/width)+0.5<top+height/scale;
  return {left,top,scale,visible};
}

// Prefer a flowing channel on the selected island. Retain the cursor
// across layer changes so different stores can be compared in one cell.
export function sampleWater(m,view,selected) {
  if (view.visible(selected) && m.ground.z[selected]>=0) return selected;
  const {width,height}=m.s;
  let best=Math.floor(view.top+height/(2*view.scale))*width+Math.floor(view.left+width/(2*view.scale));
  let peak=-1;
  for (let k=0;k<m.ground.z.length;k++) {
    if (m.ground.z[k]<0 || !view.visible(k)) continue;
    const value=m.hydrology.discharge[k];
    if (value>peak) {peak=value;best=k;}
  }
  return best;
}

export function paintWater(canvas,m,view,layer) {
  const ctx=canvas.getContext('2d'), {width,height}=m.s;
  const {left,top,scale}=view, g=m.ground, h=m.hydrology;
  const dx=canvas.width/width*scale, dy=canvas.height/height*scale;
  const x=k=>(k%width+0.5-left)*dx, y=k=>(Math.floor(k/width)+0.5-top)*dy;
  const palette=waterLayers[layer][0].map(([hex])=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
  const img=ctx.createImageData(canvas.width,canvas.height);
  const relief=Float32Array.from(g.z,(_,k)=>{
    const west=k%width?k-1:k, east=k%width<width-1?k+1:k;
    const north=k>=width?k-width:k, south=k+width<g.z.length?k+width:k;
    return 0.29*Math.tanh((g.z[east]-g.z[west]+g.z[south]-g.z[north])/550);
  });
  const frozen=Float32Array.from(m.sky.ice,t=>Math.min(1,t/180));
  const field=Float32Array.from(g.z,(z,k)=>{
    if (z<0) return 0;
    if (layer==='ice') return clamp(h.ice[k]/15)*3;
    if (layer==='snow') return clamp(Math.log10(1+10*h.snow[k])/3)*3;
    return 2*Math.sqrt(clamp(h.soil[k]/h.capacity[k]));
  });
  // Use a small palette table for the million-pixel canvas.
  const colors=Array.from({length:301},(_,i)=>{
    const p=Math.min(i/100,palette.length-1), j=Math.min(palette.length-2,Math.floor(p));
    return palette[j].map((v,c)=>v+(p-j)*(palette[j+1][c]-v));
  });
  for(let row=0;row<canvas.height;row++){
    const sy=clamp(top+(row+0.5)/dy-0.5,0,height-1.00001), iy=Math.floor(sy), b=sy-iy;
    for(let col=0;col<canvas.width;col++) {
      const sx=clamp(left+(col+0.5)/dx-0.5,0,width-1.00001), ix=Math.floor(sx), a=sx-ix;
      const k=iy*width+ix, j=k+width;
      const blend=f=>(1-b)*(f[k]*(1-a)+f[k+1]*a)+b*(f[j]*(1-a)+f[j+1]*a);
      const z=blend(g.z), idx=(row*canvas.width+col)*4;
      const mask=blend(frozen);
      const rgb=z<0 ? [12+39*mask,47+35*mask,69+36*mask] : colors[Math.round(100*blend(field))];
      const contour=z>0 && Math.abs(z/200-Math.round(z/200))<0.022;
      const factor=z<0 ? 1+0.24*Math.max(-1,z/2700) :
        1+blend(relief)-(contour?0.10:0);
      img.data[idx]=factor*rgb[0];img.data[idx+1]=factor*rgb[1];img.data[idx+2]=factor*rgb[2];
      img.data[idx+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  if (layer!=='rivers') return;
  ctx.save();
  ctx.lineCap='round';
  const feeder=new Int32Array(g.z.length).fill(-1);
  for (let k=0;k<g.z.length;k++) {
    const j=h.down[k];
    if (j>=0 && h.discharge[k]>=0.0001 && (feeder[j]<0 || h.discharge[feeder[j]]<h.discharge[k]))
      feeder[j]=k;
  }
  for (const outline of [true,false]) {
    for (let k=0;k<g.z.length;k++) {
      const q=h.discharge[k], j=h.down[k];
      if (q<0.0001 || j<0 || !view.visible(k)) continue;
      ctx.strokeStyle=outline?'#11374d':'#86f2ff';
      ctx.lineWidth=(outline?2.5:0)+1+Math.min(8,Math.log1p(80*q))*Math.sqrt(scale);
      const prev=feeder[k];
      const startX=prev<0?x(k):(x(k)+x(prev))/2, startY=prev<0?y(k):(y(k)+y(prev))/2;
      // Adjacent segments meet halfway between cell centers. Clip
      // coastal outlets at the estimated zero-elevation crossing.
      const sea=g.z[j]<0;
      const fraction=sea?g.z[k]/(g.z[k]-g.z[j]):0.5;
      const endX=x(k)+(x(j)-x(k))*fraction, endY=y(k)+(y(j)-y(k))*fraction;
      ctx.beginPath();
      ctx.moveTo(startX,startY);
      ctx.quadraticCurveTo(x(k),y(k),endX,endY);
      if (!sea && (feeder[j]!==k || h.discharge[j]<0.0001)) ctx.lineTo(x(j),y(j));
      ctx.stroke();
    }
  }
  for (let k=0;k<g.z.length;k++) if (view.visible(k) && h.lake[k]>0.01) {
    ctx.fillStyle='#2498ce';ctx.strokeStyle='#b2edff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(x(k),y(k),Math.min(dx*0.45,3+Math.log1p(h.lake[k])),0,2*Math.PI);
    ctx.fill();ctx.stroke();
  }
  ctx.restore();
}

export function waterOverlay(canvas,base,m,view,k,layer) {
  const ctx=canvas.getContext('2d'), {width,height}=m.s;
  const dx=canvas.width/width*view.scale,dy=canvas.height/height*view.scale;
  const x=i=>(i%width+0.5-view.left)*dx, y=i=>(Math.floor(i/width)+0.5-view.top)*dy;
  ctx.drawImage(base,0,0);
  ctx.save();
  for (const well of m.sky.wells) {
    const cx=(width*(0.5+well.x/span)-view.left)*dx,cy=(height/2-view.top)*dy;
    ctx.fillStyle='#0b2030';ctx.strokeStyle=well.power?'#ffcd83':'#a5bace';
    ctx.beginPath();ctx.arc(cx,cy,13,0,2*Math.PI);ctx.fill();ctx.lineWidth=3;ctx.stroke();
    if (well.power) {
      ctx.beginPath();ctx.arc(cx,cy,6,0,2*Math.PI);ctx.fillStyle='#ffcd83';ctx.fill();
    }
    ctx.font='600 19px system-ui';ctx.textAlign='center';ctx.lineWidth=5;
    ctx.fillStyle='#f6e4bf';ctx.strokeStyle='#0b2030';
    ctx.strokeText(well.name,cx,cy+39);ctx.fillText(well.name,cx,cy+39);
  }
  if (layer==='rivers' && m.ground.z[k]>=0) {
    ctx.strokeStyle='#ffd583';ctx.lineWidth=4;ctx.setLineDash([7,4]);
    ctx.beginPath();ctx.moveTo(x(k),y(k));
    const {down,discharge}=m.hydrology;
    for (let j=k; j>=0 && discharge[j]>0 && down[j]>=0; j=down[j]) {
      const dest=down[j], z=m.ground.z;
      const t=z[dest]<0?z[j]/(z[j]-z[dest]):1;
      ctx.lineTo(x(j)+(x(dest)-x(j))*t,y(j)+(y(dest)-y(j))*t);
    }
    ctx.stroke();ctx.setLineDash([]);
  }
  ctx.fillStyle='#081622d9';ctx.fillRect(20,canvas.height-72,192,54);
  const miles=view.scale===1?40:12;
  ctx.fillStyle='white';ctx.font='18px system-ui';ctx.textAlign='center';
  ctx.fillText(miles+' mi',115,canvas.height-46);
  ctx.fillRect(36,canvas.height-37,miles*canvas.width*view.scale/span,3);
  ctx.beginPath();ctx.arc(x(k),y(k),12,0,2*Math.PI);
  ctx.lineWidth=6;ctx.strokeStyle='#11283e';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
  ctx.restore();
}
