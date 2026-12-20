import { historyMaps } from './history-map.mjs';
import { clamp, nearestWell } from './region.mjs';

const sea = '#0c4866', ice = '#a2d1e2', land = '#ae9667', steam = '#ee9858';
export const maps = {
  surface: ['Surface', [[ice, 'Ice'], [sea, 'Open sea'], [steam, 'Boiling'], [land, 'Land']],
    'Relief beneath the ice shows the seafloor. Select a point to inspect its water column.'],
  rock: ['Crust', [['#173553','Stable'], ['#a3714b','Thermal uplift'], ['#f3cd81','Extension risk'], ['#9279bd','Cooling']],
    'Gold marks where estimated bending exceeds the local strength threshold. Purple shows lost thermal support.'],
  frost: ['CO₂ frost', [['#122635','Gas released'], ['#526d9a','Partial frost'], ['#efe5fd','Full frost']],
    'The initial carbon stock is 9,000 kg/m². Sublimation adds gas to the shared atmosphere.'],
  low: ['Surface wind', [], 'Near-surface winds respond to pressure differences. Steep slopes impede the flow.'],
  high: ['Upper wind', [], 'The return flow rises above terrain.'],
  ocean: ['Ocean currents', [['#102435','Still'],['#22788d','0.1 mph'],['#46c7b6','0.2 mph'],['#efd782','0.3+ mph'],[ice,'Ice'],[land,'Land'],[steam,'Boiling']],
    'Arrows show surface drift. Select open sea to see the daily heat gain or loss from currents.'],
  water: ['Watersheds', [], 'Surface water and snow'],
  pressure: ['Pressure', [['#8e5680','−5 hPa'],['#182f45','Mean'],['#63bbd0','+5 hPa']],
    'Thermal pressure differences at a common elevation drive the winds. Local readings also include terrain and airborne water.'],
  cloud: ['Clouds', [['#102236','Clear'],['#39637d','33%'],['#86adbf','67%'],['#f4f9fa','Overcast']],
    'Estimated cloud cover. Clouds reflect sunlight, slow cooling and can drift away from where the water condensed.'],
  rain: ['Rain & snow', [['#102236','Dry'],['#2d6786','0.1 mm'],['#44c7bc','1 mm'], ['#ffe094','10+ mm']],
    'Daily rain and snow as liquid water. Select a point to inspect the full weather run.'],
};
for (const mode of ['low', 'high']) maps[mode][1] = [
  ['#102435','Calm'],['#205a70','5 mph'],['#36988d','12 mph'],['#efd782','25+ mph'],
];

function palette(stops) {
  const colors = stops.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i,i+2),16)));
  return Array.from({ length: 256 }, (_, i) => {
    const x = i / 255 * (colors.length - 1), j = Math.min(colors.length-2, Math.floor(x));
    return colors[j].map((v, k) => v + (x-j)*(colors[j+1][k]-v));
  });
}
const ramps = {
  lava: palette(historyMaps.lava[1].map(c=>c[0])),
  load: palette(historyMaps.load[1].map(c=>c[0])),
  drift: palette(historyMaps.drift[1].map(c=>c[0])),
  altitude: palette(['#b0c896','#88a97e','#cbab6e','#bc774d','#b6a393','#f5ebd9']),
  exposure: palette(['#f6ce87','#70ccbd']),
  sea: palette(['#09304a',sea,'#19839a']),
  ice: palette(['#426580', '#78a8c2', ice, '#d9f2f6']),
  land: palette(['#7e8665',land,'#d9bf85','#fbedd3']),
  rock: palette(['#173553','#22606e','#a3714b','#c58d4e']),
  sinking: palette(['#173553','#9279bd']),
  frost: palette(['#122635','#526d9a','#efe5fd']),
  ocean: palette(maps.ocean[1].slice(0,4).map(c => c[0])),
  cloud: palette(maps.cloud[1].map(c => c[0])),
  pressure: palette(maps.pressure[1].map(c => c[0])),
  rain: palette(maps.rain[1].map(c => c[0])),
  wind: palette(maps.low[1].map(c => c[0])),
};
const pick = (ramp, x) => ramp[Math.round(clamp(x) * 255)];

