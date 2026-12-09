# BCADfast · Bản đồ và hồ sơ địa chính

[Trang giới thiệu và khả năng DGN](https://base27-cvnss.github.io/BCADfast/) · [Tải Sổ thửa Offline 0.2.0](https://github.com/Base27-CVNSS/BCADfast/releases/download/browser-v0.2.0/SoThua-Offline.zip) · [Hướng dẫn extension](browser/README.md)

## BCADpro cho Windows

[Tải bộ cài BCADpro từ GitHub](https://github.com/Base27-CVNSS/BCADfast/releases/latest/download/BCADpro-Setup-latest.exe) · [Các phiên bản](https://github.com/Base27-CVNSS/BCADfast/releases) · [Tải bản 2026.1207.1700.30 từ BCADfast](https://download.bcadfast.vn/bcadpro/stable/BCADpro-Setup-20261207-170030.exe)

BCADfast xuất phát từ công việc hằng ngày của người làm đo đạc và địa chính. BCADpro là phiên bản CAD độc lập cho Windows, làm việc trực tiếp với bản đồ DGN V7/V8. Kho này chứa mã nguồn công cụ tải/cập nhật và quy trình phát hành bộ cài. Lõi CAD, bộ đọc DGN và các chức năng nghiệp vụ nằm trong bộ cài do BCADfast cung cấp.

## Hướng dẫn sử dụng

1. **Cài đặt.** Tải bộ cài ở trên, mở tệp EXE và làm theo trình cài đặt. Có thể dùng ngay trên máy Windows không có MicroStation.
2. **Mở bản đồ.** Mở BCADpro, chọn lệnh mở bản vẽ và chọn tệp DGN V7 hoặc V8. Khi thử lệnh sửa hình học lần đầu, dùng bản sao của hồ sơ.
3. **Xử lý hồ sơ.** Chọn nhóm công cụ trong bảng dưới, chọn đối tượng, nhập tham số và chạy lệnh.
4. **Xuất kết quả.** Kiểm tra số thửa, diện tích, đường bao, hệ tọa độ và mẫu hồ sơ. Lưu bản vẽ đã sửa, xem trước trang in rồi xuất bản vẽ, PDF hoặc báo cáo theo công việc.

| Công việc | Thao tác và kết quả cần kiểm tra |
| --- | --- |
| Xuất trích lục, trích đo | Chọn thửa và mẫu hồ sơ phù hợp với đơn vị tiếp nhận. Đối chiếu số đỉnh trên sơ đồ với bảng tọa độ. |
| Tách và hợp thửa | Chọn thửa gốc và ranh tách hoặc các thửa liền kề cần hợp. Đối chiếu diện tích trước và sau thao tác. |
| Quản lý thuộc tính | Chọn thửa, cập nhật thuộc tính, lưu và kiểm tra thông tin hiện trên bản đồ. |
| In và xuất PDF | Chọn khổ giấy, tỷ lệ, vùng in. Với bản giấy hai mặt, bật tùy chọn hai mặt của máy in nếu có. |
| Vẽ và sửa | Dùng bắt điểm khi vẽ ranh, tạo topology và kiểm tra vùng khép kín trước khi đánh số thửa. |
| RTK, KMZ và Shapefile | Kiểm tra thứ tự cột và hệ tọa độ khi nhập điểm RTK. Mở lại tệp GIS đã xuất để kiểm tra vị trí và thuộc tính. |

## Cài đặt hoặc cập nhật qua GitHub

Tải **BCADpro-Online.cmd** trên trang Releases và bấm đúp. Công cụ tra bản phát hành mới nhất mỗi lần mở, hiện phiên bản và dung lượng, rồi đợi bạn đồng ý. Bộ cài chỉ được mở sau khi tải đủ và kiểm tra SHA-256. Trình cài đặt của BCADfast thực hiện bước cài hoặc nâng cấp. Đóng bản vẽ đang chỉnh sửa trước khi nâng cấp. Cơ chế cập nhật tích hợp sẵn của lõi CAD vẫn dùng kênh do nhà sản xuất cấu hình.

## Phát hành

Tệp release.json ghi phiên bản, dung lượng, SHA-256 và tên bộ cài nguồn. Để phát hành bản mới, đối chiếu với [thông tin cập nhật của BCADfast](https://download.bcadfast.vn/bcadpro/stable/update.json), cập nhật tệp rồi đưa thay đổi vào main. GitHub Actions tải tệp từ BCADfast, xác minh và tạo một Release chứa EXE, công cụ cập nhật và thông tin kiểm tra. Kho không cần lưu tệp EXE trong lịch sử Git. Nếu cần chạy lại một lần phát hành lỗi, dùng Run workflow. Bản phát hành chỉ xuất hiện sau khi toàn bộ tệp đã tải lên.
