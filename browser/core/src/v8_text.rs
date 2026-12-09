//! Update one fixed-length UTF-8 text payload in a copy of its original compound file.
use ezdgn_core::{V8Element, V8ModelMetadata, V8Point,read_v8, V8Dimension, V8ElementData, V8TextEncoding};
use flate2::{read::ZlibDecoder, write::ZlibEncoder, Compression};
use serde_json::Value;
use std::io::{Cursor, Read, Write};

pub fn utf16_text(bytes:&[u8])->Option<String>{
    let data=bytes.strip_prefix(&[0xff,0xfe])?;
    if data.starts_with(&[1,0]) || data.len()%2!=0{return None}
    String::from_utf16(&data.chunks_exact(2).map(|b|u16::from_le_bytes([b[0],b[1]])).collect::<Vec<_>>()).ok()
}

pub fn replace(input: &[u8]) -> Result<Vec<u8>, String> {
    let header: [u8; 4] = input.get(..4).ok_or("Thiếu yêu cầu")?.try_into().unwrap();
    let boundary = 4usize.checked_add(u32::from_le_bytes(header) as usize).ok_or("Sai độ dài")?;
    let request: Value = serde_json::from_slice(input.get(4..boundary).ok_or("Sai yêu cầu")?)
        .map_err(|e| e.to_string())?;
    let data = input.get(boundary..).ok_or("Thiếu tệp nguồn")?;
    let field = |key: &str| request[key].as_str().ok_or("Thiếu trường trong yêu cầu");
    let model_id = field("model")?.parse::<u64>().map_err(|_| "Sai model ID")?;
    let id = field("id")?.parse::<u64>().map_err(|_| "Sai element ID")?;
    let doc = read_v8(data, Default::default()).map_err(|e|e.to_string())?;
    let mut matches = doc.models.iter().filter(|m|m.metadata.model_id==model_id)
        .flat_map(|m|m.elements.iter()).filter(|e|e.common.element_id==id);
    let element = matches.next().ok_or("Không tìm thấy chữ trong tệp nguồn")?;
    if matches.next().is_some() {return Err("ID không duy nhất".into());}
    let (start,encoded)=if let Some(shape)=request.get("geometry"){
        let model=&doc.models.iter().find(|m|m.metadata.model_id==model_id).ok_or("Sai model")?.metadata;
        geometry_patch(element,model,shape)?
    }else{
        let new=field("text")?;
        if new.is_empty()||new.chars().any(char::is_control){return Err("Nhãn không hợp lệ".into())}
    let V8ElementData::Text{text_bytes,encoding,..}=&element.data else {
        return Err("Chỉ sửa được bản ghi chữ UTF-8".into())
    };
    let encoded=if utf16_text(text_bytes).is_some(){
        [vec![0xff,0xfe],new.encode_utf16().flat_map(u16::to_le_bytes).collect()].concat()
    }else if *encoding==V8TextEncoding::Utf8{new.as_bytes().to_vec()}
    else{return Err("Mã hóa chữ chưa hỗ trợ".into())};
    if encoded.len()!=text_bytes.len(){return Err(format!("Độ dài sau mã hóa phải bằng bản gốc ({} byte)",text_bytes.len()));}
        (match element.common.dimension {V8Dimension::Two=>0xaa,V8Dimension::Three=>0xca},encoded)
    };
    let path=element.raw.stream_path.clone();
    let offset=element.raw.inflated_offset+start;
    let old_bytes=element.raw.primary_bytes().get(start..start+encoded.len()).ok_or("Vượt phần hình học")?;
    let mut file=cfb::CompoundFile::open(Cursor::new(data.to_vec())).map_err(|e|e.to_string())?;
    let mut page=Vec::new();
    file.open_stream(&path).and_then(|mut s|s.read_to_end(&mut page)).map_err(|e|e.to_string())?;
    let mut body=Vec::new();
    ZlibDecoder::new(page.get(16..).ok_or("Trang thiếu tiêu đề")?).take(64*1024*1024+1)
        .read_to_end(&mut body).map_err(|e|e.to_string())?;
    if body.len()>64*1024*1024{return Err("Trang vượt giới hạn".into());}
    let old=body.get_mut(offset..offset+encoded.len()).ok_or("Vị trí chữ vượt trang")?;
    if old!=old_bytes{return Err("Nội dung gốc không khớp".into());}
    old.copy_from_slice(&encoded);
    let mut encoder=ZlibEncoder::new(page[..16].to_vec(),Compression::default());
    encoder.write_all(&body).map_err(|e|e.to_string())?;
    let bytes=encoder.finish().map_err(|e|e.to_string())?;
    {let mut stream=file.open_stream(&path).map_err(|e|e.to_string())?;
     stream.set_len(0).and_then(|_|stream.write_all(&bytes)).and_then(|_|stream.flush()).map_err(|e|e.to_string())?;}
    let result=file.into_inner().into_inner();
    let verified=read_v8(&result,Default::default()).map_err(|e|e.to_string())?;
    if !verified.models.iter().filter(|m|m.metadata.model_id==model_id).flat_map(|m|&m.elements)
        .any(|e|e.common.element_id==id && e.raw.primary_bytes().get(start..start+encoded.len())==Some(encoded.as_slice())){
        return Err("Không xác minh được nhãn sau khi ghi".into());
    }
    Ok(result)
}

