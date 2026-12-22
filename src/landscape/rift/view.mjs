import { terrain } from '../../origins/evolution/terrain.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { defaults, presets, pairBand } from './forcing.mjs';

const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:d});
const pct=x=>x==null?'—':fmt(x*100,1)+'%';
const temp=flux=>Math.pow(flux/sigma,0.25)*1.8-459.67;
const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
const percent=['duty','share','absorption'];
const controls=Array.from($('form').querySelectorAll('input,select'));
for(const el of controls) el.value=percent.includes(el.id)?Math.round(defaults[el.id]*100):defaults[el.id];
let job, result;

const scales={
  light:[[-Infinity,'#102f48','Below 32°F'],[32,'#98bf73','32–122°F'],[122,'#e8a652','122–212°F'],[212,'#a63527','Above 212°F']],
  heat:[[0,'#0a253b','Under 5 K'],[5,'#1b7074','5–25 K'],[25,'#9dbd86','25–75 K'],[75,'#e3ba6e','75–150 K'],[150,'#c25837','150 K or more']],
  fault:[[-Infinity,'#1b5777','Down >250 m'],[-250,'#81afa4','Down 10–250 m'],[-10,'#eee5cc','Within 10 m'],[10,'#d59a54','Up 10–250 m'],[250,'#a64c32','Up >250 m']],
  fresh:[[0,'#113249','Under 1 m'],[1,'#216a73','1–100 m'],[100,'#91ba91','100–500 m'],[500,'#ebbc71','500–1,000 m'],[1000,'#c35c36','1 km or more']],
  age:[[-1,'#113249','Under 1 m of basalt'],[0,'#f6d786','0–10 Myr'],[10,'#cb774f','10–20 Myr'],[20,'#86434a','20–40 Myr'],[40,'#91ba91','40 Myr or older']],
  cut:[[0,'#103046','Under 1 m'],[1,'#1e757b','1–30 m'],[30,'#98bc87','30–100 m'],[100,'#edbd6e','100–200 m'],[200,'#ad4b33','200 m or more']],
  old:[[0,'#973b31','Under 4 km'],[4000,'#d77b40','4–6 km'],[6000,'#dab979','6–6.99 km'],[6990,'#17445d','Near 7 km'],[7010,'#508d89','Thickened']]
};
const notes={
  bed:'Elevations share a fixed sea-level scale. Each case conserves the same water volume.',
  light:'Averaged absorbed sunlight across both land and ocean. The gold contour traces the coast. The living sources are identical in both cases.',
  heat:'Equivalent excess temperature averaged over a 150 km mantle column. This proxies weakening at depth.',
  fault:'Residual vertical displacement on each side of two prescribed normal faults. Thinning and thickening are counted separately.',
  fresh:'Basalt added at the extending axis from a finite reserve. The rest of the opening thins existing crust.',
  age:'Mass-weighted time since the axial basalt was added. Mixed ages share a cell.',
  old:'The initial 7 km oceanic sheet moves away from the axis and shortens at the outer margins.',
  cut:'Gross erosion accumulated during seven wet windows. Sediment can be deposited and eroded again.'
};

