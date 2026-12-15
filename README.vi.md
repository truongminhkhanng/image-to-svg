# Image to SVG

[English](README.md) · **Tiếng Việt**

Image to SVG là công cụ Node.js giúp AI vẽ SVG, chỉnh đối tượng theo ID, xem trước dưới dạng PNG và đối chiếu từng pixel với ảnh mẫu. Công cụ chạy cục bộ qua MCP `stdio` và không mở cổng mạng. Bạn cũng có thể nghiệm thu bản vẽ từ dòng lệnh.

## Mẫu phong cảnh đồi cỏ

![Tệp SVG phong cảnh đồi cỏ đang mở trong trình duyệt](examples/doi-co/svg-trong-trinh-duyet.png)

Ảnh chụp cho thấy tệp SVG đang mở trong trình duyệt. Vùng phong cảnh trong ảnh chụp lệch 20 trên 810.000 pixel khi so với PNG mẫu. Bản kết xuất SVG của công cụ khớp đủ 810.000 pixel theo báo cáo bên dưới.

[SVG đã nghiệm thu](examples/doi-co/ban-chuan.svg) · [PNG mẫu trùng với bản kết xuất](examples/doi-co/ban-chuan.png) · [Bản đồ sai khác](examples/doi-co/sai-khac.png)

### Thông số tệp SVG

![Cửa sổ Properties của ban-chuan.svg hiển thị loại tệp và dung lượng](examples/doi-co/svg-properties.jpg)

| Thông số | Giá trị |
| --- | --- |
| Loại tệp | SVG (`.svg`) |
| Dung lượng | 14.400.497 byte |
| Kích thước khung vẽ | 1200 × 675 px |
| `viewBox` | `0 0 1200 675` |
| Số phần tử `<path>` | 157.269 |

### Kết quả kiểm tra pixel

Số liệu được ghi nhận trên Windows x64 với Node.js 24.13.1. Một pixel được tính là lệch nếu có ít nhất một kênh RGBA khác ảnh mẫu. SVG phải được kết xuất lại và đạt **0 pixel lệch** ở kích thước của ảnh mẫu mới được lưu kết quả.

| Thông số | Phong cảnh đồi cỏ |
| --- | ---: |
| Kích thước | 1200 × 675 px |
| Tổng số pixel | 810.000 |
| Pixel lệch trước → sau | **809.979 → 0** |
| Pixel khớp trước → sau | 21 → 810.000 (100%) |
| Sai số lớn nhất trên một kênh trước → sau | 214 → 0 |
| Sai số tuyệt đối trung bình trên một kênh RGBA trước → sau | 22,5245 → 0 |
| Báo cáo gốc | [Báo cáo JSON](examples/doi-co/nghiem-thu.json) |

Sai số được đo trên thang 0–255. Bản đồ sai khác ghi nhận kết quả **trước** khi hiệu chỉnh. Báo cáo JSON chứa giá trị đầy đủ của các số đã làm tròn trong bảng.

## Cài đặt và chạy thử

Cài **Node.js 20 trở lên**. Giải nén ZIP hoặc tải mã nguồn bằng `git clone`, rồi mở dòng lệnh tại thư mục có `package.json`. Các lệnh bên dưới dùng PowerShell trên Windows. Trên macOS hoặc Linux, thay `npm.cmd` bằng `npm`.

```powershell
npm.cmd ci
npm.cmd run demo
```

`npm ci` cài thư viện theo phiên bản đã khóa. `npm run demo` dùng MCP để vẽ, xem trước, chỉnh sửa, lưu, mở lại và nghiệm thu SVG. Mỗi lần chạy tạo dữ liệu mẫu và kết quả trong một thư mục mới dưới `drawings/`. Tệp `nghiem-thu.json` ghi `verified: true` và `after.mismatchedPixels: 0` khi nghiệm thu thành công.

Mở thư mục dự án trong Codex để áp dụng quy trình vẽ, nghiệm thu và quy tắc viết nội dung hiển thị. [Hướng dẫn dành cho AI](AGENTS.md)

## Kết nối với Codex

Sau khi chạy `npm ci`, dùng những lệnh sau từ thư mục dự án. Trên Windows PowerShell, dùng `codex.cmd`.

