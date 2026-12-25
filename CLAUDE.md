@AGENTS.md

# Dự án: Check Nghị định 30

App Next.js kiểm tra thể thức văn bản hành chính (hỗ trợ **Công văn, Quyết
định, Nghị quyết, Chỉ thị, Báo cáo, Tờ trình, Thông báo, Công điện, Giấy
mời, Giấy giới thiệu**) theo Nghị định 30/2020/NĐ-CP, Phụ lục I. Người dùng upload
file `.docx`, hệ thống phân tích font, cỡ chữ, lề trang, quốc hiệu/tiêu ngữ,
số ký hiệu, ngày tháng, nơi nhận... và trả báo cáo Đạt/Không đạt/Cần kiểm
tra cho từng tiêu chí, kèm highlight trực tiếp trên nội dung văn bản gốc.

Tính năng: kiểm tra 1 file (trang chủ), kiểm tra hàng loạt (`/batch`), lịch
sử kiểm tra cho người đã đăng nhập (`/history`), chia sẻ kết quả qua link
công khai hết hạn sau 90 ngày (`/share/[id]`), xuất báo cáo PDF (in trình
duyệt), và xem văn bản gốc kèm highlight đúng đoạn gây lỗi.

## Stack
- Next.js 16 (App Router) + TypeScript + Tailwind v4
- Auth + Firestore: Firebase (project `checknd30`) — client SDK ở
  `src/lib/firebase/client.ts`, admin SDK (server-only) ở
  `src/lib/firebase/admin.ts`
- Deploy: Vercel (project `check-nd-30`), tự deploy khi push lên GitHub
- Toast: `sonner`

## Nhánh git
`main` và `claude/app-check-nghi-dinh-30-ulpmts` luôn fast-forward giống hệt
nhau. Sau mỗi commit trên nhánh làm việc: `git checkout main && git merge
<nhánh làm việc> --ff-only && git push origin main`, rồi quay lại nhánh làm
việc. Push cả 2 nhánh mỗi lần.

## File chính
- `src/lib/docx/parseDocx.ts` — parser `.docx` (fast-xml-parser)
- `src/lib/checkers/common.ts` — các tiêu chí dùng chung mọi loại văn bản
  (`buildCommonRules`) + helper (normalize, findMinimalRunWindow...)
- `src/lib/checkers/congvan.ts`, `quyetdinh.ts`, `nghiquyet.ts`, `chithi.ts`,
  `baocao.ts`, `totrinh.ts`, `thongbao.ts`, `congdien.ts`, `giaymoi.ts`,
  `giaygioithieu.ts` — rule engine riêng từng loại văn bản (gọi
  `buildCommonRules` rồi thêm/loại trừ tiêu chí đặc thù); `api/check/route.ts`
  dispatch qua map `CHECKERS: Record<DocType, ...>`
- `src/lib/checkers/docTypeLabels.ts` — nhãn hiển thị loại văn bản dùng
  chung cho mọi trang (dropdown, history, share...)
- `src/components/ReportCard.tsx` — card kết quả dùng chung (summary, filter,
  danh sách tiêu chí, nút Tải PDF/Chia sẻ, click 1 tiêu chí để highlight)
- `src/components/DocumentPreview.tsx` — panel xem văn bản gốc, highlight
  đoạn văn theo tiêu chí đang chọn (`evidenceParagraphIndexes`)
- `src/components/UploadChecker.tsx` — UI upload 1 file + dropdown loại văn
  bản + kết quả + toast
- `src/components/BatchChecker.tsx` — UI kiểm tra hàng loạt (`/batch`)
- `src/components/TopBar.tsx` — thanh bar ngang trên cùng
- `src/app/api/check/route.ts` — API nhận file, verify Firebase ID token,
  trả kèm `paragraphs` (text thuần) để FE highlight
- `src/app/api/share/route.ts` — tạo bản ghi `shared_reports` (hết hạn 90
  ngày), yêu cầu đăng nhập
- `src/app/history/page.tsx`, `src/app/share/[id]/page.tsx` — trang lịch sử
  (owner-only) và trang xem kết quả chia sẻ (public, đọc qua admin SDK)

