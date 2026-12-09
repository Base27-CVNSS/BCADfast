import assert from 'node:assert/strict';
import {parcelArea,auditParcels,auditAreaBalance} from '../cadgis-contract.js';
const geom={type:'Polygon',coordinates:[[[0,0],[10,0],[10,10],[0,10],[0,0]]]};
const fc={type:'FeatureCollection',cadgis:{crs:'EPSG:3405',linear_unit:'metre'},features:[
 {type:'Feature',properties:{parcel_id:'01',area_m2:100},geometry:geom}]};
assert.equal(parcelArea(geom),100);
assert.equal(auditParcels(fc)[0].vertices,4);
assert.equal(auditAreaBalance([100],[25,75]).delta_m2,0);
assert.throws(()=>auditAreaBalance([100],[25,70]));
assert.throws(()=>auditParcels({...fc,cadgis:{}}));
assert.throws(()=>auditParcels({...fc,features:[...fc.features,...fc.features]}));
assert.throws(()=>parcelArea({type:'Polygon',coordinates:[[[0,0],[10,0],[10,10]]]}));
console.log('CAD/GIS contract checks passed');
