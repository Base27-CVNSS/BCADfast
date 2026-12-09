import GeoJSONReader from 'jsts/org/locationtech/jts/io/GeoJSONReader.js';
import GeoJSONWriter from 'jsts/org/locationtech/jts/io/GeoJSONWriter.js';
import OverlayOp from 'jsts/org/locationtech/jts/operation/overlay/OverlayOp.js';
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js';
import Polygonizer from 'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js';
import IsValidOp from 'jsts/org/locationtech/jts/operation/valid/IsValidOp.js';
const reader=new GeoJSONReader(),writer=new GeoJSONWriter();
export function geometry(g){return reader.read(g)}
export function valid(g){let v=new IsValidOp(geometry(g));if(!v.isValid())throw Error(String(v.getValidationError()));}
export function area(g){return geometry(g).getArea()}
export function merge(a,b){valid(a);valid(b);const x=geometry(a),y=geometry(b);
 if(OverlayOp.intersection(x,y).getArea()>0)throw Error('Hai thửa chồng lấn.');
 const g=writer.write(OverlayOp.union(x,y));if(g.type!=='Polygon')throw Error('Hai thửa cần có cạnh chung.');valid(g);return g}
function faces(linework){let poly=new Polygonizer();poly.add(UnaryUnionOp.union(linework));return poly.getPolygons().toArray()}
export function topology(lines){const g=geometry({type:'MultiLineString',coordinates:lines.map(l=>l.coordinates)});return faces(g).map(x=>writer.write(x))}
export function split(poly,line){valid(poly);const p=geometry(poly),cut=geometry(line);
 const combined=OverlayOp.union(p.getBoundary(),cut);
 const parts=faces(combined).filter(x=>OverlayOp.intersection(x,p).getArea()>=x.getArea()*(1-1e-9));
 if(parts.length<2 || Math.abs(parts.reduce((a,b)=>a+b.getArea(),0)-p.getArea())>Math.max(1e-10,p.getArea()*1e-9))throw Error('Đường cắt phải đi xuyên qua ranh thửa và bảo toàn diện tích.');
 return parts.map(x=>writer.write(x))}
export function areaCut(g,target){
 valid(g);let p=geometry(g),total=p.getArea();if(!(target>0 && target<total))throw Error('Diện tích phải nằm giữa 0 và diện tích thửa.');
 let box=p.getEnvelopeInternal(),left=box.getMinX(),right=box.getMaxX(),bottom=box.getMinY(),top=box.getMaxY();
 let pad=Math.max(1,right-left,top-bottom),lo=left,hi=right,west;
 for(let i=0;i<58;i++){
  const x=(lo+hi)/2,ring=[[left-pad,bottom-pad],[x,bottom-pad],[x,top+pad],[left-pad,top+pad],[left-pad,bottom-pad]];
  west=OverlayOp.intersection(p,geometry({type:'Polygon',coordinates:[ring]}));
  if(west.getArea()<target)lo=x;else hi=x;
 }
 const east=OverlayOp.difference(p,west),parts=[west,east].map(v=>writer.write(v));
 if(parts.some(x=>x.type!=='Polygon')||Math.abs(west.getArea()-target)>Math.max(total*1e-9,1e-10))throw Error('Đường cắt sinh vùng rời hoặc vượt dung sai. Hãy vẽ đường cắt khác.');
 return parts;
}
