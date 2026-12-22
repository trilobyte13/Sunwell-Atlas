import { scenarios, radiusMi } from './experiment.mjs';
import { solarTrack, defaultExpansion, directLight } from './stellar.mjs';

const $ = id => document.getElementById(id);
const fmt = (n,d=0) => n.toLocaleString('en-US',{maximumFractionDigits:d});
const sci = n => n ? n.toExponential(3) : '0';
const dates = ['First peak','Before return','Extinction','+10 Myr','+100 Myr','+300 Myr'];
const layers = {light:['Light crust','#e8c679'],basalt:['Basalt','#9e6441'],dense:['Dense residue','#58383c'],root:['Depleted root','#267b79']};
let snapshot = 2, worker, jobs;
const results = new Map();
const current = () => results.get($('case').value);
const row = values => '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
function fill(id,values) { $(id).innerHTML = values.map(row).join(''); }
function pressed(element,on) { element.setAttribute('aria-pressed',String(on)); }

const sea = [[-5500,'#0c2439'],[-3700,'#154b63'],[-1800,'#208082'],[-80,'#83c0af'],[0,'#c5e2c2'],[0.01,'#e8d38d'],[1500,'#da9146'],[3200,'#9a482e'],[5500,'#fff1d1']];
const depthScale = max => [[0,'#0f2a40'],[max*0.35,'#247f83'],[max*0.7,'#e1be76'],[max,'#ad4328']];
const scales = {bed:sea,equilibrated:sea,cold:depthScale(8400),root:depthScale(60000),
  light:depthScale(10000),first:depthScale(6000),stable:[[0,'#153d51'],[1,'#f3b75d']]};

function paintMap(run,frame) {
  const {width:w,height:h} = run, key = $('layer').value;
  const scale = scales[key], lo = scale[0][0], hi = scale.at(-1)[0];
  const pixels = document.createElement('canvas');
  pixels.width=w; pixels.height=h;
  const ctx = pixels.getContext('2d'), im = ctx.createImageData(w,h);
  const stops = scale.map(([v,hex])=>[v,...hex.slice(1).match(/../g).map(n=>parseInt(n,16))]);
  const data = frame.map[key];
  for (let k=0;k<data.length;k++) {
    const v = Math.min(hi,Math.max(lo,data[k]));
    let i=1;
    while (v>stops[i][0]) i++;
    const a=stops[i-1],b=stops[i], u=(v-a[0])/(b[0]-a[0]);
    for (let j=1;j<=3;j++) im.data[k*4+j-1]=a[j]+(b[j]-a[j])*u;
    im.data[k*4+3]=255;
  }
  ctx.putImageData(im,0,0);
  const canvas = $('map'), g=canvas.getContext('2d'), W=canvas.width, H=canvas.height;
  g.imageSmoothingEnabled = key!=='stable';
  g.drawImage(pixels,0,0,W,H);
  $('ramp').style.background='linear-gradient(90deg,'+scale.map(([v,c])=>c+' '+(v-lo)*100/(hi-lo)+'%').join(',')+')';
  $('min').textContent = key==='stable' ? 'Below threshold' : fmt(lo/1000,1)+' km';
  $('max').textContent = key==='stable' ? 'Candidate' : fmt(hi/1000,1)+' km or more';
  const y = (Math.floor(h/2)+0.5)*H/h;
  g.setLineDash([10,7]); g.strokeStyle='#fff9e0bb'; g.lineWidth=2;
  g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); g.setLineDash([]);
  g.font='bold 19px system-ui'; g.textAlign='center';
  if (run.mode!=='none') {
    const dx=run.distance*radiusMi*W/run.miles/2;
    const points = !dx ? [[0,'1+2']] : [[-dx,'1'],[dx,'2']];
    for (const [shift,label] of points) {
      if (label==='2' && frame.age<41) continue;
      const x=W/2+shift;
      g.fillStyle='#0f2933'; g.strokeStyle='#ffefbd';
      g.beginPath();g.arc(x,y,label.length>1?23:16,0,2*Math.PI);g.fill();g.stroke();
      g.fillStyle='#ffefbd';g.fillText(label==='1+2' && frame.age<41?'1':label,x,y+7);
    }
  }
  g.fillStyle='#fff9e0';g.fillRect(26,H-31,W*200/run.miles,4);
  g.textAlign='left';g.fillText('200 mi',26,H-42);
}