```powershell
$tool = (Get-Location).Path
$node = (Get-Command node.exe).Source
codex.cmd mcp add image-to-svg -- "$node" "$tool\src\server.mjs"
codex.cmd mcp list
```

Trên macOS hoặc Linux, dùng `codex`.

```sh
codex mcp add image-to-svg -- "$(command -v node)" "$PWD/src/server.mjs"
codex mcp list
```

Khởi động lại Codex và mở phiên mới để tải danh sách tool. [Tài liệu cấu hình MCP của Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli#configure-with-the-cli)

Với ứng dụng MCP khác, chọn `stdio`, đặt lệnh chạy là `node` và truyền đường dẫn tuyệt đối đến `src/server.mjs` làm đối số. Máy chủ khởi chạy khi ứng dụng kết nối.

## Vẽ và chỉnh sửa SVG

Bạn có thể dùng yêu cầu mẫu sau trong phiên đã kết nối với Image to SVG.

> Dùng Image to SVG để vẽ biểu tượng chiếc lá xanh đậm trên nền kem, kích thước 512 × 512 px. Đặt ID `leaf` cho đường path của chiếc lá. Xem trước, căn giữa chiếc lá và lưu thành `chiec-la.svg`.

Dùng `save_svg` trước khi đóng phiên hoặc chuyển bản vẽ. Thư mục lưu mặc định là `drawings/`, cạnh `package.json`. Để chỉnh sửa một SVG có sẵn, chép tệp vào thư mục này rồi dùng `open_svg`. Đặt `SVG_WORKSPACE` khi đăng ký máy chủ nếu bạn muốn dùng thư mục khác.

```powershell
codex.cmd mcp add image-to-svg --env "SVG_WORKSPACE=C:\DuAn\ban-ve" -- "$node" "$tool\src\server.mjs"
```

## Đối chiếu và nghiệm thu theo pixel

1. Chép PNG mẫu vào thư mục bản vẽ. PNG phải có nền đặc và cùng kích thước với SVG khi kết xuất. Giới hạn đầu vào là 8 bit mỗi kênh, 16 MiB, 4.096 px mỗi chiều và tổng cộng 2.097.152 pixel.
2. Mở SVG bằng `open_svg` hoặc tạo khung vẽ theo kích thước của ảnh mẫu. Dùng `save_svg` để lưu bản chỉnh sửa được trước khi nghiệm thu.
3. Gọi `compare_reference_png` với tên PNG mẫu trong đối số `reference`. Kết quả gồm số pixel lệch, mức sai khác lớn nhất trên một kênh và bản đồ sai khác. Vùng càng sáng thì sai khác càng lớn.
4. Gọi `match_reference_png` với cùng ảnh mẫu và tên thư mục mới trong `outputDirectory`. Công cụ thêm lớp path tại các điểm lệch, kết xuất lại và kiểm tra từng kênh RGBA. Kết quả chỉ được lưu khi số pixel lệch bằng 0.

Yêu cầu mẫu trong Codex, với `ban-ve.svg` và `mau.png` đã có trong thư mục bản vẽ.

> Mở `ban-ve.svg` bằng Image to SVG và đối chiếu với `mau.png`. Hiển thị bản đồ sai khác. Hiệu chỉnh rồi kết xuất lại. Khi số pixel lệch bằng 0, lưu kết quả vào thư mục `nghiem-thu`.

Mỗi lần nghiệm thu thành công xuất bốn tệp.

| Tệp | Nội dung |
| --- | --- |
| `ban-chuan.svg` | Bản vẽ ban đầu có thêm lớp path hiệu chỉnh nếu có pixel lệch. Lớp này dùng ID `hieu-chinh-pixel`, kèm hậu tố số nếu ID đã tồn tại. |
| `ban-chuan.png` | Ảnh kết xuất từ SVG ở kích thước của ảnh mẫu. |
| `sai-khac.png` | Bản đồ sai khác giữa bản vẽ lúc bắt đầu và ảnh mẫu. |
| `nghiem-thu.json` | Kích thước, số pixel khớp và lệch, sai số lớn nhất và sai số tuyệt đối trung bình trên một kênh trước và sau khi hiệu chỉnh, cùng ID lớp hiệu chỉnh. |

Kết quả khớp 100% được xác nhận tại kích thước của ảnh mẫu. Lớp hiệu chỉnh có thể làm tệp SVG lớn hơn. Để tiếp tục chỉnh từng đối tượng, mở bản SVG đã lưu ở bước 2.

## Nghiệm thu từ dòng lệnh

Từ thư mục dự án, truyền ảnh mẫu, bản SVG và một thư mục kết quả mới. Trên macOS hoặc Linux dùng `npm` thay cho `npm.cmd`.

```powershell
npm.cmd run pixel-match -- "drawings/mau.png" "drawings/ban-ve.svg" "drawings/nghiem-thu"
```

Dòng lệnh và MCP dùng cùng quy trình kiểm tra. Bạn có thể dùng đường dẫn tuyệt đối hoặc đường dẫn tương đối từ thư mục dự án. Lệnh trả mã lỗi nếu nghiệm thu thất bại hoặc thư mục kết quả đã tồn tại.

## Các lệnh MCP

| Lệnh | Công dụng |
| --- | --- |
| `new_canvas` | Tạo khung vẽ SVG theo kích thước pixel. |
| `open_svg` | Mở tệp SVG tĩnh và gán ID cho các đối tượng còn thiếu ID. |
| `add_elements` | Thêm hình cơ bản, đường path, chữ, nhóm, gradient và vùng cắt. Thứ tự thêm là thứ tự vẽ. |
| `list_elements` | Xem ID, thuộc tính, nội dung chữ và nhóm cha. Có phân trang và lọc theo ID. |
| `edit_elements` | Đổi thuộc tính, nội dung chữ hoặc xóa đối tượng. Nếu một thao tác lỗi, cả lượt chỉnh bị hủy. |
| `render_preview` | Trả ảnh PNG có thể xem ngay trong ứng dụng MCP hỗ trợ ảnh. |
| `save_svg` | Xuất SVG chỉnh sửa được. Nếu tên đã tồn tại, hãy đặt tên mới. |
| `compare_reference_png` | So từng pixel với PNG cùng kích thước và trả bản đồ sai khác. |
| `match_reference_png` | Sửa các pixel lệch và xuất SVG, PNG cùng báo cáo sau khi kiểm tra khớp 100%. |

`open_svg` nhận SVG tĩnh UTF-8 tối đa 1 MiB. Dùng thuộc tính trực tiếp như `fill`, `stroke` và `font-size`. Trình nhập báo lỗi với CSS qua `style`, ảnh nhúng, hiệu ứng động, script và tham chiếu bên ngoài tệp. Ảnh xem trước dùng phông chữ hệ thống.

## Xem cấu trúc mã nguồn với Graphify

Tải [sơ đồ tương tác](graphify-out/graph.html) và mở bằng trình duyệt, hoặc xem [báo cáo cấu trúc mã nguồn](graphify-out/GRAPH_REPORT.md). Graphify lập chỉ mục mã nguồn cục bộ bằng phân tích tĩnh. Trình duyệt mở trực tiếp tệp HTML và tải thư viện hiển thị từ CDN.

Để truy vấn hoặc cập nhật sơ đồ trên máy khác, cài Graphify bằng `uv tool install graphifyy` rồi chạy các lệnh sau ở thư mục gốc dự án. Khi mở dự án trong phiên Codex mới, bạn cũng có thể gọi skill `$graphify` đi kèm.

```powershell
graphify query "How does pixel verification work?"
graphify update .
```

## Đưa mã nguồn lên GitHub

Tạo một kho mã trống trên GitHub và chọn chế độ **Public**. Giải nén ZIP, mở dòng lệnh tại thư mục có `README.md`, rồi thay URL minh họa bằng URL của kho mã bạn vừa tạo. [Hướng dẫn của GitHub](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

```sh
git init -b main
git add .
git commit -m "Add Image to SVG"
git remote add origin https://github.com/TEN-CUA-BAN/TEN-REPO.git
git push -u origin main
```

Giữ hai tệp README và thư mục `examples/` ở thư mục gốc để GitHub hiển thị ảnh và mở đúng các liên kết SVG.