## Quyết định/bug quan trọng đã sửa — đừng làm lại hoặc sửa ngược
1. `parseDocx.ts` dùng `preserveOrder: true` để giữ **đúng thứ tự thật**
   trong tài liệu (bảng xen kẽ đoạn văn — quốc hiệu/tiêu ngữ thường nằm
   trong bảng 2 cột đầu văn bản). Chỉ 1 danh sách `paragraphs` duy nhất,
   không tách `allParagraphs` nữa. Có đệ quy vào `w:sdt/w:sdtContent`
   (content control) để không bỏ sót bảng bị bọc trong đó.
   `trimValues: false` + `parseTagValue: false` — fast-xml-parser mặc định
   tự suy luận kiểu dữ liệu (text thuần số như "6" → number) và trim
   khoảng trắng, làm mất nội dung/dính chữ giữa các run nếu không tắt.
2. Font: phải resolve **named style** (`w:pStyle`, kể cả kế thừa qua
   `w:basedOn`); nếu đoạn không khai báo `pStyle` thì fallback về style
   mặc định (`w:type="paragraph" w:default="1"`) **trước khi** fallback
   về `docDefaults` — không nhảy thẳng qua docDefaults.
3. "Trích yếu" (dòng bắt đầu "V/v"/"Về việc") và khối "Nơi nhận" (nhãn +
   danh sách) có cỡ chữ **nhỏ hơn** nội dung chính theo đúng Phụ lục I
   (12-13pt và 11pt) — đã loại khỏi check "cỡ chữ nội dung 13-14pt" chung.
4. "Địa danh, ngày tháng": chỉ thiếu **số ngày** → `warning` (không phải
   fail) vì nhiều văn bản để trống chờ ký số tự điền ngày. Thiếu
   tháng/năm vẫn `fail`.
5. `firebase-admin` phải **pin ở bản 12.7.0** — bản 14.x lỗi
   `ERR_REQUIRE_ESM` khi deploy serverless trên Vercel.
6. Next.js 16 đổi `middleware.ts` → `proxy.ts` (xem AGENTS.md). Dự án hiện
   **không có** file proxy (đã gỡ cùng lúc bỏ Supabase trước đó).
7. Trước khi test lại bằng `npm run start`, luôn kill sạch tiến trình cũ
   (`pkill -9 -f "next-server"; pkill -9 -f "next start"`) — tiến trình
   cũ dễ bị bỏ sót, khiến test chạy nhầm code cũ.
8. `firestore.indexes.json` có composite index `checks` (userId + createdAt)
   cho trang `/history` — nhớ `firebase deploy --only firestore:indexes`
   sau khi đổi file này (sandbox dev không có quyền deploy Firebase).
9. Trang `/share/[id]` đọc Firestore qua admin SDK **phải** bọc try/catch
   (xem `fetchSharedReport`) — nếu thiếu biến môi trường
   `FIREBASE_PROJECT_ID`/`FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`
   (VD môi trường dev không có) sẽ throw và crash cả trang thay vì hiện
   thông báo lỗi gọn gàng.
10. Test UI trong sandbox không có Firebase thật: tạo tạm `.env.local` với
    giá trị `NEXT_PUBLIC_FIREBASE_*` giả (không phải key thật) để tránh lỗi
    `auth/invalid-api-key` chặn render, rồi **xoá ngay** sau khi test xong —
    không bao giờ commit file này.
11. `buildCommonRules(doc, extraBodyFontExclusions)` ở `common.ts` dùng
    chung cho mọi loại văn bản; tham số thứ 2 là tập chỉ số đoạn văn cần
    loại khỏi check "cỡ chữ nội dung 13-14pt" (VD trích yếu "V/v..." của
    Công văn — Quyết định không cần loại gì vì tên loại văn bản + trích yếu
    của Quyết định cùng cỡ chữ với nội dung chính).
12. Mỗi `RuleResult` có `evidenceParagraphIndexes?: number[]` để
    `DocumentPreview` biết highlight đúng đoạn nào; chỉ set khi rule gắn với
    (các) đoạn văn cụ thể, bỏ trống với rule ở mức tài liệu (khổ giấy, lề).
