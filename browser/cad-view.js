// Orthographic projection for a read-only model view. Keep XY editing in the map.
export function renderModel(canvas, geometries, yaw, pitch) {
  const ctx=canvas.getContext('2d'), width=canvas.width, height=canvas.height;
  ctx.clearRect(0,0,width,height);
  let ox,oy,oz, loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;
  const paths=geometries.flatMap(g=>g.type==='Polygon'?g.coordinates:g.type==='Point'?[[g.coordinates]]:[g.coordinates]);
  function project([x,y,z=0]) {
    if(ox===undefined){ox=x;oy=y;oz=z}
    x-=ox;y-=oy;z-=oz;
    return [x*Math.cos(yaw)-y*Math.sin(yaw),(x*Math.sin(yaw)+y*Math.cos(yaw))*Math.cos(pitch)+z*Math.sin(pitch)]
  }
  const projected=paths.map(path=>path.map(p=>{const [x,y]=project(p);loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);return [x,y]}));
  const scale=Math.min((width-24)/Math.max(1,hiX-loX),(height-24)/Math.max(1,hiY-loY));
  ctx.strokeStyle='#205e55';ctx.fillStyle=ctx.strokeStyle;
  for(const path of projected){ctx.beginPath();path.forEach(([x,y],i)=>{x=(x-(loX+hiX)/2)*scale+width/2;y=height/2-(y-(loY+hiY)/2)*scale;if(path.length===1)ctx.fillRect(x-1,y-1,2,2);else if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.stroke()}
}

// Sample open, clamped B-splines with known order. Unsupported knot layouts stay in the inspector.
export function splinePaths(catalog) {
 const groups=new Map();
 for(const item of catalog){if(item.parent==null)continue;const key=JSON.stringify([item.model,item.parent]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)}
 const result=[];
 for(const curve of catalog){
  if(curve.kind!=='B-SPLINE'||curve.closed||!Number.isInteger(curve.order))continue;
  const children=groups.get(JSON.stringify([curve.model,curve.id]))||[];
  const poles=children.filter(c=>c.kind==='POLES').flatMap(c=>c.points||[]),n=poles.length,k=curve.order;
  if(k<2||k>16||n<k||n>10000||curve.poles!==n)continue;
  const interior=children.filter(c=>c.kind==='KNOTS').flatMap(c=>c.values);
  const weights=children.filter(c=>c.kind==='WEIGHTS').flatMap(c=>c.values);
  if(curve.rational&&(weights.length!==n||weights.some(w=>!(w>0))))continue;
  if(curve.knots!==interior.length||(interior.length && interior.length!==n-k))continue;
  const inner=interior.length?interior:Array.from({length:n-k},(_,j)=>(j+1)/(n-k+1));
  if(inner.some((t,i)=>!Number.isFinite(t)||t<0||t>1||(i&&t<inner[i-1])))continue;
  const knots=[...Array(k).fill(0),...inner,...Array(k).fill(1)];
  const steps=Math.min(4096,Math.max(40,n*8)),line=[];let span=k-1;
  for(let i=0;i<=steps;i++){const t=i/steps;while(span<n-1&&knots[span+1]<=t)span++;
   const d=Array.from({length:k},(_,j)=>{const index=span-k+1+j,p=poles[index],w=curve.rational?weights[index]:1;return [p[0]*w,p[1]*w,w]});
   for(let r=1;r<k;r++)for(let j=k-1;j>=r;j--){let a=span-k+1+j,den=knots[a+k-r]-knots[a],w=den?(t-knots[a])/den:0;d[j]=d[j].map((v,i)=>w*v+(1-w)*d[j-1][i])}
   const [x,y,w]=d[k-1];line.push([x/w,y/w])
  }
  result.push({type:'LineString',coordinates:line})
 }
 return result;
}
