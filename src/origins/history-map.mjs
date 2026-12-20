import { horizon, historyDefaults } from './generations.mjs';

const el=id=>document.getElementById(id);
const fmt=(v,digits=0)=>v.toLocaleString('en-US',{maximumFractionDigits:digits});
const water='#103551', uplift='#70ccbd', fresh='#f6ce87';
export const historyMaps={
  relief:['Relief',[[water,'Deep ocean'],['#328695','Shelf'],['#b0c896','Lowlands'],['#cc965d','Highlands'],['#f5ebd9','Summits']],
    'Bed elevation relative to the moving sea level. The overlying ice is hidden. Select a cell to inspect its history.'],
  lava:['Volcanic rock',[[water,'Basement'],['#944453','3 km'],['#de7750','6 km'],[fresh,'9+ km']],
    'Total thickness erupted at each location before erosion and subsidence. New generations can open different vents.'],
  load:['Flexure',[[uplift,'Raised rim'],[water,'Stable'],['#5d6aab','1 km down'],['#d096cc','2+ km down']],
    'A volcanic load bends the crust downward. Broad, shallow uplift can occur beyond the loaded area.'],
  drift:['Sediment',[['#cd6653','Eroded'],[water,'Unchanged'],['#eace81','Deposited']],
    'Net material removed or deposited since year zero. The color scale saturates at 500 m in either direction.'],
  exposure:['Emergence',[[water,'Never exposed'],['#b68bc9','Submerged again'],[fresh,'New land'],[uplift,'500,000+ years']],
    'Purple banks were once land. Gold to green shows how long the land has remained continuously above water.'],
  rock:['Mantle',[['#173553','Stable'],['#bf8150','Uplift'],['#f3cd81','Extension risk'],['#9279bd','Cooling']],
    'Thermal support fades after shutdown. Gold marks possible extension from bending under the combined uplift and load.'],
};

export function setupHistory() {
  document.body.classList.add('history');
  document.title='Geological history · Sunwell Atlas';
  document.querySelector('.title').textContent='Geological history';
  el('study').textContent='Weather study';
  el('study').href='#weather';
  el('historyNotes').hidden=false;
  el('landRecord').hidden=false;
  el('life').hidden=false;
  el('mesh').hidden=false;
  el('withWeather').hidden=false;
  el('count').max=7;
  el('age').max=horizon;
  el('separation').max=3000;
  el('separation').min=300;
  el('separation').step=25;
  el('days').length=2;
  for (const id of ['count','age','separation','seed','ratio','days','detail']) el(id).value=historyDefaults[id];
  el('weather').checked=false;
  const stops=[[0,'Origin'],[160,'First islands'],[350,'350 kyr'],[500,'500 kyr'],[1000,'1 Myr'],[2000,'2 Myr']];
  document.querySelector('.stops').innerHTML=stops.map(([age,name])=>
    '<button data-age="'+age+'">'+name+'</button>').join('');
  document.querySelector('.sizes').innerHTML=[1,2,4,7].map(n=>
    '<button data-count="'+n+'">'+n+'</button>').join('');
}

export function historySummary(m) {
  const {history:h,s,sky,ground}=m;
  const active=sky.wells.filter(w=>w.power>0).length;
  el('stage').textContent=s.age===0?'The buried ocean':active===0?'The dark interval':active+' of '+s.count+' shining';
  const warning=s.miles/s.width>8?' Coarse cells can hide small islands.':'';
  el('story').textContent=(sky.pressure<=611.66?
    'CO₂ pressure alone cannot sustain open water.':
    'Gold centers mark active wells. Choose a well to inspect its islands.')+warning;
  el('stats').innerHTML=[
    ['Exposed land',fmt(h.land)+' mi²'],['Submerged again',fmt(h.former)+' mi²'],
    ['Highest bed',fmt(h.high)+' m'],['Sea level change',fmt(ground.level,1)+' m'],
    ['Rock erupted',fmt(h.added)+' km³'],['CO₂ pressure',fmt(sky.pressure/1000,2)+' kPa'],
  ].map(([label,value])=>'<span><b>'+value+'</b>'+label+'</span>').join('');
  const peak=h.record.reduce((a,b)=>b.area>a.area?b:a);
  el('landPeak').textContent=peak.area?'Peak '+fmt(peak.area)+' mi² at year '+fmt(peak.year*1000):'No emergence yet';
  el('recordEnd').textContent='Year '+fmt(s.age*1000);
  const chart=el('landChart'), ctx=chart.getContext('2d');
  ctx.clearRect(0,0,chart.width,chart.height);
  ctx.beginPath();
  for (const {year,area} of h.record) {
    const x=chart.width*year/Math.max(1,s.age);
    const y=chart.height-2-area*(chart.height-6)/Math.max(1,peak.area);
    ctx.lineTo(x,y);
  }
  ctx.lineWidth=3;ctx.strokeStyle='#81dacc';ctx.stroke();
  ctx.lineTo(chart.width,chart.height);ctx.lineTo(0,chart.height);
  ctx.fillStyle='#387c832e';ctx.fill();
}

export function historySample(m,k) {
  const {ground:g}=m;
  const meters=v=>fmt(v,1)+' m';
  return [
    ['Bed elevation',meters(g.z[k])],['Erupted rock',meters(g.crust[k])],
    ['Thermal uplift',meters(1850*g.heat[k])],['Uplift lost',meters(g.sinking[k])],
    ['Load deflection',meters(-g.sag[k])],['Material eroded',meters(g.removed[k])],
    ['Net sediment',meters(g.sediment[k])],
    ['Peak elevation',meters(g.highest[k])],['First emergence',g.first[k]?'Year '+fmt(g.first[k]*1000):'Never'],
    ['Last submersion',g.drowned[k]?'Year '+fmt(g.drowned[k]*1000):'—'],
    ['Above water',g.z[k]<0?'Submerged':g.duration[k]?fmt(g.duration[k]*1000)+' yr':'Just emerged'],
  ];
}
