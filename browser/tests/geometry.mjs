import assert from 'node:assert/strict';
import {area,areaCut,merge,split,topology} from '../geometry.js';
const parcel={type:'Polygon',coordinates:[[[0,0],[40,0],[40,30],[0,30],[0,0]]]};
const line=c=>({type:'LineString',coordinates:c});
const parts=split(parcel,line([[20,-5],[20,35]]));assert.deepEqual(parts.map(area),[600,600]);assert.equal(area(merge(...parts)),1200);
assert.ok(Math.abs(area(areaCut(parcel,220)[0])-220)<1e-7);assert.throws(()=>areaCut(parcel,1300));assert.throws(()=>merge(parcel,parcel));
assert.equal(area(topology([line([[0,0],[1,0],[1,1],[0,0]])])[0]),0.5);
