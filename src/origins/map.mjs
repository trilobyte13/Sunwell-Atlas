import { clamp, span } from './geology.mjs';

const sea = '#0c4866', ice = '#a2d1e2', land = '#ae9667', steam = '#ee9858';
export const maps = {
  surface: ['Surface', [[ice, 'Ice'], [sea, 'Open sea'], [steam, 'Boiling'], [land, 'Land']],
    'Relief beneath the ice shows the seafloor. Select a point to inspect its water column.'],
  rock: ['Crust', [['#173553','Stable'], ['#a3714b','Thermal uplift'], ['#f3cd81','Extension risk'], ['#9279bd','Cooling']],
    'Gold marks where estimated bending exceeds the local strength threshold. Purple shows lost thermal support.'],
  frost: ['CO₂ frost', [['#122635','Gas released'], ['#526d9a','Partial frost'], ['#efe5fd','Full frost']],
    'The initial carbon stock is 9,000 kg/m². Sublimation adds gas to the shared atmosphere.'],
  low: ['Surface wind', [], 'Near-surface winds respond to pressure differences. Steep slopes impede the flow.'],
  high: ['Upper wind', [], 'The return flow rises above terrain. The dashed line compares the two sources.'],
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

export function raster(canvas, m, mode, average=false) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const { ground: g, sky: a, s, velocity } = m;
  const daily=average ? m.weather.mean : a;
  const img = ctx.createImageData(w, h);
  const off = mode === 'high' ? 2 : 0;
  const value = Float32Array.from(g.z, (_, k) => {
    switch (mode) {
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
    const sy = clamp((y+0.5)*s.height/h-0.5, 0, s.height-1.0001);
    const sy0 = Math.floor(sy), fy = sy-sy0;
    for (let x = 0; x < w; x++) {
      const sx = clamp((x+0.5)*s.width/w-0.5, 0, s.width-1.0001), fx = sx-Math.floor(sx);
      const k = sy0*s.width+Math.floor(sx), j = k+s.width;
      const mix = f => (1-fy)*(f[k]*(1-fx)+f[k+1]*fx) + fy*(f[j]*(1-fx)+f[j+1]*fx);
      const z = mix(g.z), v = mix(value);
      const slope = mix(gradient);
      let rgb;
      if (mode === 'surface') {
        if (z >= 0) rgb = pick(ramps.land, z/4200);
        else if (v > 0.5) rgb = pick(ramps.ice, 0.57+(z+3900)/2800);
        else if (mix(a.boiling) >= 0.5) rgb = [238,152,88];
        else rgb = pick(ramps.sea, (z+6000)/6000);
      } else if (mode === 'ocean') {
        rgb = z>=0 ? [174,150,103] : mix(a.ice)>0.5 ? [162,209,226] :
          mix(a.boiling)>=0.5 ? [238,152,88] : pick(ramps.ocean,v);
      } else if (mode === 'rock') {
        rgb = mix(g.extension) >= 1 ? [243,205,129] :
          v < 0 ? pick(ramps.sinking, -v) : pick(ramps.rock,v);
      } else if (mode === 'frost') rgb = pick(ramps.frost,v);
      else if (mode === 'rain' || mode === 'cloud' || mode === 'pressure') rgb = pick(ramps[mode],v);
      else rgb = pick(ramps.wind,v);
      const relief = mode === 'surface' || mode === 'rock';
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

export function overlay(canvas, base, m, mode, selected) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const { s, sky: a, velocity, dominance } = m;
  const dx = w/s.width, dy = h/s.height;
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
    for (let y=2;y<s.height;y+=4) for (let x=2;x<s.width;x+=4) {
      const i = (s.width*y+x)*(currents?2:4)+offset;
      arrow(ctx,(x+0.5)*dx,(y+0.5)*dy,scale*field[i],scale*field[i+1]);
    }
    ctx.lineWidth=5;ctx.strokeStyle='#07142299';ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#effaffdf';ctx.stroke();
    if (!currents && a.wells.every(well => well.power > 0)) {
      ctx.setLineDash([9,6]);ctx.beginPath();
      for(let y=0;y<s.height;y++) {
        for(let x=1;x<s.width;x++) {
          const k = y*s.width+x;
          if (dominance[k-1] < 0 && dominance[k] >= 0) {
            const fraction = -dominance[k-1]/(dominance[k]-dominance[k-1]);
            ctx.lineTo((x-0.5+fraction)*dx,(y+0.5)*dy);
            break;
          }
        }
      }
      ctx.lineWidth=4;ctx.strokeStyle='#ffce7f';ctx.stroke();ctx.setLineDash([]);
    }
  }
  ctx.font = '600 21px system-ui';ctx.textAlign='center';ctx.lineJoin='round';
  for(const well of a.wells) {
    const x = (0.5+well.x/span)*w, y = h/2;
    ctx.beginPath();ctx.arc(x,y,16,0,2*Math.PI);
    ctx.fillStyle='#0d1c2a';ctx.strokeStyle=well.power?'#ffdb95':'#c8dce9';
    ctx.lineWidth=3;ctx.fill();ctx.stroke();
    if (well.power) {
      ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.fillStyle='#ffc468';ctx.fill();
    }
    const label=well.name + (well.power?'':' · dark');
    ctx.strokeStyle='#071823';ctx.lineWidth=7;ctx.strokeText(label,x,y-30);
    ctx.fillStyle=well.power?'#ffe0a3':'#f4fbff';ctx.fillText(label,x,y-30);
  }
  const x = (selected%s.width+0.5)*dx, y = (Math.floor(selected/s.width)+0.5)*dy;
  ctx.beginPath();ctx.arc(x,y,12,0,2*Math.PI);ctx.lineWidth=6;ctx.strokeStyle='#102232';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
  ctx.fillStyle='#081622c9';ctx.fillRect(20,h-72,192,54);
  ctx.fillStyle='#e5f1f5';ctx.font='18px system-ui';ctx.fillText('40 mi',115,h-46);
  ctx.fillRect(36,h-37,40*w/span,3);
  ctx.restore();
}
