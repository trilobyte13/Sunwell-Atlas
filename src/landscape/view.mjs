import {terrain,key} from '../origins/evolution/terrain.mjs';

const $=id=>document.getElementById(id);
const num=id=>Number($(id).value);
const fmt=(n,d=0)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:d});
const stages=['Initial construction','Crustal spreading','Rivers and sediment','Mobile surface melt','Evolving fractures','Stress-sensitive flow'];
const layers={sediment:3500,cut:6000,moved:400};
const jobs=new Map();
let samples={},survey,chains;

const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
function run(kind,options,cacheKey) {
  const status=$(kind+'Status');
  jobs.get(kind)?.terminate();
  jobs.delete(kind);
  function show(result,saved) {
    if(kind==='survey') {
      survey=result;
      status.textContent='Seed '+result.s.seed+' · '+result.s.width+' cells · '+result.s.expansion+'× · '+
        result.s.peakYears+' yr · '+result.s.runoff+'× runoff'+(saved?' · saved':' · computed');
      render();
    } else {
      chains=result;
      status.textContent=result.spacing+' mi apart · '+(saved?'saved':'computed');
      ridge();
    }
  }
  if(samples[cacheKey]) return show(samples[cacheKey],true);
  const worker=new Worker(url);
  jobs.set(kind,worker);
  status.textContent='Starting calculation…';
  function fail(message) {
    worker.terminate();
    if(jobs.get(kind)===worker) status.textContent=message;
  }
  worker.onerror=e=>fail(e.message);
  worker.onmessage=({data})=>{
    if(jobs.get(kind)!==worker) return;
    if(data.error) return fail(data.error);
    if(data.step) {
      status.textContent='Calculating '+data.step+' of '+data.total+' pulses…';
      return;
    }
    worker.terminate();
    jobs.delete(kind);
    show(data.result,false);
  };
  worker.postMessage({kind,options});
}

function choose(seed) {
  if(seed!=null) {
    $('seed').value=seed;
    $('width').value=192;
    $('expansion').value=20;
    $('peak').value=100;
    $('runoff').value=1;
  }
  const opts={seed:num('seed'),width:num('width'),runoff:num('runoff'),expansion:num('expansion'),peakYears:num('peak')};
  const reference=opts.width===192 && opts.runoff===1 && opts.expansion===20 && opts.peakYears===100;
  run('survey',opts,reference?'survey'+opts.seed:'');
}
function selectChain(spacing) {
  $('spacing').value=spacing;
  run('chain',{spacing},'chain'+spacing);
}

function stats(id,entries) {
  $(id+'stats').innerHTML=entries.map(([key,v])=>'<small>'+key+'<b>'+v+'</b></small>').join('');
}