function value(frame,layer,i) {
  return layer==='light'?temp(result.flux[i]):frame.map[layer][i];
}
function viewport() {
  const {s,waves}=result;
  const zoom=$('area').value==='all'?1:3;
  const width=s.width/zoom,height=s.height/zoom;
  const cell=s.miles/s.width;
  const site=zoom===1?{x:0,y:0}:waves.at(-1)[Number($('area').value)];
  const offset=(span,size,pos)=>Math.max(0,Math.min(span-size,Math.round((span-size)/2+pos/cell)));
  const x=offset(s.width,width,site.x),y=offset(s.height,height,site.y);
  return {width,height,x,y,miles:cell*width,cell};
}
function draw(side,frame,layer) {
  const canvas=$(side), ctx=canvas.getContext('2d'), {s,waves}=result;
  const stats=$('epoch').value==='active' ?
    [['Land',fmt(frame.land)+' mi²'],['32–122°F',pct(frame.mild)],['Above 122°F',pct(frame.hot)]] :
    [['Land',fmt(frame.land)+' mi²'],['High point',fmt(frame.high)+' m'],['Shelf',fmt(frame.shelf)+' mi²']];
  $(side+'Title').textContent=frame.name;
  $(side+'Stats').innerHTML=stats.map(([label,v])=>'<small>'+label+'<b>'+v+'</b></small>').join('');
  canvas.setAttribute('aria-label',frame.name+' · '+$('layer').selectedOptions[0].textContent);
  const area=viewport();
  if(layer==='bed') {
    const bed=new Float32Array(area.width*area.height);
    for(let row=0;row<area.height;row++) {
      const i=(row+area.y)*s.width+area.x;
      bed.set(frame.map.bed.subarray(i,i+area.width),row*area.width);
    }
    terrain(canvas,{map:{bed}},'bed',area,area.miles);
  } else drawLayer(ctx,canvas,frame,area,layer);
  for(const wave of $('scars').checked?waves:[waves.at(-1)]) {
    const last=wave===waves.at(-1);
    for(const site of wave) {
      const x=(site.x/area.cell+s.width/2-area.x)*canvas.width/area.width;
      const y=(site.y/area.cell+s.height/2-area.y)*canvas.height/area.height;
      ctx.beginPath();
      ctx.arc(x,y,last?6:4,0,Math.PI*2);
      ctx.fillStyle='#162831';ctx.strokeStyle=last?'#fff2c9':'#f7c679';ctx.lineWidth=2;
      if(last) ctx.fill();
      ctx.stroke();
    }
  }
}

function drawLayer(ctx,canvas,frame,area,layer) {
  const {s}=result;
  const small=document.createElement('canvas');
  small.width=s.width;small.height=s.height;
  const c=small.getContext('2d'), img=c.createImageData(s.width,s.height);
  const scale=scales[layer].map(([a,b])=>[a,...b.slice(1).match(/../g).map(v=>parseInt(v,16)),255]);
  const bed=frame.map.bed;
  for(let i=0;i<bed.length;i++) {
    const v=value(frame,layer,i);
    let j=0;
    while(j+1<scale.length && v>=scale[j+1][0]) j++;
    const coast=layer==='light' && bed[i]>=0 && (bed[i-s.width]<0 || bed[i+s.width]<0 ||
      (i%s.width && bed[i-1]<0) || (i%s.width!==s.width-1 && bed[i+1]<0));
    const color=scale[j];
    img.data[4*i]=coast?255:color[1];img.data[4*i+1]=coast?229:color[2];
    img.data[4*i+2]=coast?166:color[3];img.data[4*i+3]=255;
  }
  c.putImageData(img,0,0);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(small,area.x,area.y,area.width,area.height,0,0,canvas.width,canvas.height);
}

