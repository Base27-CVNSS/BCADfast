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
    let format = detect_format(input).map_err(|e|e.to_string())?;
    match format {
        DgnFormat::V7(_) => {
            let doc = read_v7_2d(input,Default::default()).map_err(|e|e.to_string())?;
            for e in doc.elements {
                if e.raw.header.deleted { continue; }
                let mut a=json!({"level":e.raw.header.level});
                let (kind,points)=match &e.data {
                    ElementData2D::Line(l) => ("LineString",l.start_master.zip(l.end_master).map(|(u,v)|vec![p7(u),p7(v)])),
                    ElementData2D::LineString(l) => ("LineString",l.vertices_master.as_ref().map(|v|v.iter().copied().map(p7).collect())),
                    ElementData2D::Shape(l) => ("Polygon",l.vertices_master.as_ref().map(|v|v.iter().copied().map(p7).collect())),
                    ElementData2D::Text(t) => {a["text"]=json!(String::from_utf8_lossy(t.text_bytes));("Point",t.origin_master.map(|v|vec![p7(v)]))},
                    _ => { skipped+=1; continue }
                };
                if let Some(v)=points { features.push(feature(kind,v,a)); } else { skipped+=1; }
            }
        }
        DgnFormat::V8Cfb => {
            let doc=read_v8(input,Default::default()).map_err(|e|e.to_string())?;
            for model in doc.models {
                for e in model.elements {
                    let mut a=json!({"model":model.metadata.name,"level":e.common.level});
                    let (kind,v)=match &e.data {
                        V8ElementData::Line{start,end} => ("LineString",vec![p8(start),p8(end)]),
                        V8ElementData::LineString{vertices} => ("LineString",vertices.iter().map(p8).collect()),
                        V8ElementData::Shape{vertices} => ("Polygon",vertices.iter().map(p8).collect()),
                        V8ElementData::Text{origin,text,..} => {a["text"]=json!(text);("Point",vec![p8(origin)])},
                        _ => {skipped+=1;continue}
                    };
                    features.push(feature(kind,v,a));
                }
            }
        }
    }
    Ok(json!({"type":"FeatureCollection","features":features,"skipped":skipped,"format":format.kind()}))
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
    let result=INPUT.with_borrow(|v| if mode==0 { read(v).and_then(|d|serde_json::to_vec(&d).map_err(|e|e.to_string())) }else{write(v)});
    let (status,bytes)=match result{Ok(v)=>(0,v),Err(e)=>(1,e.into_bytes())};
    OUTPUT.with_borrow_mut(|o|*o=bytes);status
}
#[no_mangle] pub extern "C" fn output_ptr()->*const u8 {OUTPUT.with_borrow(|v|v.as_ptr())}
#[no_mangle] pub extern "C" fn output_len()->usize {OUTPUT.with_borrow(Vec::len)}