function section(run,map) {
  const g=$('section').getContext('2d'), w=run.width, start=w*Math.floor(run.height/2);
  const px=i=>58+(i+0.5)*646/w;
  const base = new Float64Array(w);
  let max=60000;
  for(let i=0;i<w;i++) {
    const k=start+i, crust=map.basalt[k]+map.light[k]+map.dense[k];
    max=Math.max(max,crust+Math.max(40000,map.root[k]));
  }
  max=Math.ceil(max/20000)*20000;
  const py=v=>22+260*v/max;
  g.clearRect(0,0,720,332);
  g.fillStyle='#ecf0e9';g.fillRect(58,22,646,260);
  g.textAlign='right';g.font='19px system-ui';g.lineWidth=1;
  for(let d=0;d<=max;d+=20000) {
    g.fillStyle='#375353';g.fillText(d/1000,48,py(d)+6);
    g.strokeStyle='#cad5cf';g.beginPath();g.moveTo(58,py(d));g.lineTo(704,py(d));g.stroke();
  }
  for(const [name,[,color]] of Object.entries(layers)) {
    g.fillStyle=color;
    for(let i=0;i<w;i++) {
      const v=map[name][start+i];
      g.fillRect(px(i)-323/w,py(base[i]),646/w+0.5,260*v/max);
      if(name!=='root') base[i]+=v;
    }
  }
  g.strokeStyle='#532615';g.setLineDash([6,5]);g.lineWidth=1.8;g.beginPath();
  for(let i=0;i<w;i++) g.lineTo(px(i),py(base[i]+40000));
  g.stroke();g.setLineDash([]);g.fillStyle='#375353';g.textAlign='center';
  for(const x of [-500,-250,0,250,500]) g.fillText(x+' mi',381+646*x/run.miles,315);
}

function display() {
  const s=current();
  if(!s) return;
  const t=s.frames[snapshot], rows=s.frames;
  paintMap(s,t);
  section(s,t.map);
  $('probe').textContent='Point to the map for a column reading.';
  $('age').textContent='At '+t.age+' Myr · '+dates[snapshot];
  $('stats').innerHTML = [['Exposed land',fmt(t.landMi2)+' mi²'],['Largest strong root',fmt(t.blockMi2)+' mi²'],
    ['Highest bed above sea',fmt(t.high)+' m'],['Sea rise',fmt(t.level,1)+' m']]
    .map(([label,v])=>'<div class="metric"><span>'+label+'</span><strong>'+v+'</strong></div>').join('');
  $('interpret').textContent='Removing heat and equilibrating loads now would leave '+fmt(t.coldLandMi2)+' mi² above sea level.';
  $('diagnostic').textContent='Peak thermal lift is '+fmt(t.maxThermalM,2)+' m. The cold calculation retains the current dense residue.';
  fill('series',rows.map(x=>[x.age,fmt(x.level,1),fmt(x.high),fmt(x.maxDepth),fmt(x.maxThermalM,2),fmt(x.landMi2),sci(x.budget.light)]));
  $('series').rows[snapshot].className='active';
  fill('ledger',rows.map(({age,budget:b})=>[age,...[b.input,b.basalt+b.light+b.dense+b.root,b.returned,b.supplied,b.spent,b.heat,b.lost].map(sci)]));
  $('balance').textContent='Largest relative residual across water, mass and heat budgets is '+sci(Math.max(...rows.flatMap(r=>[r.waterError,r.budget.massError,r.budget.heatError])))+'.';
}

function compare() {
  fill('cases',scenarios.map(s=>{
    const t=results.get(s.id)?.frames[snapshot];
    const button='<button data-id="'+s.id+'">'+s.id+' · '+s.title+'</button>';
    return [button,s.mode==='none'?'—':s.distance*radiusMi+' mi',...(t?[t.landMi2,t.coldLandMi2,t.supportKm3,t.blockMi2].map(n=>fmt(n)):['…','…','…','…'])];
  }));
  for(const btn of $('cases').querySelectorAll('button')) {
    const active=btn.dataset.id===$('case').value;
    pressed(btn,active);
    btn.closest('tr').classList.toggle('active',active);
    btn.onclick=()=>{ $('case').value=btn.dataset.id; choose(); $('plots').scrollIntoView(); };
  }
  const [a,b,c]=['A','B','C'].map(id=>results.get(id)?.frames[snapshot].supportKm3);
  $('contrast').textContent=c==null || a==null || b==null ? 'Comparing matched cases…' :
    'Cold support changes by '+fmt(c-a)+' km³ from A to C and by '+fmt(c-b)+' km³ from B to C.';
}