function render() {
  if(!survey) return;
  const {s,sites,stages:rows}=survey;
  const a=rows[num('left')],b=rows[num('right')],field=$('mode').value;
  const scale=layers[field];
  function draw(id,t) {
    const frame=scale?{map:{old:Float32Array.from(t.map[field],v=>v*100000/scale)}}:t;
    terrain($(id),frame,scale?'old':'bed',s,num('zoom'),$('sites').checked?sites:[]);
    stats(id,[['Land (mi²)',fmt(t.land)],['High point',fmt(t.high/1000,2)+' km'],
      ['95th percentile',fmt(t.p95/1000,2)+' km'],['Compactness',fmt(t.shape.compactness,2)]]);
  }
  draw('a',a);draw('b',b);
  key($('legend'),scale?'old':'bed');
  if(scale) {
    $('legend').firstChild.textContent='0 m';
    $('legend').lastChild.textContent=fmt(scale)+' m and deeper';
    $('legend').removeAttribute('title');
  }
  $('stages').innerHTML=rows.map((v,i)=>'<tr data-stage="'+i+'" class="'+(b===v?'active':'')+'">'+
    '<td><button class="pick">'+i+' · '+stages[i]+'</button></td>'+
    [fmt(v.land),fmt(v.shelf),fmt(v.high/1000,2),fmt(v.p95/1000,2),fmt(v.shape.compactness,2),
      fmt(v.sedimentKm3),fmt(v.movedKm3)].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');
  const diff=n=>(n>0?'+':'')+fmt(n);
  $('comparison').textContent='Right minus left · '+diff(b.high-a.high)+' m at the highest point, '+
    diff(b.p95-a.p95)+' m at the 95th percentile and '+diff(b.land-a.land)+' mi² of land.';
  const residual=Math.max(...rows.flatMap(r=>[r.massError,r.waterError]));
  $('budget').textContent='Maximum relative rock or water imbalance '+residual.toExponential(2)+
    '. Sediment is the present inventory. Erosion and melt movement accumulate over 511 Myr and can include reworked deposits.';
  $('probe').textContent='Point to either map to compare the same cell. Each sample covers '+fmt(s.miles/s.width,1)+' miles per side.';
}

function probe(e) {
  if(!survey) return;
  const {s,stages:rows}=survey;
  const canvas=e.currentTarget,scale=num('zoom')/s.miles;
  const x=Math.floor((0.5+(e.offsetX/canvas.clientWidth-0.5)*scale)*s.width);
  const y=Math.floor((0.5+(e.offsetY/canvas.clientHeight-0.5)*scale)*s.height);
  if(x<0||x>=s.width||y<0||y>=s.height) return;
  const at=side=>rows[num(side)].map[$('mode').value][y*s.width+x];
  $('probe').textContent='Column '+(x+1)+', row '+(y+1)+' · Left '+fmt(at('left'),1)+' m · Right '+fmt(at('right'),1)+
    ' m · Difference '+fmt(at('right')-at('left'),1)+' m';
}

function ridge() {
  const {trials,sites,s,spacing}=chains;
  const span=Math.max(960,4*spacing+450);
  for(const trial of trials) {
    const id=trial.aligned?'aligned':'radial';
    terrain($(id),trial.frame,'bed',s,span,sites);
    stats(id,[['Minimum rise',fmt(trial.axis.least)+' m'],['Axis raised ≥1 km',fmt(trial.axis.raisedShare*100)+'%'],
      ['Axis above sea',fmt(trial.axis.exposedShare*100)+'%']]);
  }
  key($('chainKey'),'bed');
  const c=$('cross').getContext('2d');
  const profiles=trials.map(t=>t.axis.profile);
  const height=Math.ceil(Math.max(...profiles.flatMap(p=>p.map(v=>v.rise)))/1000)*1000;
  const x=t=>64+0.5*(1+t/(2*spacing))*950;
  const y=z=>12+160*(height-z)/(height+1000);
  c.clearRect(0,0,1060,215);c.font='18px system-ui';c.textAlign='right';
  for(let v=0;v<=height;v+=1000) {
    c.strokeStyle=v===1000?'#654c36':'#dde4de';c.lineWidth=1;
    c.setLineDash(v===1000?[5,6]:[]);c.beginPath();c.moveTo(64,y(v));c.lineTo(1014,y(v));c.stroke();
    if(v%2000===0) {c.fillStyle='#334c4f';c.fillText(v/1000+' km',54,y(v)+6);}
  }
  c.setLineDash([]);c.textAlign='center';
  for(const site of sites) {
    c.beginPath();c.moveTo(x(site.x),12);c.lineTo(x(site.x),172);c.strokeStyle='#d8ded9';c.stroke();
    c.fillText(site.x+' mi',x(site.x),201);
  }
  profiles.forEach((p,j)=>{
    c.beginPath();c.lineWidth=3.5;c.strokeStyle=j?'#c05727':'#1a658a';
    for(const v of p) c.lineTo(x(v.x),y(v.rise));
    c.stroke();
  });
  $('axisNote').textContent='The weakest aligned segment '+(trials[1].axis.least>=1000?
    'clears the 1 km test.':'falls below the 1 km test.')+' This threshold is an experimental comparison, independent of whether the axis is above sea level.';
}

for(const side of ['left','right']) stages.forEach((stage,i)=>$(side).add(new Option(i+' · '+stage,i)));
$('left').value=0;$('right').value=5;
$('survey').onsubmit=e=>{e.preventDefault();choose();};
$('ridge').onsubmit=e=>{e.preventDefault();selectChain(num('spacing'));};
for(const id of ['mode','zoom','left','right','sites']) $(id).onchange=render;
for(const id of ['a','b']) $(id).onpointermove=probe;
for(const btn of document.querySelectorAll('[data-seed]')) btn.onclick=()=>choose(Number(btn.dataset.seed));
for(const btn of document.querySelectorAll('[data-mi]')) btn.onclick=()=>selectChain(Number(btn.dataset.mi));
$('stages').onclick=e=>{
  const tr=e.target.closest('tr');
  if(!tr) return;
  const i=Number(tr.dataset.stage);
  $('left').value=Math.max(0,i-1);$('right').value=i;
  $('mode').value='bed';render();
};
async function load() {
  try {
    const bytes=Uint8Array.from(atob($('samples').textContent),x=>x.charCodeAt(0));
    const input=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    samples=await new Response(input).json();
  } catch {
    // Browsers without gzip streams compute the same cases locally.
    samples={};
  }
  choose();selectChain(num('spacing'));
}
load();