fn geometry_patch(e:&V8Element,model:&V8ModelMetadata,g:&Value)->Result<(usize,Vec<u8>),String>{
    if e.parent_index.is_some() {return Err("Chỉ ghi phần tử độc lập".into())}
    let (offset,source,coords):(usize,Vec<&V8Point>,&Value)=match &e.data{
        V8ElementData::Line{start,end} if g["type"]=="LineString"=>(0x68,vec![start,end],&g["coordinates"]),
        V8ElementData::LineString{vertices} if g["type"]=="LineString"=>(0x70,vertices.iter().collect(),&g["coordinates"]),
        V8ElementData::Shape{vertices} if g["type"]=="Polygon" && g["coordinates"].as_array().map(Vec::len)==Some(1)=>(0x70,vertices.iter().collect(),&g["coordinates"][0]),
        _=>return Err("Chỉ ghi line, linestring hoặc shape một vòng".into()),
    };
    let mut points=coords.as_array().ok_or("Thiếu tọa độ")?.as_slice();
    if g["type"]=="Polygon" {
        if points.first()!=points.last(){return Err("Vùng chưa khép kín".into())}
        if points.len()==source.len()+1{points=&points[..source.len()]}
    }
    if points.len()!=source.len(){return Err("Số đỉnh phải giữ nguyên".into())}
    let dims=usize::from(e.common.dimension.value());
    let origin=[model.global_origin_uor.x,model.global_origin_uor.y,model.global_origin_uor.z];
    let mut old_range=[(f64::INFINITY,f64::NEG_INFINITY);3];let mut range=old_range;
    let mut output=Vec::new();
    for (p,src) in points.iter().zip(source){
        if p.as_array().map(Vec::len)!=Some(dims){return Err("Số chiều phải giữ nguyên".into())}
        let master=[src.master.x,src.master.y,src.master.z];let raw=[src.uor.x,src.uor.y,src.uor.z];
        for axis in 0..dims{
            let value=p[axis].as_f64().ok_or("Tọa độ không hợp lệ")?;
            let v=if value==master[axis]{raw[axis]}else{value/model.scale+origin[axis]};
            if !v.is_finite(){return Err("Tọa độ vượt phạm vi".into())}
            old_range[axis]=(old_range[axis].0.min(master[axis]),old_range[axis].1.max(master[axis]));
            range[axis]=(range[axis].0.min(value),range[axis].1.max(value));
            output.extend(v.to_le_bytes());
        }
    }
    if range!=old_range{return Err("Phạm vi bao XYZ phải giữ nguyên để bảo toàn chỉ mục DGN".into())}
    Ok((offset,output))
}