function render() {
  if(!result) return;
  const {s,minimum,mean}=result, epoch=$('epoch').value;
  const active=epoch==='active';
  $('layer').querySelector('[value="light"]').disabled=!active;
  if(!active && $('layer').value==='light') $('layer').value='bed';
  const layer=$('layer').value, frames=result[epoch];
  const a=frames[Number($('compare').value)],b=frames[3];
  draw('left',a,layer);
  draw('right',b,layer);
  $('story').textContent='Nearest living neighbor averaged '+fmt(mean)+' mi across seven generations. The closest pair was '+fmt(minimum)+' mi apart.';
  $('legend').innerHTML=layer==='bed' ?
    '−5.6 km <i class="bar" style="background:linear-gradient(90deg,#0a2133,#19667a 22%,#a5d1bf 31%,#eed98e 31%,#5e955e 42%,#996042 72%,#fff9e8)"></i> 12.5 km and higher' :
    scales[layer].map(([,color,label])=>'<span><i style="background:'+color+'"></i>'+label+'</span>').join('');
  $('caption').textContent=notes[layer];
  $('probe').textContent='Point at either map to compare the same location. Dots mark the last three '+(active?'suns.':'extinct wells.');
  $('data').innerHTML=frames.map(r=>'<tr>'+[r.name,fmt(r.meanOpeningKm,1)+' km',fmt(1000*r.minimumOpeningKm)+' m',
    fmt(r.newKm3)+' km³',fmt(r.localRelief)+' m',fmt(r.erodedKm3)+' km³',fmt(r.land)+' mi²'].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
  $('guide').textContent='Two identical stars at '+fmt(s.altitude)+' mi height, visible '+pct(s.duty)+' of the time with '+pct(s.absorption)+' absorption. The distances below are between the stars.';
  $('pairs').innerHTML=Object.entries(presets).map(([type,star])=>{
    const {hot,cold,steam}=pairBand(s,type);
    return '<tr class="'+(s.type===type?'selected':'')+'">'+[type,star.diameterMi+' mi',fmt(star.kelvin)+' K',
      steam?'Under '+fmt(steam)+' mi':'Never',cold?fmt(hot)+'–'+fmt(cold)+' mi':'Too cold'].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }).join('');
}

function inspect(e) {
  if(!result) return;
  const {s}=result, r=e.currentTarget.getBoundingClientRect();
  const area=viewport();
  const x=area.x+Math.floor((e.clientX-r.left)*area.width/r.width);
  const y=area.y+Math.floor((e.clientY-r.top)*area.height/r.height);
  if(x<0 || y<0 || x>=s.width || y>=s.height) return;
  const layer=$('layer').value, frames=result[$('epoch').value];
  const units=({light:'°F',age:' Myr',heat:' K'})[layer]??' m';
  $('probe').textContent=[Number($('compare').value),3].map(k=>{
    const f=frames[k],v=value(f,layer,y*s.width+x);
    return f.name+'  '+(layer==='age' && v<0?'no sample':fmt(v,1)+units);
  }).join('     •     ');
}

function stop(message) {
  job?.terminate();job=null;
  $('stop').disabled=true;$('status').textContent=message;
}
function run() {
  stop('Preparing comparison…');
  const options=Object.fromEntries(controls.map(el=>[el.id,typeof defaults[el.id]==='string'
    ? el.value : Number(el.value)/(percent.includes(el.id)?100:1)]));
  const worker=new Worker(url);
  job=worker;$('stop').disabled=false;
  $('results').hidden=true;
  worker.onerror=e=>{if(job===worker) stop(e.message);};
  worker.onmessage=({data})=>{
    if(job!==worker) return;
    if(data.error) return stop(data.error);
    if(data.step) {
      $('status').textContent=data.step>=data.total-1?'Cooling and checking rock budgets…':'Completed generation '+data.step+' of '+(data.total-1)+'…';
      return;
    }
    result=data.result;
    const s=result.s;
    stop('Seed '+s.seed+' · '+s.type+' · '+s.altitude+' mi high · '+s.spacing+' mi spacing · '+pct(s.share)+' heat moved · '+s.rate+' mm/yr maximum · '+s.width+' cells across');
    render();
    $('results').hidden=false;
  };
  worker.postMessage(options);
}
$('stop').onclick=()=>stop('Stopped. Run comparison to restart.');
$('form').onsubmit=e=>{e.preventDefault();run();};
function edited() {
  stop('Settings changed. Run comparison to update the maps.');
  $('results').hidden=true;
}
$('form').oninput=edited;
for(const btn of document.querySelectorAll('[data-case]')) btn.onclick=()=>{
  const [type,altitude,spacing]=btn.dataset.case.split(' ');
  $('type').value=type;
  $('altitude').value=altitude;
  $('spacing').value=spacing;
  edited();
};
for(const id of ['epoch','layer','compare','area','scars']) $(id).onchange=render;
for(const id of ['left','right']) $(id).onpointermove=inspect;
run();