function choose() {
  const ready=!!current();
  $('plots').hidden=!ready;
  for(const button of $('dates').children) pressed(button,Number(button.dataset.frame)===snapshot);
  if(ready) display();
  compare();
}

function runAll() {
  worker?.terminate();
  results.clear();
  const options={seed:Number($('seed').value),meltDepthM:Number($('depth').value)*1000};
  jobs=scenarios.map(s=>s.id).sort((a,b)=>Number(b===$('case').value)-Number(a===$('case').value));
  const url=URL.createObjectURL(new Blob([STUDY_WORKER],{type:'text/javascript'}));
  const active=new Worker(url);
  URL.revokeObjectURL(url);
  worker=active;
  function next() {
    const id=jobs.shift();
    $('status').textContent='Seed '+options.seed+' · '+fmt(options.meltDepthM/1000,1)+' km · '+(id?'Calculating '+id+'…':'All six cases ready');
    if(id) active.postMessage({id,options});
    else active.terminate();
  }
  active.onmessage=({data})=>{
    if(active!==worker) return;
    if(data.error) { $('status').textContent=data.error; active.terminate(); return; }
    results.set(data.result.id,data.result);
    if(data.result.id===$('case').value) choose();
    else compare();
    next();
  };
  active.onerror=e=>{ if(active===worker) $('status').textContent='Study failed. '+e.message; };
  choose();
  next();
}

function stars() {
  const factor=Number($('expansion').value), track=solarTrack(factor);
  $('factor').value=factor+'×';
  for(const b of $('presets').children) pressed(b,Number(b.value)===factor);
  fill('flux',track.map(star=>{
    const light=directLight(star,1000);
    return [star.phase,fmt(star.diameterMi,1),fmt(star.kelvin),fmt(star.relative,2)+'×',fmt(light.centerMi,1),fmt(light.wattsM2)];
  }));
  $('flux').rows[3].className='active';
  $('starNote').textContent='The first giant reaches '+fmt(track[3].diameterMi)+' miles across and emits '+fmt(track[3].relative,1)+' times the power of the mature star. The rock comparison stays fixed.';
}
$('map').onpointermove=e=>{
  const s=current();
  if(!s) return;
  const {width:w,height:h}=s, map=s.frames[snapshot].map;
  const x=Math.floor(e.offsetX*w/$('map').clientWidth), y=Math.floor(e.offsetY*h/$('map').clientHeight), k=x+y*w;
  if(x<0||x>=w||y<0||y>=h) return;
  $('probe').textContent='Bed '+fmt(map.bed[k])+' m · light crust '+fmt(map.light[k]/1000,1)+' km · root '+fmt(map.root[k]/1000,1)+' km';
};
$('layers').innerHTML=Object.values(layers).map(([name,color])=>'<span><i class="dot" style="background:'+color+'"></i>'+name+'</span>').join('');
for(const s of scenarios) $('case').add(new Option(s.id+' · '+s.title,s.id));
$('case').value='C';
$('case').onchange=choose;
$('layer').onchange=display;
$('settings').onsubmit=e=>{ e.preventDefault(); runAll(); };
dates.forEach((date,i)=>{
  const b=document.createElement('button');
  b.textContent=date; b.dataset.frame=i;
  b.onclick=()=>{snapshot=i;choose();};
  $('dates').append(b);
});
for(const ratio of [10,20,30,100,256]) {
  const b=document.createElement('button');
  b.value=ratio; b.textContent=ratio===256?'Full · 256×':ratio+'×';
  b.onclick=()=>{ $('expansion').value=ratio; stars(); };
  $('presets').append(b);
}
$('expansion').value=defaultExpansion;
$('expansion').oninput=stars;
stars();
runAll();