export function raster(canvas, m, mode, average, view) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const { ground: g, sky: a, s, velocity } = m;
  const daily=average ? m.weather.mean : a;
  const img = ctx.createImageData(w, h);
  const off = mode === 'high' ? 2 : 0;
  const value = Float32Array.from(g.z, (_, k) => {
    switch (mode) {
      case 'relief': return g.z[k];
      case 'lava': return g.crust[k]/9000;
      case 'load': return g.sag[k]<0?(1+g.sag[k]/150)/3:(1+g.sag[k]/1000)/3;
      case 'drift': return 0.5+g.sediment[k]/1000;
      case 'exposure': return g.duration[k]/500;
      case 'rock': return g.sinking[k] > 50 ? -g.sinking[k] / 1800 : g.heat[k];
      case 'frost': return a.frost[k] / 9000;
      case 'low': case 'high': return Math.hypot(velocity[4*k+off], velocity[4*k+off+1]) / 25;
      case 'ocean': return Math.hypot(m.ocean.velocity[2*k], m.ocean.velocity[2*k+1]) / 0.3;
      case 'pressure': return 0.5 + a.anomaly[k]/1000;
      case 'cloud': return daily.cloud[k];
      case 'rain': return Math.log10(1 + 100 * (daily.rain[k]+daily.snow[k])) / 3;
      default: return a.ice[k];
    }
  });
  const gradient = Float32Array.from(g.z, (_, k) =>
    (g.z[k%s.width === s.width-1 ? k : k+1] - g.z[k%s.width ? k-1 : k]
    + g.z[k+s.width < g.z.length ? k+s.width : k] - g.z[k>=s.width ? k-s.width : k]) * 0.5);
  for (let y = 0; y < h; y++) {
    const sy = clamp(view.top+(y+0.5)*s.height/h/view.scale-0.5, 0, s.height-1.0001);
    const sy0 = Math.floor(sy), fy = sy-sy0;
    for (let x = 0; x < w; x++) {
      const sx = clamp(view.left+(x+0.5)*s.width/w/view.scale-0.5, 0, s.width-1.0001), fx = sx-Math.floor(sx);
      const k = sy0*s.width+Math.floor(sx), j = k+s.width;
      const mix = f => (1-fy)*(f[k]*(1-fx)+f[k+1]*fx) + fy*(f[j]*(1-fx)+f[j+1]*fx);
      const z = mix(g.z), v = mix(value);
      const slope = mix(gradient);
      let rgb;
      if (mode==='relief') {
        rgb=z<0?pick(ramps.sea,(z+5700)/5700):pick(ramps.altitude,z/5400);
      } else if(mode==='exposure') {
        rgb=z<0?(mix(g.highest)>=0?[182,139,201]:[16,53,81]):pick(ramps.exposure,v);
      } else if (mode==='lava'||mode==='load'||mode==='drift') rgb=pick(ramps[mode],v);
      else if (mode === 'surface') {
        if (z >= 0) rgb = pick(ramps.land, z/4200);
        else if (v > 0.5 || mix(a.sublimating)>=0.5) rgb = pick(ramps.ice, 0.57+(z+3900)/2800);
        else if (mix(a.boiling) >= 0.5) rgb = [238,152,88];
        else rgb = pick(ramps.sea, (z+6000)/6000);
      } else if (mode === 'ocean') {
        rgb = z>=0 ? [174,150,103] : mix(a.ice)>0.5 || mix(a.sublimating)>=0.5 ? [162,209,226] :
          mix(a.boiling)>=0.5 ? [238,152,88] : pick(ramps.ocean,v);
      } else if (mode === 'rock') {
        rgb = mix(g.extension) >= 1 ? [243,205,129] :
          v < 0 ? pick(ramps.sinking, -v) : pick(ramps.rock,v);
      } else if (mode === 'frost') rgb = pick(ramps.frost,v);
      else if (mode === 'rain' || mode === 'cloud' || mode === 'pressure') rgb = pick(ramps[mode],v);
      else rgb = pick(ramps.wind,v);
      const relief = mode === 'surface' || mode === 'rock' || mode==='relief';
      const contour = relief && Math.abs(z/400-Math.round(z/400)) < 0.023;
      const shade = 1 + (relief ? 0.27 : 0.10)*Math.tanh(slope/275) - (contour ? 0.12 : 0);
      const i = 4*(w*y+x);
      const coast = Math.abs(z) < Math.max(20, Math.abs(slope)*0.075);
      for (let c=0;c<3;c++) img.data[i+c] = coast ? [242,223,169][c] : rgb[c]*shade;
      img.data[i+3] = 255;
    }
  }
  ctx.putImageData(img,0,0);
}

function arrow(ctx, x, y, u, v) {
  const speed = Math.hypot(u,v);
  if (speed < 0.3) return;
  const a = u/speed, b = v/speed, r = 6 + 14*clamp(speed/25);
  ctx.moveTo(x-a*r,y-b*r);ctx.lineTo(x+a*r,y+b*r);
  ctx.lineTo(x+a*(r-7)-b*5,y+b*(r-7)+a*5);
  ctx.moveTo(x+a*r,y+b*r);ctx.lineTo(x+a*(r-7)+b*5,y+b*(r-7)-a*5);
}