13. Giao diện theo phong cách **chuyên nghiệp, tối giản** (không dùng
    gradient trang trí/hiệu ứng nổi bật): 1 màu nhấn xanh dương duy nhất
    (`--accent`), nền trắng/xám nhạt, card viền mảnh `rounded-lg` gần như
    không đổ bóng, nút bấm phẳng (accent đặc hoặc outline, không gradient/
    không hover lift). Badge trạng thái (Đạt/Không đạt/pill điểm số) vẫn
    giữ `rounded-full` vì là thành phần chức năng, không phải trang trí.
    Card tiêu chí có tint nền nhạt theo màu trạng thái
    (`STATUS_META.bgTintClass` ở `ReportCard.tsx`) để dễ quét mắt. Card tóm
    tắt kết quả dùng `flex-col sm:flex-row` để không vỡ chữ ở mobile.
14. Khối dropzone upload (`UploadChecker.tsx`, `BatchChecker.tsx`) lấy cảm
    hứng từ smallpdf.com/pdf-converter: nền `bg-[var(--accent)]` đặc (xanh
    dương, không dùng đỏ như smallpdf), viền dashed trắng lồng bên trong
    (`absolute inset-3 border-2 border-dashed border-white/30`), icon trong
    khung tròn trắng mờ, nút "Chọn file" nền trắng chữ accent. Trang chủ có
    thêm danh sách tin cậy (dấu check xanh lá, 3 cột) và panel "Cách hoạt
    động" (4 bước đánh số, nền `--accent-soft`, viền trái `border-l-4
    border-[var(--accent)]`) ngay dưới dropzone — đây là 2 section mới,
    không phải phần của `ReportCard`.
15. Dropdown "Loại văn bản" (`UploadChecker.tsx`, `BatchChecker.tsx`) **bắt
    buộc chọn** — state khởi tạo `docType: DocType | "" = ""`, option đầu
    là placeholder `value=""` disabled. Hàm `validateDocType()` chặn ở mọi
    điểm vào (click dropzone, click nút "Chọn file", kéo-thả file, nút
    "Sửa xong, kiểm tra lại"): nếu chưa chọn thì KHÔNG mở file picker /
    KHÔNG xử lý file, viền dropdown chuyển đỏ (`border-red-500`) + hiện
    dòng chữ đỏ dưới dropdown + toast lỗi. Lỗi tự xoá khi người dùng chọn
    lại giá trị hợp lệ.
16. 8 loại văn bản bổ sung (Nghị quyết, Chỉ thị, Báo cáo, Tờ trình, Thông
    báo, Công điện, Giấy mời, Giấy giới thiệu) dùng chung 2 helper mới ở
    `common.ts`: `buildTenLoaiVanBanRule(doc, tenLoaiStripped, tenLoaiDisplay)`
    kiểm tra dòng tên loại in hoa/đậm/canh giữa (Phụ lục I Mục II.5b - không
    cần loại khỏi check cỡ chữ 13-14, giống Quyết định), và
    `buildKinhGuiRule(doc)` kiểm tra "Kính gửi" + "Nơi nhận: Như trên" (Mục
    II.9b) **chỉ** dùng cho Tờ trình/Báo cáo (ở mức `warning` vì không phải
    Tờ trình/Báo cáo nào cũng gửi cấp trên). Nghị quyết (cá biệt) thêm check
    "Điều 1, Điều 2..." giống Quyết định (duplicate logic, không refactor
    chung với `quyetdinh.ts` để tránh động vào file đã chạy ổn định). Chỉ
    thị/Báo cáo/Tờ trình/Thông báo/Công điện/Giấy mời/Giấy giới thiệu KHÔNG
    bắt buộc cấu trúc "Điều" (Phụ lục I Mục II.6.c: bố cục phần/chương/mục/
    điều là tuỳ chọn theo tên loại, không áp đặt cho mọi loại). `DOC_TYPE_OPTIONS`
    dùng chung nên dropdown ở `UploadChecker.tsx`/`BatchChecker.tsx` tự động
    có đủ 10 loại, không cần sửa UI dropdown. `api/check/route.ts` dispatch
    qua `CHECKERS: Record<DocType, (doc) => CheckReport>`.
17. Đối chiếu lịch sử: `api/check/route.ts` tra Firestore (trước khi ghi bản
    ghi mới) lần kiểm tra gần nhất **cùng `userId` + `fileName`**, trả về
    `previousCheck: PreviousCheckSummary | null` kèm response - cần composite
    index `checks` (userId + fileName + createdAt) trong
    `firestore.indexes.json` (nhớ deploy lại). `UploadChecker.tsx` so khớp
    từng tiêu chí theo `id` (ổn định trong cùng loại văn bản) để đếm số lỗi
    đã sửa/mới phát sinh, hiện banner ngay trên `ReportCard` (chỉ áp dụng
    trang chủ, kiểm tra 1 file - không áp dụng cho `/batch`). Chỉ hiện với
    người dùng đã đăng nhập (ẩn danh không có lịch sử nên `previousCheck`
    luôn `null`).
18. Panel "Xem văn bản gốc" (`DocumentPreview.tsx`, dùng trong
    `UploadChecker.tsx`) gộp nút toggle + nội dung thành **1 card thống
    nhất** (`rounded-xl border` bọc ngoài, header là nút bấm full-width, nội
    dung cuộn nằm trong `border-t`) thay vì nút nổi phía trên 1 box riêng.
    Nội dung cuộn dùng `bg-[var(--background)]` (khác tông với
    `bg-[var(--card)]` của header) để tạo cảm giác "trũng xuống" như
    textarea/code viewport. Thanh cuộn dùng class `.custom-scrollbar`
    (`globals.css`, biến `--scrollbar-thumb`) - mảnh, bo tròn, chuyển màu
    accent khi hover, thay thanh cuộn mặc định của trình duyệt. Lưu ý:
    Chromium chạy trong sandbox dev (Xvfb, không có GTK theme chuẩn) có
    thể hiển thị thanh cuộn gốc hệ điều hành thay vì áp dụng đúng CSS này
    khi test bằng Playwright - đã xác nhận qua `getComputedStyle` rằng CSS
    `scrollbar-width`/`scrollbar-color` được áp dụng đúng, đây chỉ là giới
    hạn hiển thị của môi trường test, trình duyệt thật (Chrome/Edge/Firefox
    trên Windows/Mac) sẽ hiển thị đúng như thiết kế. Header của panel (nút
    toggle) dùng nền `bg-[var(--accent-soft)]` + viền `border-[var(--accent)]/25`
    + icon/chevron màu `text-[var(--accent)]` để "nổi bật" tách biệt hẳn khỏi
    nền trang xung quanh (khác với các card trung tính khác) - vì đây là khối
    nút bấm mở/đóng quan trọng cần thu hút sự chú ý, không phải nội dung tĩnh.
19. `BatchChecker.tsx` (`/batch`): KHÔNG còn 1 dropdown "Loại văn bản" áp dụng
    chung cho cả batch (giới hạn cũ - một batch không thể trộn nhiều loại văn
    bản khác nhau). Mỗi `BatchItem` có `docType: DocType | ""` riêng; file vừa
    thêm vào list ở trạng thái `docType: ""` và KHÔNG tự động kiểm tra - mỗi
    dòng file có dropdown riêng, chọn xong mới gọi `checkOne(item, docType)`
    cho đúng file đó (`setItemDocType`). Có thêm thanh "Đặt loại văn bản cho N
    file chưa chọn" (tint `--accent-soft`, chỉ hiện khi còn file chưa chọn
    loại) để gán nhanh 1 loại cho tất cả file còn trống cùng lúc
    (`applyDocTypeToAll`, chạy qua `runWithConcurrency` như cũ) - dùng khi cả
    batch cùng 1 loại, không bắt buộc chọn từng file một. Có thể đổi lại loại
    của 1 file đã kiểm tra xong (dropdown không bị khoá sau khi `status ===
    "done"`, chỉ khoá khi đang `"checking"`) để kiểm tra lại nếu chọn nhầm.
    Vì `<select>` không được lồng trong `<button>` (HTML không hợp lệ), đã
    tách khối mỗi dòng file từ 1 `<button>` bao ngoài thành `<div>` + vùng tên
    file bấm để mở rộng + nút chevron riêng để thu gọn/mở rộng.

## Lưu ý bảo mật
KHÔNG BAO GIỜ ghi API key, service-account private key, token hay email
người dùng vào file trong repo (kể cả file này). Dùng `.env.local` (đã
gitignore, xem `.env.local.example`) và Vercel Environment Variables.
