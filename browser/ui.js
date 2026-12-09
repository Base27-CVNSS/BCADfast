import {openForm19} from './form19.js';
import {renderModel,splinePaths} from './cad-view.js';
import {area,valid,merge,split,areaCut,topology,geometry} from './geometry.js';
import JSZip from 'jszip';
import proj4 from 'proj4';
import shp from '@mapbox/shp-write';
import init from './extension/cad.js';
const $=id=>document.getElementById(id), map=$('map'),ctx=map.getContext('2d');
let features=[],selected=[],draft=[],history=[],view={x:0,y:0,s:1},wasm,drag,moving,dirty=false;
let originalV8=null,catalog=[],reference=[],splines=[],fonts=new Map();
const enc=new TextEncoder(),dec=new TextDecoder();
const status=text=>{$('status').textContent=text};
const feature=(type,coordinates,properties={})=>({type:'Feature',geometry:{type,coordinates},properties});
const fc=()=>({catalog,type:'FeatureCollection',features,sourceCRS:$('crs').value});
const label=(f,i)=>String(f.properties.soThua??f.properties.name??f.properties.text??('Đối tượng '+(i+1)));
const paths=g=>g.type==='Polygon'?g.coordinates:g.type==='Point'?[[g.coordinates]]:[g.coordinates];
const w=()=>map.clientWidth,h=()=>map.clientHeight;
const screen=p=>[(p[0]-view.x)*view.s+w()/2,(view.y-p[1])*view.s+h()/2];
const world=p=>[(p[0]-w()/2)/view.s+view.x,(h()/2-p[1])/view.s+view.y];
const eventPoint=e=>{const r=map.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
function bounds(fs){let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const f of fs)for(const line of paths(f.geometry))for(const [x,y] of line){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return [a,b,c,d]}
function fit(){const [a,b,c,d]=bounds(features);if(isFinite(a))view={x:(a+c)/2,y:(b+d)/2,s:Math.min(w()/Math.max(1,c-a),h()/Math.max(1,d-b))*.85};draw()}
function draw(){
 const dpr=devicePixelRatio||1;map.width=Math.max(1,w()*dpr);map.height=Math.max(1,h()*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 function stroke(g,active){ctx.beginPath();for(const line of paths(g)){line.forEach((p,i)=>{const [x,y]=screen(p);if(g.type==='Point'){ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,7)}else if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});if(g.type==='Polygon')ctx.closePath()}
 ctx.strokeStyle=active?'#ad4b23':'#286650';ctx.lineWidth=active?2.6:1.2;ctx.fillStyle=active?'#efaa5860':'#76ab782d';if(g.type!=='LineString')ctx.fill('evenodd');ctx.stroke()}
 splines.forEach(g=>stroke(g,false));ctx.save();ctx.globalAlpha=.45;ctx.setLineDash([5,3]);reference.forEach(f=>stroke(f.geometry,false));ctx.restore();
 features.forEach((f,i)=>{stroke(f.geometry,selected.includes(i));if(f.properties.text && f.geometry.type==='Point'){ctx.fillStyle='#234c40';ctx.save();ctx.translate(...screen(f.geometry.coordinates));ctx.rotate(-(Number(f.properties.rotationDegrees)||0)*Math.PI/180);ctx.font='12px '+(fonts.get(String(f.properties.fontId))||'sans-serif');ctx.fillText(f.properties.text,0,0);ctx.restore()}});
 if(draft.length){stroke({type:'LineString',coordinates:draft},true);for(const p of draft){ctx.fillStyle='#b04b22';const [x,y]=screen(p);ctx.fillRect(x-3,y-3,6,6)}}
}
function refresh(){
 const q=$('search').value.toLowerCase();$('items').replaceChildren();
 features.forEach((f,i)=>{if(!JSON.stringify(f.properties).toLowerCase().includes(q)&&!label(f,i).toLowerCase().includes(q))return;const o=new Option(label(f,i),i);o.selected=selected.includes(i);$('items').add(o)});
 const f=features[selected[0]];$('attrs').value=selected.length===1?JSON.stringify(f.properties,null,2):'';
 $('stats').textContent=selected.length===1 && f.geometry.type==='Polygon'?'Diện tích: '+area(f.geometry).toLocaleString('vi-VN',{maximumFractionDigits:4})+' đơn vị bản vẽ²':selected.length+' đối tượng đã chọn';
 draw()
}
function commit(next,sel=[]){history.push({features,selected});if(history.length>20)history.shift();features=next;selected=sel;draft=[];moving=null;dirty=true;refresh()}
function act(id,fn){$(id).onclick=async()=>{try{await fn()}catch(e){status(e.message||String(e))}}}
function requireOne(){if(selected.length!==1||features[selected[0]].geometry.type!=='Polygon')throw Error('Chọn đúng một thửa dạng vùng.');return features[selected[0]]}
function requirePlanar(f){if(paths(f.geometry).some(line=>line.some(p=>p.length>2)))throw Error('Tách/hợp chỉ áp dụng cho thửa XY. Hình học có Z được giữ trong dự án.');return f}
function nearest(x,y,ids=features.map((_,i)=>i)){let best=null,dist=10;for(const i of ids)paths(features[i].geometry).forEach((line,j)=>line.forEach((p,k)=>{let s=screen(p),d=Math.hypot(x-s[0],y-s[1]);if(d<dist){dist=d;best={i,j,k,p}}}));return best}
function pick(pt){for(let i=features.length-1;i>=0;i--){const a=features[i].geometry;if(a.type==='Polygon'){ctx.beginPath();for(const path of paths(a)){path.forEach((c,j)=>j?ctx.lineTo(...screen(c)):ctx.moveTo(...screen(c)));ctx.closePath()}if(ctx.isPointInPath(pt[0]*devicePixelRatio,pt[1]*devicePixelRatio,'evenodd'))return i}
 for(const l of paths(a)){for(let j=0;j<l.length;j++){let u=screen(l[j]),v=screen(l[Math.max(0,j-1)]),dx=v[0]-u[0],dy=v[1]-u[1];let t=Math.max(0,Math.min(1,((pt[0]-u[0])*dx+(pt[1]-u[1])*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(pt[0]-u[0]-t*dx,pt[1]-u[1]-t*dy)<6)return i}}}return -1}
function click(pt,ctrl){
 const mode=$('tool').value;
 if(mode==='select'){const i=pick(pt);selected=i<0?[]:ctrl?(selected.includes(i)?selected.filter(x=>x!==i):[...selected,i]):[i];refresh();return}
 let n=$('snap').checked?nearest(...pt):null,p=n?n.p:world(pt);
 if(mode==='move'){
 if(!moving){moving=nearest(...pt,selected);if(!moving)throw Error('Chọn đối tượng rồi bấm gần đỉnh cần dời.');status('Bấm vị trí mới của đỉnh.');return}
 const {i,j,k}=moving,f=structuredClone(features[i]),g=f.geometry,l=paths(g)[j];if(g.type==='Point')g.coordinates=g.coordinates.length===3?[...p.slice(0,2),g.coordinates[2]]:p;else{if(l[k].length===3)p=[...p.slice(0,2),l[k][2]];l[k]=p;if(g.type==='Polygon'&&(k===0||k===l.length-1))l[0]=l[l.length-1]=p}
 if(g.type==='Polygon')valid(g);const out=features.slice();out[i]=f;commit(out,[i]);status('Đã dời đỉnh.');return}
 if(mode==='split')requirePlanar(requireOne());draft.push(p);draw();status(draft.length+' đỉnh · bấm Hoàn tất nét vẽ khi xong.')
}
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);drag={pt:eventPoint(e),x:view.x,y:view.y,moved:false}};
map.onpointermove=e=>{if(!drag||$('tool').value!=='select')return;let p=eventPoint(e),dx=p[0]-drag.pt[0],dy=p[1]-drag.pt[1];if(Math.hypot(dx,dy)>3)drag.moved=true;if(drag.moved){view.x=drag.x-dx/view.s;view.y=drag.y+dy/view.s;draw()}};
map.onpointerup=e=>{if(drag&&!drag.moved)try{click(eventPoint(e),e.ctrlKey||e.metaKey)}catch(err){status(err.message)}drag=null};
map.onpointercancel=()=>drag=null;
map.onwheel=e=>{e.preventDefault();let pt=eventPoint(e),p=world(pt);view.s=Math.max(1e-9,Math.min(1e9,view.s*Math.exp(-e.deltaY*.0015)));let q=world(pt);view.x+=p[0]-q[0];view.y+=p[1]-q[1];draw()};
new ResizeObserver(draw).observe(map);
$('search').oninput=refresh;$('items').onchange=()=>{selected=Array.from($('items').selectedOptions,o=>+o.value);draft=[];moving=null;refresh()};
$('tool').onchange=()=>{draft=[];moving=null;draw();status($('tool').selectedOptions[0].text)};
act('fit',fit);act('undo',()=>{const last=history.pop();if(last){features=last.features;selected=last.selected;draft=[];moving=null;dirty=true;refresh()}});
act('finish',()=>{const mode=$('tool').value;
 if(mode==='split'){const f=requireOne();if(draft.length<2)throw Error('Vẽ đường cắt với ít nhất hai điểm.');const parts=split(f.geometry,{type:'LineString',coordinates:draft});const rest=features.filter((_,i)=>!selected.includes(i));commit(rest.concat(parts.map((g,i)=>({...f,geometry:g,properties:{...f.properties,soThua:label(f,selected[0])+'-'+(i+1)}}))));status('Đã tách thành '+parts.length+' thửa.');return}
 if(!['Polygon','LineString'].includes(mode)||draft.length<(mode==='Polygon'?3:2))throw Error('Chọn công cụ vẽ và đặt đủ đỉnh.');
 let f=feature(mode,mode==='Polygon'?[[...draft,draft[0]]]:draft);if(mode==='Polygon')valid(f.geometry);commit([...features,f],[features.length])});
act('byArea',()=>{const f=requirePlanar(requireOne()),raw=prompt('Diện tích phần phía tây theo đơn vị bản vẽ² (đường cắt hướng bắc–nam):');if(raw===null)return;
 const pieces=areaCut(f.geometry,Number(raw.replace(',','.')));const rest=features.filter((_,i)=>i!==selected[0]);commit(rest.concat(pieces.map((g,j)=>({...f,geometry:g,properties:{...f.properties,soThua:label(f,selected[0])+'-'+(j+1)}}))));status('Đã tách theo diện tích. Kiểm tra hai thửa trước khi lưu.')});
act('merge',()=>{if(selected.length<2)throw Error('Chọn ít nhất hai thửa liền nhau.');let fs=selected.map(i=>requirePlanar(features[i]));if(fs.some(f=>f.geometry.type!=='Polygon'))throw Error('Chỉ hợp các vùng.');let g=fs.map(f=>f.geometry).reduce(merge);let rest=features.filter((_,i)=>!selected.includes(i));commit([...rest,{...fs[0],geometry:g}],[rest.length]);status('Đã hợp thửa. Kiểm tra thuộc tính kế thừa từ thửa đầu tiên.')});
act('topo',()=>{const lines=selected.map(i=>features[i].geometry);if(!lines.length||lines.some(g=>g.type!=='LineString'))throw Error('Chọn các đường ranh tạo thành vòng kín.');const polys=topology(lines);if(!polys.length)throw Error('Không tìm thấy vùng kín.');commit([...features,...polys.map(g=>feature(g.type,g.coordinates))]);status('Đã tạo '+polys.length+' vùng kín.')});
act('apply',()=>{if(selected.length!==1)throw Error('Chọn một đối tượng.');const props=JSON.parse($('attrs').value);if(!props||typeof props!=='object'||Array.isArray(props))throw Error('Thuộc tính phải là một đối tượng JSON.');commit(features.map((f,i)=>i===selected[0]?{...f,properties:props}:f),selected)});
act('remove',()=>{if(selected.length&&confirm('Xóa '+selected.length+' đối tượng?'))commit(features.filter((_,i)=>!selected.includes(i)))});
function convert(bytes,mode){if(!wasm)throw Error('Lõi Rust chưa sẵn sàng.');if(bytes.length>64*1024*1024)throw Error('Giới hạn nhập 64 MiB.');const ptr=wasm.allocate(bytes.length);new Uint8Array(wasm.memory.buffer,ptr,bytes.length).set(bytes);const err=wasm.convert(mode),out=new Uint8Array(wasm.memory.buffer,wasm.output_ptr(),wasm.output_len()).slice();if(err)throw Error(dec.decode(out));return out}
function load(doc,source=null){
 if(doc.type!=='FeatureCollection'||!Array.isArray(doc.features))throw Error('Cần một FeatureCollection.');
 for(const f of doc.features){if(!f.geometry||!['Point','LineString','Polygon'].includes(f.geometry.type))throw Error('Chỉ nhận Point, LineString và Polygon.');for(const line of paths(f.geometry)){if(!Array.isArray(line)||!line.length || line.some(p=>!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('Tọa độ không hợp lệ.');if(f.geometry.type==='Polygon'&&(line.length<4||line[0][0]!==line.at(-1)[0]||line[0][1]!==line.at(-1)[1]))throw Error('Vòng thửa chưa khép kín.')}if(!f.properties)f.properties={}}
 originalV8=source;catalog=Array.isArray(doc.catalog)?doc.catalog:[];splines=splinePaths(catalog);reference=[];$('refName').textContent='';for(const family of fonts.values()) for(const face of document.fonts) if(face.family===family)document.fonts.delete(face);fonts.clear();
 features=doc.features;selected=[];history=[];draft=[];moving=null;dirty=false;$('crs').value=doc.sourceCRS||'';$('search').value='';refresh();fit();
 status((doc.format||'Bản đồ')+' · '+features.length+' đối tượng'+(doc.skipped?' · '+doc.skipped+' phần tử không chuyển vào lớp biên tập.':''))
}
act('open',()=>$('file').click());
$('file').onchange=async()=>{const file=$('file').files[0];$('file').value='';if(!file)return;try{
 if(file.size>64*1024*1024)throw Error('Tệp vượt giới hạn 64 MiB.');
 if(/\.csv$/i.test(file.name)){const lines=(await file.text()).replace(/^\uFEFF/,'').trim().split(/\r?\n/),sep=lines[0].includes(';')?';':',',cols=lines.shift().toLowerCase().split(sep).map(x=>x.trim()),ix=cols.indexOf('x'),iy=cols.indexOf('y'),name=cols.indexOf('name');if(ix<0||iy<0)throw Error('RTK CSV cần tiêu đề name,x,y; x là hoành độ bản đồ.');
 const pts=lines.filter(Boolean).map((line,i)=>{const vals=line.split(sep),xy=[vals[ix],vals[iy]].map(v=>v?.trim()?Number(v):NaN);if(!xy.every(Number.isFinite))throw Error('Sai tọa độ tại dòng '+(i+2));return feature('Point',xy,{name:name<0?String(i+1):vals[name]})});commit([...features,...pts]);fit();status('Đã thêm '+pts.length+' điểm.');return}
 if(dirty&&!confirm('Mở bản đồ khác và bỏ thay đổi chưa lưu?'))return;
 const raw=/\.dgn$/i.test(file.name)?new Uint8Array(await file.arrayBuffer()):null;let doc=raw?JSON.parse(dec.decode(convert(raw,0))):JSON.parse(await file.text());
 if(doc.format==='V8_CFB'){let models=[...new Set(doc.features.map(f=>f.properties.model))];if(models.length>1){let id=prompt('Chọn số mô hình:\n'+models.map((m,i)=>i+1+'. '+m).join('\n'),'1');if(id===null)return;let model=models[Number(id)-1];if(model===undefined)throw Error('Số mô hình không hợp lệ.');doc.features=doc.features.filter(f=>f.properties.model===model);doc.catalog=doc.catalog.filter(c=>c.model===model)}}
 load(doc,doc.format==='V8_CFB'?raw:null)
 }catch(e){status('Lỗi mở bản đồ: '+e.message)}};
function download(name,data){const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
act('save',()=>{download('so-thua.geojson',JSON.stringify(fc()));dirty=false});
act('example',()=>{if(!dirty||confirm('Thay bản đồ đang chỉnh sửa?'))load({type:'FeatureCollection',features:[0,1].map(i=>feature('Polygon',[[[i*20,0],[i*20+20,0],[i*20+20,30],[i*20,30],[i*20,0]]],{soThua:String(101+i)}))})});
act('dgn',()=>{if(!features.length)throw Error('Bản đồ trống.');if(!confirm('Xuất hình học XY sang DGN V7 mới? Thuộc tính hồ sơ và chữ không đi kèm; điểm xuất thành đoạn dài 0.'))return;download('hinh-hoc-v7.dgn',convert(enc.encode(JSON.stringify(fc())),1))});
act('csv',()=>{const f=requireOne();download('toa-do.csv','\uFEFFVong,Dinh,X,Y\r\n'+f.geometry.coordinates.flatMap((r,i)=>r.slice(0,-1).map((p,j)=>[i+1,j+1,...p.slice(0,2)].join(','))).join('\r\n'))});
const xml=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
function wgs(){let source=$('crs').value.trim();if(!source)throw Error('Nhập hệ tọa độ nguồn trước khi xuất GIS.');const project=p=>{const q=proj4(source,'EPSG:4326',p.slice(0,2));if(!q.every(Number.isFinite)||Math.abs(q[0])>180||Math.abs(q[1])>90)throw Error('Tọa độ ngoài WGS84. Kiểm tra hệ nguồn.');return q};
 return {type:'FeatureCollection',features:features.map(f=>{const g=f.geometry,coords=g.type==='Point'?project(g.coordinates):g.type==='Polygon'?g.coordinates.map(r=>r.map(project)):g.coordinates.map(project);return {...f,geometry:{type:g.type,coordinates:coords}}})}}
act('kmz',async()=>{if(!features.length)throw Error('Bản đồ trống.');const doc=wgs(),zip=new JSZip(),coords=l=>'<coordinates>'+l.map(p=>p.join(',')).join(' ')+'</coordinates>';
 const marks=doc.features.map((f,i)=>{let g=f.geometry,c=g.coordinates,content=g.type==='Polygon'?c.map((r,j)=>{const tag=j?'innerBoundaryIs':'outerBoundaryIs';return '<'+tag+'><LinearRing>'+coords(r)+'</LinearRing></'+tag+'>'}).join(''):coords(g.type==='Point'?[c]:c);return '<Placemark><name>'+xml(label(f,i))+'</name><'+g.type+'>'+content+'</'+g.type+'></Placemark>'});zip.file('doc.kml','<kml xmlns="http://www.opengis.net/kml/2.2"><Document>'+marks.join('')+'</Document></kml>');download('ban-do.kmz',await zip.generateAsync({type:'blob'}))});
act('shp',async()=>{if(!features.length)throw Error('Bản đồ trống.');const doc=wgs(),zip=new JSZip();
 // Package each line separately because shp-write combines a line collection into one multipart record.
 for(const [i,f] of doc.features.entries()){const id=String(i+1),part={type:'FeatureCollection',features:[{...f,properties:{FID:i+1}}]},shapes=await JSZip.loadAsync(await shp.zip(part,{outputType:'uint8array'}));
 for(const [name,entry] of Object.entries(shapes.files))if(!entry.dir)zip.file(id+'/'+name,await entry.async('uint8array'))}
 zip.file('thuoc-tinh.json',JSON.stringify(doc.features.map((f,i)=>({FID:i+1,attributes:f.properties})),null,2));download('shapefiles-wgs84.zip',await zip.generateAsync({type:'blob'}))});
act('print',()=>{const f=requireOne(),g=f.geometry,[a,b,c,d]=bounds([f]),mx=Math.max(c-a,1),my=Math.max(d-b,1);const path=g.coordinates.map(r=>'M'+r.map(p=>(p[0]-a)+','+(d-p[1])).join(' L')+' Z').join(' ');
 const rows=g.coordinates.flatMap((r,i)=>r.slice(0,-1).map((p,j)=>'<tr><td>'+(i+1)+'</td><td>'+(j+1)+'</td><td>'+p[0]+'</td><td>'+p[1]+'</td></tr>')).join('');
 $('sheet').innerHTML='<h1>Trích lục thửa '+xml(label(f,selected[0]))+'</h1><p>Bản làm việc · Diện tích '+area(g).toLocaleString('vi-VN')+' đơn vị bản vẽ²</p><svg viewBox="'+[-mx*.05,-my*.05,mx*1.1,my*1.1].join(' ')+'"><path d="'+path+'" fill="#e3ece6" fill-rule="evenodd" stroke="#244638" vector-effect="non-scaling-stroke"/></svg><dl>'+Object.entries(f.properties).map(([k,v])=>'<dt>'+xml(k)+'</dt><dd>'+xml(v)+'</dd>').join('')+'</dl><table><thead><tr><th>Vòng</th><th>Đỉnh</th><th>X</th><th>Y</th></tr></thead><tbody>'+rows+'</tbody></table>';window.print()});
$('crs').oninput=()=>dirty=true;window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
init({module_or_path:'cad_bg.wasm'}).then(module=>{wasm=module;status('Mở DGN V7/V8, dự án GeoJSON hoặc thêm điểm RTK từ CSV.')}).catch(e=>status('Lỗi nạp Rust: '+e.message));

act('inspect',()=>{
 $('viewerTitle').textContent='Cấu trúc CAD';
 $('projection').hidden=true;$('metadata').hidden=false;
 $('metadata').textContent=catalog.length?JSON.stringify(catalog,null,2):'Không có cell hoặc bản ghi B-spline đã nhận diện trong model.';
 $('viewer').showModal()
});
function project(){renderModel($('xyz'),features.map(f=>f.geometry),Number($('yaw').value)*Math.PI/180,Number($('pitch').value)*Math.PI/180)}
act('modelView',()=>{if(!features.length)throw Error('Hãy mở bản đồ trước.');$('viewerTitle').textContent='Hình chiếu XYZ';$('projection').hidden=false;$('metadata').hidden=true;$('viewer').showModal();project()});
$('yaw').oninput=project;$('pitch').oninput=project;
act('v8text',()=>{
 const f=features[selected[0]];
 if(!originalV8||selected.length!==1||!['utf-8','utf-16le'].includes(f?.properties.encoding))throw Error('Mở DGN V8 và chọn một nhãn chữ UTF-8 hoặc UTF-16LE.');
 const a=f.properties,text=prompt('Ghi một nhãn vào bản sao DGN gốc. Các sửa đổi khác trên bản đồ không đi kèm. Nhập nhãn có cùng độ dài sau mã hóa:',a.text);
 if(text===null)return;
 exportV8({model:a.modelId,id:a.elementId,text},'ban-sao-nhan-v8.dgn')
});
function exportV8(change,name){
 const request=enc.encode(JSON.stringify(change)),data=new Uint8Array(4+request.length+originalV8.length);
 new DataView(data.buffer).setUint32(0,request.length,true);data.set(request,4);data.set(originalV8,4+request.length);
 download(name,convert(data,2));status('Đã ghi phần tử và kiểm tra lại bản sao DGN V8.')
}
act('v8geom',()=>{
 const f=features[selected[0]];
 if(!originalV8||selected.length!==1||!f.properties.elementId)throw Error('Chọn một line, linestring hoặc shape gốc của DGN V8.');
 if(f.geometry.type==='Polygon')valid(f.geometry);
 if(!confirm('Ghi riêng hình học đã chọn trên bản sao tệp V8 gốc? Số đỉnh, số chiều và hộp bao phải giữ nguyên.'))return;
 exportV8({model:f.properties.modelId,id:f.properties.elementId,geometry:f.geometry},'ban-sao-hinh-hoc-v8.dgn');
});
act('attach',()=>$('refFile').click());act('detach',()=>{reference=[];$('refName').textContent='';draw()});
$('refFile').onchange=async()=>{const file=$('refFile').files[0];$('refFile').value='';if(!file)return;try{
 if(file.size>64*1024*1024)throw Error('Giới hạn 64 MiB');
 const doc=/\.dgn$/i.test(file.name)?JSON.parse(dec.decode(convert(new Uint8Array(await file.arrayBuffer()),0))):JSON.parse(await file.text());
 if(!Array.isArray(doc.features)||doc.features.some(f=>!['Point','LineString','Polygon'].includes(f.geometry?.type)||paths(f.geometry).some(l=>!Array.isArray(l)||l.some(p=>!Array.isArray(p)||!p.slice(0,2).every(Number.isFinite)))))throw Error('Lớp tham chiếu không hợp lệ.');
 let fs=doc.features;const models=[...new Set(fs.map(f=>f.properties?.model).filter(Boolean))];if(models.length>1){const n=prompt('Chọn model tham chiếu:\n'+models.map((m,i)=>(i+1)+'. '+m).join('\n'),'1');if(n===null)return;const model=models[Number(n)-1];if(!model)throw Error('Sai model');fs=fs.filter(f=>f.properties.model===model)}
 if(!confirm('Chồng lớp bằng tọa độ gốc. Hai bản đồ có cùng hệ tọa độ, đơn vị và điểm gốc?'))return;
 reference=fs;$('refName').textContent=file.name+' · '+fs.length+' đối tượng';draw()
 }catch(e){status(e.message)}};
let targetFont;
act('font',()=>{const a=features[selected[0]]?.properties;if(selected.length!==1||a?.fontId==null)throw Error('Chọn một bản ghi chữ DGN có font ID.');targetFont=String(a.fontId);$('fontFile').click()});
$('fontFile').onchange=async()=>{const f=$('fontFile').files[0];$('fontFile').value='';if(!f)return;try{if(f.size>16*1024*1024)throw Error('Font vượt 16 MiB.');const name='cad'+crypto.randomUUID().replaceAll('-','');const face=new FontFace(name,await f.arrayBuffer());await face.load();document.fonts.add(face);fonts.set(targetFont,name);draw();status('Đã gán '+f.name+' cho font ID '+targetFont+' trong phiên.')}catch(e){status(e.message)}};

act('form19',()=>openForm19(requireOne(),$('official'),$('sheet')));
act('cancelForm',()=>$('official').close());
