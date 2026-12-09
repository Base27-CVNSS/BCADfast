const fields=[
 ['soThua','Số thửa'],['toBanDo','Tờ bản đồ / mảnh trích đo'],['xa','Xã / phường'],['tinh','Tỉnh / thành phố'],['dienTich','Diện tích hồ sơ (m²)'],['loaiDat','Loại đất'],['taiLieu','Tài liệu đo, ngày phê duyệt và cơ quan ký duyệt'],['chuSuDung','Người sử dụng / quản lý đất'],['giayChungNhan','Tình trạng giấy chứng nhận'],['thayDoi','Thay đổi ranh giới'],['khac','Thông tin khác'],['diaDanh','Địa danh, ngày lập'],['nguoiLap','Người trích lục'],['coQuan','Cơ quan trích lục']
];
const esc=value=>String(value??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export function openForm19(feature,dialog,sheet){
 const form=dialog.querySelector('form'),inputs=dialog.querySelector('.fields');
 inputs.replaceChildren();
 for(const [key,title] of fields){const label=document.createElement('label');label.textContent=title;const input=document.createElement('input');input.name=key;input.value=feature.properties[key]??'';label.append(input);inputs.append(label)}
 form.elements.vn.checked=false;
 form.onsubmit=e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(form)),get=k=>esc(data[k]||'……………………');
  const rings=feature.geometry.coordinates;let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  for(const r of rings)for(const [x,y] of r){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
  const scale=160/Math.max(1,c-a,d-b),sx=x=>22+(x-a)*scale,sy=y=>190-(y-b)*scale;
  const path=rings.map(r=>'M'+r.map(([x,y])=>sx(x)+','+sy(y)).join(' L')+' Z').join(' ');
  const rows=[],labels=[];let vertex=1;
  for(const ring of rings){const first=vertex;for(let j=0;j<ring.length-1;j++){
    const [x,y]=ring[j],[nx,ny]=ring[j+1],v=vertex++;labels.push('<text x="'+(sx(x)+2)+'" y="'+(sy(y)-2)+'" font-size="7">'+v+'</text>');
    if(data.vn)rows.push('<tr><td>'+v+'–'+(j===ring.length-2?first:vertex)+'</td><td>'+y.toFixed(3)+'</td><td>'+x.toFixed(3)+'</td><td>'+Math.hypot(nx-x,ny-y).toFixed(3)+'</td></tr>')
  }}
  sheet.innerHTML='<h1>TRÍCH LỤC BẢN ĐỒ ĐỊA CHÍNH</h1><p>1. Thửa đất số '+get('soThua')+' · Tờ bản đồ/mảnh trích đo '+get('toBanDo')+', xã (phường) '+get('xa')+', tỉnh (thành phố) '+get('tinh')+'.</p><p>2. Diện tích '+get('dienTich')+' m² · Loại đất '+get('loaiDat')+' · Tài liệu đo đạc '+get('taiLieu')+'.</p><p>3. Người sử dụng đất, người quản lý đất: '+get('chuSuDung')+'.</p><p>4. Giấy chứng nhận: '+get('giayChungNhan')+'.</p><p>5. Thay đổi ranh giới: '+get('thayDoi')+'.</p><p>6. Các thông tin khác: '+get('khac')+'.</p><h3>7. Sơ đồ thửa đất</h3><svg viewBox="0 0 220 210"><path d="'+path+'" fill="none" stroke="black"/>'+labels.join('')+'<text x="201" y="20">B</text><path d="M205 46V25l-3 6m3-6 3 6" fill="none" stroke="black"/></svg><h3>8. Tọa độ đỉnh thửa, kích thước cạnh</h3>'+(data.vn?'<table><thead><tr><th>Cạnh</th><th>X bắc (m)</th><th>Y đông (m)</th><th>Chiều dài (m)</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<p>Chưa xác nhận bản đồ được đo vẽ ở hệ VN-2000.</p>')+'<p>'+get('diaDanh')+'</p><p>Người trích lục: '+get('nguoiLap')+'</p><p>Cơ quan trích lục: '+get('coQuan')+'</p><p>Bản dự thảo theo Phụ lục 19 · Chưa ký xác nhận.</p>';
  dialog.close();window.print()
 };
 dialog.showModal();
}
