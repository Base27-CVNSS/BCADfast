/** Canonical parcel validation shared between CAD and GIS editors.
 * Coordinates must be in a verified projected metre CRS, never bare WGS84.
 * This is a preflight, not a legal approval or GEOS topology replacement.
 */
export function ringArea(ring) {
  if (!Array.isArray(ring) || ring.length < 4) throw new Error('Vòng phải có ít nhất 3 đỉnh.');
  const first=ring[0],last=ring[ring.length-1];
  if (first[0]!==last[0] || first[1]!==last[1]) throw new Error('Ranh thửa chưa khép kín.');
  let doubleArea=0;
  for(let i=0;i<ring.length-1;i++){
    const [x,y]=ring[i], [u,v]=ring[i+1];
    if (![x,y,u,v].every(Number.isFinite)) throw new Error('Tọa độ không hợp lệ.');
    doubleArea+=x*v-u*y;
  }
  return doubleArea/2;
}
export function parcelArea(poly) {
  if (poly?.type!=='Polygon' || !poly.coordinates?.length) throw new Error('Yêu cầu Polygon.');
  const rings=poly.coordinates;
  const area=Math.abs(ringArea(rings[0]))-rings.slice(1).reduce((sum,r)=>sum+Math.abs(ringArea(r)),0);
  if(!(area>0)) throw new Error('Diện tích không hợp lệ.');
  return area;
}
export function auditParcels(fc,{areaTolerance=0.01}={}) {
  if(fc?.type!=='FeatureCollection') throw new Error('Yêu cầu FeatureCollection.');
  if(!fc.cadgis?.crs || fc.cadgis?.linear_unit!=='metre')
    throw new Error('Phải khai báo hệ tọa độ phẳng và đơn vị mét đã xác minh.');
  const seen=new Set();
  return (fc.features||[]).map(feature=>{
    const id=String(feature.properties?.parcel_id??'').trim();
    if(!id || seen.has(id)) throw new Error('Mã thửa thiếu hoặc trùng.');
    seen.add(id);
    const area=parcelArea(feature.geometry);
    const supplied=feature.properties?.area_m2;
    if(supplied!=null && (!Number.isFinite(Number(supplied)) ||
        Math.abs(Number(supplied)-area)>areaTolerance))
      throw new Error('Diện tích thuộc tính không khớp: '+id);
    return {parcel_id:id,vertices:feature.geometry.coordinates[0].length-1,
      area_m2:Math.round(area*10000)/10000,review:'required'};
  });
}
export function auditAreaBalance(before,after,tolerance=0.01){
  const b=before.reduce((s,n)=>s+n,0),a=after.reduce((s,n)=>s+n,0);
  if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>tolerance)
    throw new Error('Tách/hợp không bảo toàn diện tích.');
  return {before_m2:b,after_m2:a,delta_m2:a-b};
}
