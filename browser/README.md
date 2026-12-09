# Sổ thửa · CAD địa chính offline

[Tải extension cho Chrome hoặc Edge](https://github.com/Base27-CVNSS/BCADfast/releases/download/browser-v0.1.0/SoThua-Offline.zip)

1. Giải nén toàn bộ ZIP vào thư mục riêng. Mở chrome://extensions hoặc edge://extensions, bật **Chế độ dành cho nhà phát triển**, chọn **Tải tiện ích đã giải nén** và chọn thư mục chứa manifest.json.
2. Bấm biểu tượng **Sổ thửa** trong menu tiện ích. Chọn **Mở bản đồ** hoặc **Mở bản đồ minh họa**. Sau khi đã tải ZIP, việc cài đặt và xử lý đều chạy ngoại tuyến. Extension không yêu cầu quyền truy cập trang web và không có máy chủ xử lý.
3. Chọn thửa trên bản đồ hoặc danh sách. Giữ Ctrl để chọn nhiều thửa. Kéo để di chuyển bản đồ, cuộn để thu phóng. Chọn công cụ, đặt đỉnh rồi bấm **Hoàn tất nét vẽ**. **Hoàn tác** giữ tối đa 20 bước trong phiên.
4. **Lưu dự án** tải tệp FeatureCollection chứa hình học, thuộc tính và hệ tọa độ nguồn. Mở lại tệp này để tiếp tục. Dữ liệu chưa lưu nằm trong bộ nhớ của tab.

| Tác vụ | Hỗ trợ trong 0.1 |
| --- | --- |
| Mở DGN | Rust/ezdgn phân tích V7 2D hoặc V8. Giao diện lấy XY của line, linestring, shape và điểm đặt text. Với nhiều model, chọn một model. Các phần tử còn lại được đếm khi nhập. Mỗi tệp tối đa 64 MiB. |
| Biên tập | Vẽ thửa, đường ranh, bắt đỉnh, dời đỉnh, sửa thuộc tính JSON và xóa đối tượng. |
| Tách và hợp | Tách theo đường gấp khúc hoặc diện tích phần phía tây với đường cắt bắc–nam. Hợp các vùng liền cạnh, từ chối vùng chồng lấn. Sau khi hợp, kiểm tra thuộc tính từ thửa đầu tiên. |
| Topology và RTK | Chọn các đường rồi tạo mặt từ vòng kín. Mở CSV để thêm điểm vào dự án hiện tại. Tiêu đề name,x,y; x là easting, y là northing theo hệ bản đồ. Dùng dấu phẩy hoặc chấm phẩy làm dấu phân cột, dấu chấm thập phân. |
| Trích lục, in, PDF | Chọn một thửa để tạo sơ đồ, thuộc tính, diện tích và bảng tọa độ. Hộp thoại in cho phép lưu PDF và chọn in hai mặt nếu máy in hỗ trợ. Đây là mẫu làm việc; chưa triển khai các biểu mẫu hồ sơ theo từng quy định. |
| Xuất GIS | KMZ, Shapefile ZIP dùng WGS84. Nhập đúng CRS nguồn (ví dụ mã EPSG đã biết hoặc chuỗi PROJ/WKT). Với VN-2000 cần đúng kinh tuyến trục, múi và tham số chuyển đổi của dữ liệu. Shapefile chứa từng đối tượng trong thư mục riêng với FID, kèm bảng thuộc tính UTF-8 trong JSON. |
| Xuất CAD | Tạo bản DGN V7 2D mới từ đường, vùng đơn và điểm. Điểm/chữ thành đoạn dài 0; bảng thuộc tính nằm trong dự án. Vùng có lỗ hoặc tọa độ vượt phạm vi seed sẽ báo lỗi. |

Bản này chưa ghi DGN V8, chưa dựng đầy đủ cell, B-spline, kích thước, kiểu nét, font, tham chiếu ngoài và hình học 3D. Diện tích hiển thị theo bình phương đơn vị tọa độ đầu vào. Lưu tệp gốc riêng để giữ các phần tử CAD chưa hỗ trợ. Không dùng diện tích tính trực tiếp từ tọa độ kinh/vĩ độ làm diện tích hồ sơ. Độ chính xác xuất DGN V7 phụ thuộc độ phân giải và phạm vi của seed.

## Mã nguồn và kiểm thử

- core/src/lib.rs đọc/ghi DGN bằng Rust, biên dịch sang WebAssembly.
- geometry.js dùng JSTS cho kiểm tra vùng, dựng topology, tách và hợp.
- ui.js xử lý bản đồ, chọn đỉnh, thuộc tính, báo cáo, nhập RTK và xuất GIS. Giao diện và WebAssembly được đóng gói cùng extension.
- tests/geometry.mjs kiểm tra diện tích, chia và hợp vùng; tests/browser.py kiểm tra extension trong Chromium offline và tải các tệp đầu ra.
- Môi trường build Linux cần Python 3.11+, Rust 1.91.1 với target wasm32-unknown-unknown, wasm-bindgen-cli 0.2.130 và Node.js 22. Chạy build.sh trong thư mục này để tạo ZIP. Công đoạn tải thư viện chỉ diễn ra khi biên dịch. Phiên bản và checksum được khóa trong bootstrap.py, package-lock.json và core/Cargo.lock.
