import fs from 'node:fs';
import assert from 'node:assert/strict';
import init from '../extension/cad.js';
const wasm=await init({module_or_path:fs.readFileSync('extension/cad_bg.wasm')});
function convert(bytes,mode){
 const p=wasm.allocate(bytes.length);new Uint8Array(wasm.memory.buffer,p,bytes.length).set(bytes);
 const error=wasm.convert(mode);const out=Buffer.from(new Uint8Array(wasm.memory.buffer,wasm.output_ptr(),wasm.output_len()));
 if(error)throw Error(out.toString());return out;
}
const input=fs.readFileSync(process.argv[2]),doc=JSON.parse(convert(input,0));
const f=doc.features.find(f=>f.properties.encoding==='utf-16le'&&f.properties.text.includes('Người sử dụng đất'));
assert.ok(f);
const a=f.properties;
function edit(text){
 const request=Buffer.from(JSON.stringify({model:a.modelId,id:a.elementId,text}));
 const size=Buffer.alloc(4);size.writeUInt32LE(request.length);return convert(Buffer.concat([size,request,input]),2)
}
const text=a.text.replace('Người','NGƯỜI'),out=edit(text);assert.notDeepEqual(input,out);
const next=JSON.parse(convert(out,0));a.text=text;assert.deepEqual(next,doc);
assert.throws(()=>edit(text+'!'));
if(process.argv[3])fs.writeFileSync(process.argv[3],out);
const line=doc.features.find(f=>f.properties.parent==null&&f.geometry.type==='LineString'&&f.geometry.coordinates.length===2&&JSON.stringify(f.geometry.coordinates[0])!==JSON.stringify(f.geometry.coordinates[1]));
assert.ok(line);
const g=structuredClone(line.geometry);g.coordinates.reverse();
function editGeometry(geometry){
 const req=Buffer.from(JSON.stringify({model:line.properties.modelId,id:line.properties.elementId,geometry})),head=Buffer.alloc(4);head.writeUInt32LE(req.length);
 return convert(Buffer.concat([head,req,input]),2)
}
const changed=JSON.parse(convert(editGeometry(g),0)).features.find(f=>f.properties.elementId===line.properties.elementId);
assert.deepEqual(changed.geometry,g);g.coordinates[0][0]+=100000;assert.throws(()=>editGeometry(g));
