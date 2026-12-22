// Build a closed D8 network once per topography. The priority flood
// starts on land bordering ocean. Every other cell gets an earlier parent
// on its least-high escape path, including flats and crater floors.
const diagonal=Math.SQRT2;
export function drainage(z,width) {
  const n=z.length, down=new Int32Array(n).fill(-1);
  const rim=new Float64Array(n), seen=new Uint8Array(n), heap=new Int32Array(n);
  const land=[], basins=[], basin=new Int32Array(n).fill(-1);
  const slope=new Float64Array(n), distance=new Float64Array(n);
  let size=0;
  function push(k,h,parent) {
    seen[k]=1;
    rim[k]=h;
    down[k]=parent;
    let i=size++;
    while (i>0) {
      const p=(i-1)>>1;
      if (rim[heap[p]]<=h) break;
      heap[i]=heap[p];
      i=p;
    }
    heap[i]=k;
  }
  function pop() {
    const k=heap[0], last=heap[--size];
    let i=0;
    for (;;) {
      let child=2*i+1;
      if (child>=size) break;
      if (child+1<size && rim[heap[child+1]]<rim[heap[child]]) child++;
      // last already holds a cell index. Only child needs a heap lookup.
      if (rim[last]<=rim[heap[child]]) break;
      heap[i]=heap[child];
      i=child;
    }
    heap[i]=last;
    return k;
  }
  function neighbors(k,visit) {
    const x=k%width;
    for (let y=k-width;y<=k+width;y+=width) {
      if (y<0 || y>=n) continue;
      const length=y===k?1:diagonal;
      if (x) visit(y-1,length);
      if (y!==k) visit(y,1);
      if (x<width-1) visit(y+1,length);
    }
  }
  for (let k=0;k<n;k++) {
    if (z[k]<0) continue;
    let sea=-1, length=Infinity;
    neighbors(k,(j,d)=>{ if (z[j]<0 && d<length) { sea=j; length=d; } });
    if (sea>=0) push(k,z[k],sea);
  }
  while (size) {
    const k=pop();
    land.push(k);
    neighbors(k,j=>{
      if (z[j]>=0 && !seen[j]) push(j,Math.max(z[j],rim[k]),k);
    });
  }
  for (let k=0;k<n;k++)
    if (z[k]>=0 && !seen[k]) throw Error('Drainage requires an ocean outlet');

  for (const k of land) {
    // Connected depressions retain exactly their capacity below the sill.
    // Their first popped cell already has a path out across the rim.
    if (rim[k]>z[k]) {
      if (basin[k]!==-1) continue;
      const id=basins.length, cells=[k];
      basin[k]=id;
      for (let t=0;t<cells.length;t++) neighbors(cells[t],j=>{
        if (z[j]>=0 && basin[j]===-1 && rim[j]===rim[k] && z[j]<rim[j]) {
          cells.push(j);
          basin[j]=id;
        }
      });
      cells.sort((a,b)=>z[a]-z[b]);
      let capacity=0;
      for (const j of cells) {
        capacity+=1000*(rim[j]-z[j]);
        down[j]=down[k];
      }
      basins.push({cells,capacity,outlet:down[k],sill:rim[k]});
      continue;
    }
    // Prefer the steepest positive descent. On flats retain the flood
    // parent so routing cannot create cycles.
    neighbors(k,(j,len)=>{
      const fall=(rim[k]-rim[j])/len;
      if (fall>slope[k]) { slope[k]=fall; down[k]=j; }
    });
    const d=Math.abs(down[k]-k);
    distance[k]=d===width||d===1 ? 1 : diagonal;
  }
  return {land:Int32Array.from(land),down,slope,distance,basins,basin};
}

// Basin volume is a sum of equal-area mm columns. The wetted footprint
// expands with supply. Never fill a lake up to the rim for free.
export function fillLake(info,volume,z,depth) {
  const {cells,capacity}=info;
  let available=Math.min(volume,capacity);
  let wet=1, floor=z[cells[0]];
  for (;wet<cells.length;wet++) {
    const next=z[cells[wet]], cost=(next-floor)*1000*wet;
    if (cost>available) break;
    available-=cost;
    floor=next;
  }
  const extra=available/wet;
  for (const i of cells) depth[i]=Math.max(0,(floor-z[i])*1000+extra);
  return Math.max(0,volume-capacity);
}
