mod v8_text;
use ezdgn_core::*;
use serde_json::{json, Value};
use std::cell::RefCell;

fn p7(p: Point2<f64>) -> [f64; 2] { [p.x,p.y] }
fn p8(p: &V8Point) -> [f64; 2] { [p.master.x,p.master.y] }

fn feature(kind: &str, mut points: Vec<[f64;2]>, attrs: Value) -> Value {
    if kind == "Polygon" && points.first() != points.last() {
        if let Some(first) = points.first().copied() { points.push(first); }
    }
    let coords = match kind {
        "Polygon" => json!([points]),
        "Point" => json!(points[0]),
        _ => json!(points),
    };
    json!({"type":"Feature","geometry":{"type":kind,"coordinates":coords},"properties":attrs})
}

fn read(input: &[u8]) -> Result<Value,String> {
    let mut features = Vec::new();
    let mut skipped = 0;
    let mut catalog=Vec::new();
    let format = detect_format(input).map_err(|e|e.to_string())?;
    match format {
        DgnFormat::V7(_) => {
            let doc = read_v7_2d(input,Default::default()).map_err(|e|e.to_string())?;
            for e in doc.elements {
                if e.raw.header.deleted { continue; }
                let mut a=json!({"level":e.raw.header.level, "parent":e.parent_index, "record":e.raw.index});
                match &e.data {
                    ElementData2D::Cell(c)=>catalog.push(json!({"kind":"CELL","id":e.raw.index,"name":c.name,"children":e.child_indices,"transform":c.transform})),
                    ElementData2D::BSplineCurve(c)=>catalog.push(json!({"kind":"B-SPLINE","id":e.raw.index,"order":c.order,"poles":c.num_poles,"knots":c.num_knots,"rational":c.is_rational(),"closed":c.is_closed(),"children":e.child_indices})),
                    ElementData2D::BSplineKnot(c)=>catalog.push(json!({"kind":"KNOTS","parent":e.parent_index,"values":c.values})),
                    ElementData2D::BSplineWeight(c)=>catalog.push(json!({"kind":"WEIGHTS","parent":e.parent_index,"values":c.values})),
                    ElementData2D::BSplinePole(c)=>catalog.push(json!({"kind":"POLES","parent":e.parent_index,"points":c.vertices_master.as_ref().map(|pts|pts.iter().copied().map(p7).collect::<Vec<_>>())})),
                    _=>()
                }
                let (kind,points)=match &e.data {
                    ElementData2D::Line(l) => ("LineString",l.start_master.zip(l.end_master).map(|(u,v)|vec![p7(u),p7(v)])),
                    ElementData2D::LineString(l) => ("LineString",l.vertices_master.as_ref().map(|v|v.iter().copied().map(p7).collect())),
                    ElementData2D::Shape(l) => ("Polygon",l.vertices_master.as_ref().map(|v|v.iter().copied().map(p7).collect())),
                    ElementData2D::Text(t) => {a["fontId"]=json!(t.font_id);a["rotationDegrees"]=json!(t.rotation_degrees);a["text"]=json!(String::from_utf8_lossy(t.text_bytes));("Point",t.origin_master.map(|v|vec![p7(v)]))},
                    _ => { skipped+=1; continue }
                };
                if let Some(v)=points { features.push(feature(kind,v,a)); } else { skipped+=1; }
            }
        }
        DgnFormat::V8Cfb => {
            let doc=read_v8(input,Default::default()).map_err(|e|e.to_string())?;
            for model in doc.models {
                for e in model.elements {
                    let mut a=json!({"model":model.metadata.name,"modelId":model.metadata.model_id.to_string(),"elementId":e.common.element_id.to_string(),"level":e.common.level,"parent":e.parent_index,"record":e.index});
                    match &e.data {
                        V8ElementData::Cell{origin,transform,..}=>catalog.push(json!({"kind":"CELL","model":model.metadata.name,"id":e.index,"children":e.child_indices,"origin":[origin.master.x,origin.master.y,origin.master.z],"transform":transform})),
                        V8ElementData::SharedCellInstance{name,origin,transform}=>catalog.push(json!({"kind":"SHARED CELL","model":model.metadata.name,"id":e.index,"name":name,"origin":[origin.master.x,origin.master.y,origin.master.z],"transform":transform})),
                        V8ElementData::BSplineCurve{declared_poles,properties_raw,..}=>catalog.push(json!({"kind":"B-SPLINE","model":model.metadata.name,"id":e.index,"poles":declared_poles,"flags":properties_raw,"children":e.child_indices})),
                        V8ElementData::BSplinePole{vertices}=>catalog.push(json!({"kind":"POLES","model":model.metadata.name,"parent":e.parent_index,"points":vertices.iter().map(|p|[p.master.x,p.master.y,p.master.z]).collect::<Vec<_>>()})),
                        _=>()
                    }
                    let (kind,v)=match &e.data {
                        V8ElementData::Line{start,end} => ("LineString",vec![p8(start),p8(end)]),
                        V8ElementData::LineString{vertices} => ("LineString",vertices.iter().map(p8).collect()),
                        V8ElementData::Shape{vertices} => ("Polygon",vertices.iter().map(p8).collect()),
                        V8ElementData::Text{origin,text,text_bytes,font_id,rotation_radians,encoding,..} => {a["encoding"]=json!(encoding.as_str());a["fontId"]=json!(font_id);a["rotationDegrees"]=json!(rotation_radians.map(f64::to_degrees));if let Some(value)=v8_text::utf16_text(text_bytes){a["encoding"]=json!("utf-16le");a["text"]=json!(value)}else{a["text"]=json!(text)};("Point",vec![p8(origin)])},
                        _ => {skipped+=1;continue}
                    };
                    let mut f=feature(kind,v,a);
                    if e.common.dimension==V8Dimension::Three {
                        let xyz=|p:&V8Point|json!([p.master.x,p.master.y,p.master.z]);
                        let c=match &e.data {
                           V8ElementData::Line{start,end}=>json!([xyz(start),xyz(end)]),
                           V8ElementData::LineString{vertices}=>json!(vertices.iter().map(xyz).collect::<Vec<_>>()),
                           V8ElementData::Shape{vertices}=>{let mut ring=vertices.iter().map(xyz).collect::<Vec<_>>();if !ring.is_empty()&&ring.first()!=ring.last(){ring.push(ring[0].clone());}json!([ring])},
                           V8ElementData::Text{origin,..}=>xyz(origin),_=>unreachable!(),
                        };f["geometry"]["coordinates"]=c;
                    }
                    features.push(f);
                }
            }
        }
    }
    Ok(json!({"type":"FeatureCollection","features":features,"catalog":catalog,"skipped":skipped,"format":format.kind()}))
}

