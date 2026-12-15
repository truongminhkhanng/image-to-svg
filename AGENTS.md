# Làm việc với Image to SVG

## Ngôn ngữ hiển thị

- Mặc định hiểu lời trao đổi là mô tả nội bộ về mục tiêu, chức năng hoặc quy trình. Trước khi viết, xác định người đọc cần hiểu gì hoặc thực hiện thao tác nào.
- Viết ngắn, chính xác và nhất quán với ngữ cảnh sản phẩm. Áp dụng cho chữ trong SVG, nhãn, nút, tiêu đề, gợi ý nhập liệu, chú thích, trạng thái trống, mô tả, hướng dẫn, thông báo và mẫu email.
- Diễn đạt lại tiếng lóng và lời chỉ đạo thành câu phù hợp với người dùng cuối. Ví dụ, dùng **Xóa tất cả** cho nút xóa toàn bộ mục, **Số điện thoại** cho nhãn và **Nhập số điện thoại** cho gợi ý của ô nhập.
- Dùng số tiền, tên, đường dẫn và chuỗi tìm hoặc thay thế minh họa làm dữ liệu mặc định chỉ khi yêu cầu xác định rõ như vậy. Giữ nguyên chữ hoặc dữ liệu đã duyệt và nội dung được yêu cầu sao chép nguyên văn.
- Nếu vai trò của một đoạn chưa rõ, ưu tiên xem đó là mô tả nội bộ. Chỉ hỏi lại khi việc phân biệt sẽ thay đổi đáng kể nội dung người dùng nhìn thấy hoặc cách sản phẩm hoạt động.

## Vẽ và nghiệm thu

- Dùng Image to SVG qua MCP `stdio`. Mở bản vẽ bằng `open_svg` hoặc tạo đúng kích thước bằng `new_canvas`. Dùng ID theo ý nghĩa của từng đối tượng để có thể chỉnh bằng `edit_elements`.
- Gọi `render_preview` để xem bản vẽ sau khi tạo hoặc chỉnh. Lưu SVG chỉnh sửa được bằng `save_svg` trước khi chuyển bản vẽ hoặc kết thúc phiên.
- Khi người dùng yêu cầu khớp ảnh mẫu 1:1, lấy PNG mẫu có nền đặc và dùng đúng kích thước pixel của ảnh. Dùng `compare_reference_png` để đo sai khác RGBA và xem bản đồ sai khác. Chỉnh hình, vị trí hoặc màu trong SVG gốc từ kết quả đối chiếu nếu cần.
- Chạy `match_reference_png` vào một thư mục mới để hiệu chỉnh các pixel còn lệch và kết xuất lại SVG. Chỉ báo đã khớp 100% khi `nghiem-thu.json` xác nhận `verified: true` và `after.mismatchedPixels: 0`. Gửi `ban-chuan.svg`, `ban-chuan.png` và báo cáo cho người dùng. Giữ bản SVG chỉnh sửa được để dùng cho các lượt sửa sau.
- Nếu quy trình nghiệm thu báo lỗi, xử lý lỗi và kiểm tra lại. Hướng dẫn cài đặt, giới hạn đầu vào và lệnh CLI nằm trong `README.md`.

## graphify

- Dùng skill Graphify của dự án khi được gọi bằng `$graphify` hoặc `/graphify`.
- Khi đồ thị có sẵn và câu hỏi liên quan đến cấu trúc dự án, chạy `graphify query "<câu hỏi>"` trước khi tìm kiếm. Dùng `graphify path` hoặc `graphify explain` để xem quan hệ cụ thể, rồi đối chiếu với mã nguồn. Xem `graphify-out/GRAPH_REPORT.md` khi cần tổng quan hoặc khi chưa cài lệnh `graphify`.
- Sau khi thêm, sửa, xóa hoặc di chuyển mã nguồn, chạy kiểm thử rồi chạy `graphify update .` từ thư mục gốc dự án. Các thay đổi chỉ liên quan đến tài liệu hoặc ảnh minh họa không cần cập nhật đồ thị.
- Kiểm tra kết quả lệnh trước khi báo đã cập nhật. Nếu không chạy được, ghi rõ lý do trong báo cáo cuối.
- Dùng Graphify qua CLI cục bộ. Chỉ bật trình theo dõi chạy nền hoặc máy chủ HTTP khi người dùng yêu cầu.

