# NEU-CodeLens — bản hoàn thiện theo báo cáo v4

## Chạy hệ thống

Yêu cầu: Node.js 20 hoặc 22.

```bash
npm run install-all
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- Giảng viên: `teacher@neu.edu.vn` / `teacher123`
- Sinh viên: `an@neu.edu.vn` / `student123`
- Admin demo: `admin@neu.edu.vn` / mật khẩu trong `ADMIN_SEED_PASSWORD` (mặc định phát triển: `admin123`)

## Logic chấm bài

1. Bài nộp luôn được ghi vào SQLite với trạng thái `pending` trước khi phân tích.
2. Cổng kiểm tra đầu vào xác thực cấu trúc ngôn ngữ, độ đầy đủ và mức liên quan với đề/khái niệm mục tiêu.
3. Code rác, quá ngắn, lạc đề hoặc không biên dịch nhận 0 điểm và phản hồi nguyên nhân; không sinh điểm nền.
4. C++ được biên dịch thật bằng GCC. Test case chỉ chạy khi có sandbox bubblewrap; hệ thống không chạy binary không tin cậy trực tiếp trên host.
5. Code hợp lệ được chấm theo T1 Correctness (40), T2 Code Quality (35), T3 Computational Thinking (25).
6. Khi cấu hình Gemini/OpenAI, T2/T3 dùng LLM-as-a-Judge JSON; khi API lỗi, trường `grader_mode` ghi rõ fallback.
5. Điểm không dùng số ngẫu nhiên. Hồ sơ năng lực dùng lần nộp mới nhất của mỗi bài và cập nhật điểm mạnh, phần cần cải thiện, misconception, xu hướng và rủi ro.

## Những phần đã đồng bộ với báo cáo

- Xác thực JWT, phân quyền giảng viên/sinh viên.
- Quản lý lớp, ghi danh, bài tập và trạng thái mở/đóng.
- Nộp nhiều lần, lưu lịch sử, polling kết quả phân tích.
- Rubric ba tầng và phản hồi theo khái niệm.
- Hồ sơ năng lực động, radar, phân loại advanced/on-track/at-risk/ai-warning.
- Dashboard giảng viên, thống kê lớp, heatmap và EWS.
- Random Forest EWS đã huấn luyện trên 373 mẫu CSEDM S19; metadata CV AUC được lưu cùng model và API trả rõ model mode.
- EWMA mastery với alpha cấu hình được; risk score kết hợp điểm, tiến độ, xu hướng và áp lực số lần nộp.
- Vai trò admin và API/UI quản trị tài khoản.
- Phân quyền sở hữu lớp trên mọi API nhạy cảm.
- Hỏi đáp AI theo đúng bài tập và lần nộp của sinh viên, không dùng project mẫu.
- Kết quả phân tích hiển thị toàn chiều rộng phía dưới form nộp bài.

## Kiểm thử đã thực hiện

- `npm run build`: thành công.
- Kiểm tra cú pháp các service/route backend: thành công.
- Test bộ chấm: văn bản rác = 0; C++ lạc đề = 0; lời giải đúng cấu trúc được chấm T1–T3.
- Test API thật: đăng nhập → nộp → phân tích nền → lấy kết quả → kiểm tra lịch sử lưu SQLite: thành công.

## Không được hiểu sai thành kết quả nghiên cứu chính thức

Model CSEDM là baseline được tích hợp kỹ thuật. Các chỉ số Cohen’s Kappa/Pearson/Mann–Whitney chỉ được công bố sau khi nhập dữ liệu chấm thật của con người và LLM. Hệ thống không tự tạo dữ liệu 80 sinh viên để giả làm thực nghiệm; seed chỉ cung cấp chương trình 15 tuần và 4 hồ sơ minh họa.