fn write(input:&[u8])->Result<Vec<u8>,String>{
    let doc:Value=serde_json::from_slice(input).map_err(|e|e.to_string())?;
    let mut out=Vec::new();
    let point=|v:&Value| -> Result<Point2<f64>,String>{
        Ok(Point2{x:v[0].as_f64().ok_or("X không hợp lệ")?,y:v[1].as_f64().ok_or("Y không hợp lệ")?})
    };
    for f in doc["features"].as_array().ok_or("Thiếu đối tượng")?{
        let geom=&f["geometry"]; let c=&geom["coordinates"];
        let polygons=geom["type"]=="Polygon";
        let style=V7ElementStyle{level:f["properties"]["level"].as_u64().unwrap_or(1).min(63) as u8,..Default::default()};
        if geom["type"]=="Point" {
            let p=point(c)?;
            out.push(WritableElement2D::Line{start:p,end:p,style});
        } else {
            if polygons && c.as_array().map(Vec::len)!=Some(1){return Err("DGN V7: đa giác có lỗ cần xuất GeoJSON".into())}
            let line=if polygons{&c[0]}else{c};
            let coords=line.as_array().ok_or("Tọa độ không hợp lệ")?.iter().map(point).collect::<Result<Vec<_>,_>>()?;
            out.push(if polygons{WritableElement2D::Shape{vertices:coords,fill_color:None,style}}else if geom["type"]=="LineString"{WritableElement2D::LineString{vertices:coords,style}}else{return Err("Kiểu hình học chưa hỗ trợ".into())})
        }
    }
    write_v7_2d(include_bytes!("../../vendor/src/ezdgn/_data/seed_2d.dgn"), &out, Default::default()).map_err(|e|e.to_string())
}
thread_local! {
    static INPUT: RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};
    static OUTPUT: RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};
}
#[no_mangle] pub extern "C" fn allocate(n:usize)->*mut u8 {
    INPUT.with_borrow_mut(|v|{v.resize(n,0);v.as_mut_ptr()})
}
#[no_mangle] pub extern "C" fn convert(mode:u32)->i32 {
    let result=INPUT.with_borrow(|v| if mode==0 { read(v).and_then(|d|serde_json::to_vec(&d).map_err(|e|e.to_string())) }else if mode==2 {v8_text::replace(v)} else{write(v)});
    let (status,bytes)=match result{Ok(v)=>(0,v),Err(e)=>(1,e.into_bytes())};
    OUTPUT.with_borrow_mut(|o|*o=bytes);status
}
#[no_mangle] pub extern "C" fn output_ptr()->*const u8 {OUTPUT.with_borrow(|v|v.as_ptr())}
#[no_mangle] pub extern "C" fn output_len()->usize {OUTPUT.with_borrow(Vec::len)}
