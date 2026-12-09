# Sổ thửa · CAD địa chính offline

[Tải extension cho Chrome hoặc Edge](https://github.com/Base27-CVNSS/BCADfast/releases/download/browser-v0.2.0/SoThua-Offline.zip)

1. Giải nén toàn bộ ZIP vào thư mục riêng. Mở chrome://extensions hoặc edge://extensions, bật **Chế độ dành cho nhà phát triển**, chọn **Tải tiện ích đã giải nén** và chọn thư mục chứa manifest.json.
2. Bấm biểu tượng **Sổ thửa** trong menu tiện ích. Chọn **Mở bản đồ** hoặc **Mở bản đồ minh họa**. Sau khi đã tải ZIP, việc cài đặt và xử lý đều chạy ngoại tuyến. Extension không yêu cầu quyền truy cập trang web và không có máy chủ xử lý.
3. Chọn thửa trên bản đồ hoặc danh sách. Giữ Ctrl để chọn nhiều thửa. Kéo để di chuyển bản đồ, cuộn để thu phóng. Chọn công cụ, đặt đỉnh rồi bấm **Hoàn tất nét vẽ**. **Hoàn tác** giữ tối đa 20 bước trong phiên.
4. **Lưu dự án** tải tệp FeatureCollection chứa hình học, thuộc tính và hệ tọa độ nguồn. Mở lại tệp này để tiếp tục. Dữ liệu chưa lưu nằm trong bộ nhớ của tab.

| Tác vụ | Hỗ trợ trong 0.2 |
| --- | --- |
| Mở DGN | Rust/ezdgn phân tích V7 2D hoặc V8. Giữ XYZ của line, linestring, shape và điểm đặt text trong model V8 3D. Bàn bản đồ mặc định hiển thị XY. Với nhiều model, chọn một model. Các phần tử còn lại được đếm khi nhập. Mỗi tệp tối đa 64 MiB. |
| Biên tập | Vẽ thửa, đường ranh, bắt đỉnh, dời đỉnh, sửa thuộc tính JSON và xóa đối tượng. |
| Tách và hợp | Tách theo đường gấp khúc hoặc diện tích phần phía tây với đường cắt bắc–nam. Hợp các vùng liền cạnh, từ chối vùng chồng lấn. Sau khi hợp, kiểm tra thuộc tính từ thửa đầu tiên. |
| Topology và RTK | Chọn các đường rồi tạo mặt từ vòng kín. Mở CSV để thêm điểm vào dự án hiện tại. Tiêu đề name,x,y; x là easting, y là northing theo hệ bản đồ. Dùng dấu phẩy hoặc chấm phẩy làm dấu phân cột, dấu chấm thập phân. |
| Trích lục, in, PDF | Chọn một thửa để tạo sơ đồ, thuộc tính, diện tích và bảng tọa độ. Hộp thoại in cho phép lưu PDF và chọn in hai mặt nếu máy in hỗ trợ. Ngoài mẫu làm việc, mục Biểu mẫu địa chính có trình lập dự thảo Phụ lục 19 và bản PDF chính thức đầy đủ. |
| Xuất GIS | KMZ, Shapefile ZIP dùng WGS84. Nhập đúng CRS nguồn (ví dụ mã EPSG đã biết hoặc chuỗi PROJ/WKT). Với VN-2000 cần đúng kinh tuyến trục, múi và tham số chuyển đổi của dữ liệu. Shapefile chứa từng đối tượng trong thư mục riêng với FID, kèm bảng thuộc tính UTF-8 trong JSON. |
| Xuất CAD | Tạo bản DGN V7 2D mới từ đường, vùng đơn và điểm. Điểm/chữ thành đoạn dài 0; bảng thuộc tính nằm trong dự án. Vùng có lỗ hoặc tọa độ vượt phạm vi seed sẽ báo lỗi. |

## DGN và hồ sơ nâng cao

| Công cụ | Cách dùng và giới hạn |
| --- | --- |
| Ghi nhãn V8 | Mở tệp V8, chọn chữ → DGN và mô hình → Sửa một nhãn. Hỗ trợ UTF-8 và UTF-16LE có BOM với cùng độ dài sau mã hóa. Chữ tiếng Việt UTF-16LE được giải mã để đọc và hiển thị. |
| Ghi hình học V8 | Chọn line, linestring hoặc shape một vòng độc lập đã nhập, dời đỉnh rồi chọn Ghi phần tử hình học V8. Phải giữ số đỉnh, số chiều và cực trị từng trục. Mỗi lần ghi tạo một bản sao từ tệp gốc và đọc lại để xác minh phần tử. Để cộng dồn hai thay đổi, mở lại bản sao vừa xuất. Chưa tạo mới phần tử, ghi kết quả tách/hợp tổng quát hoặc tái lập chỉ mục V8. |
| Cell và B-spline | Xem cấu trúc, ID cha–con, ma trận đặt cell và điểm điều khiển đã giải mã. V7 có xem trước spline mở dạng clamped khi đủ bậc, cực và dữ liệu nút/trọng số hỗ trợ. Chưa dựng đầy đủ cell dùng chung, đường spline V8 và mặt spline. |
| Font | Chọn nhãn DGN và gán tệp TTF/OTF/WOFF/WOFF2 cho mã font của nó. Font và góc xoay dùng khi hiển thị trong phiên; chưa dựng font RSC, căn lề và kích thước chữ như desktop. |
| Tham chiếu | Gắn một DGN hoặc FeatureCollection trên cùng hệ trục và đơn vị để đối chiếu. Có thể gỡ lớp; lớp này chỉ dùng trong phiên. Chưa tự tìm attachment lồng nhau hoặc áp dụng ma trận tham chiếu trong DGN gốc. |
| 3D | Khung XYZ cho xoay/nghiêng hình chiếu của hình học đã nhập; dự án lưu được Z. Chưa biên tập solid, mặt cong và mesh. |
| Hồ sơ | Toàn văn hợp nhất 34/VBHN-BNNMT kèm phụ lục được đóng gói ngoại tuyến. Trình PL19 điền thông tin, vẽ sơ đồ và đánh số đỉnh. Chỉ lập bảng tọa độ mét sau khi người dùng xác nhận VN-2000, dữ liệu đông–bắc; bản in trình bày X bắc, Y đông. Diện tích hồ sơ do người lập đối chiếu và nhập. Bản in là dự thảo, chưa ký. Các phụ lục khác đọc theo PDF nguyên bản. |

[Văn bản hợp nhất và mẫu Phụ lục 19](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/8/34-vbhn-bnnmt.pdf#page=86)

Diện tích hiển thị theo bình phương đơn vị tọa độ đầu vào. Lưu tệp gốc riêng để giữ các phần tử CAD chưa hỗ trợ. Không dùng diện tích tính trực tiếp từ tọa độ kinh/vĩ độ làm diện tích hồ sơ. Độ chính xác xuất DGN V7 phụ thuộc độ phân giải và phạm vi của seed.

## Mã nguồn và kiểm thử

- core/src/lib.rs đọc/ghi DGN bằng Rust, biên dịch sang WebAssembly.
- geometry.js dùng JSTS cho kiểm tra vùng, dựng topology, tách và hợp.
- ui.js xử lý bản đồ, chọn đỉnh, thuộc tính, báo cáo, nhập RTK và xuất GIS. Giao diện và WebAssembly được đóng gói cùng extension.
- tests/geometry.mjs kiểm tra diện tích, chia và hợp vùng; tests/browser.py kiểm tra extension trong Chromium offline và tải các tệp đầu ra.
- Môi trường build Linux cần Python 3.11+, Rust 1.91.1 với target wasm32-unknown-unknown, wasm-bindgen-cli 0.2.130 và Node.js 22. Chạy build.sh trong thư mục này để tạo ZIP. Công đoạn tải thư viện chỉ diễn ra khi biên dịch. Phiên bản và checksum được khóa trong bootstrap.py, package-lock.json và core/Cargo.lock.