export function overlay(canvas, base, m, mode, selected, view) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const { s, sky: a, velocity, dominance } = m;
  const dx = view.scale*w/s.width, dy = view.scale*h/s.height;
  ctx.drawImage(base,0,0);
  ctx.save();
  ctx.lineWidth = 1;ctx.strokeStyle = '#d9f2fa24';ctx.beginPath();
  for (let x = w/2; x<w; x+=w/8) {
    for(const xx of [x,w-x]) {ctx.moveTo(xx,0);ctx.lineTo(xx,h);}
  }
  for(let y = h/2; y<h; y+=w/8) {
    for(const yy of [y,h-y]) {ctx.moveTo(0,yy);ctx.lineTo(w,yy);}
  }
  ctx.stroke();
  const currents = mode === 'ocean';
  if (mode === 'low' || mode === 'high' || currents) {
    const field = currents ? m.ocean.velocity : velocity;
    const scale = currents ? 25/0.3 : 1;
    const offset = mode === 'high' ? 2 : 0;
    ctx.beginPath();
    const stride=Math.max(1,Math.ceil(38/dx));
    const x0=Math.floor(view.left+stride/2),y0=Math.floor(view.top+stride/2);
    for (let y=y0;y<view.top+s.height/view.scale;y+=stride)
    for (let x=x0;x<view.left+s.width/view.scale;x+=stride) {
      const i = (s.width*y+x)*(currents?2:4)+offset;
      arrow(ctx,(x+0.5-view.left)*dx,(y+0.5-view.top)*dy,scale*field[i],scale*field[i+1]);
    }
    ctx.lineWidth=5;ctx.strokeStyle='#07142299';ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#effaffdf';ctx.stroke();
    if (!currents && s.count===2 && a.wells.every(well => well.power > 0)) {
      ctx.setLineDash([9,6]);ctx.beginPath();
      for(let y=0;y<s.height;y++) {
        for(let x=1;x<s.width;x++) {
          const k = y*s.width+x;
          if (dominance[k-1] < 0 && dominance[k] >= 0) {
            const fraction = -dominance[k-1]/(dominance[k]-dominance[k-1]);
            ctx.lineTo((x-0.5+fraction-view.left)*dx,(y+0.5-view.top)*dy);
            break;
          }
        }
      }
      ctx.lineWidth=4;ctx.strokeStyle='#ffce7f';ctx.stroke();ctx.setLineDash([]);
    }
  }
  drawSites(ctx,m,view,selected);
  drawCursor(ctx,m.s,view,selected);
  ctx.restore();
}

export function drawSites(ctx,m,view,k) {
  const {width,height,miles,separation}=m.s, {wells}=m.sky;
  const dx=ctx.canvas.width*view.scale/width, dy=ctx.canvas.height*view.scale/height;
  const pitch=separation*width*dx/miles;
  const r=m.s.history?clamp(4*width*dx/miles,4,11):clamp(pitch/13,3.5,15);
  const nearest=nearestWell(m.s,wells,k);
  ctx.font='600 20px system-ui';ctx.textAlign='center';ctx.lineJoin='round';
  for (const well of wells) {
    const x=(width*(0.5+well.x/miles)-view.left)*dx;
    const y=(height/2+width*well.y/miles-view.top)*dy;
    if (x<-r || y<-r || x>ctx.canvas.width+r || y>ctx.canvas.height+r) continue;
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle='#0d1c2a';ctx.strokeStyle=well.power?'#ffdb95':'#c8dce9';
    ctx.lineWidth=Math.min(3,r/3);ctx.fill();ctx.stroke();
    if (well.power) {
      ctx.beginPath();ctx.arc(x,y,r*0.53,0,2*Math.PI);ctx.fillStyle='#ffc468';ctx.fill();
    }
    if (pitch<180 && well!==nearest) continue;
    const label=well.name+(well.power?'':' · dark');
    const labelY=y>48?y-r-14:y+r+29;
    const margin=ctx.measureText(label).width/2+6;
    const labelX=clamp(x,margin,ctx.canvas.width-margin);
    ctx.strokeStyle='#071823';ctx.lineWidth=6;ctx.strokeText(label,labelX,labelY);
    ctx.fillStyle=well.power?'#ffe0a3':'#f4fbff';ctx.fillText(label,labelX,labelY);
  }
}

export function drawCursor(ctx,s,view,k) {
  const {width:w,height:h}=ctx.canvas;
  const x=(k%s.width+0.5-view.left)*w*view.scale/s.width;
  const y=(Math.floor(k/s.width)+0.5-view.top)*h*view.scale/s.height;
  const mileWidth=w*view.scale/s.miles;
  const unit=10**Math.floor(Math.log10(160/mileWidth));
  const distance=unit*[10,5,4,3,2,1].find(n=>n*unit*mileWidth<=160.001);
  const length=distance*mileWidth;
  ctx.fillStyle='#081622ce';ctx.fillRect(20,h-72,length+32,54);
  ctx.textAlign='center';ctx.fillStyle='#e5f1f5';ctx.font='18px system-ui';
  ctx.fillText(distance+' mi',36+length/2,h-46);
  ctx.fillRect(36,h-37,length,3);
  ctx.beginPath();ctx.arc(x,y,12,0,2*Math.PI);ctx.lineWidth=6;ctx.strokeStyle='#102232';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
}
