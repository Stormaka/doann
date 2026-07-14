# Trạng thái triển khai thực tế

| Hạng mục | Trạng thái | Bằng chứng triển khai |
|---|---|---|
| JWT, bcrypt, admin/teacher/student | Hoàn thành | `routes/auth.js`, `routes/admin.js`, `AdminDashboard.tsx` |
| Phân quyền theo sở hữu/ghi danh | Hoàn thành | `middleware/accessControl.js` được áp dụng cho classroom, assignment, submission, profile, EWS và chat |
| Nộp nhiều lần, pending, polling, lịch sử | Hoàn thành | `routes/submissions.js` |
| Chặn code rác/lạc đề | Hoàn thành | validation gate trả 0 và lý do |
| Biên dịch C++ thật | Hoàn thành | GCC C++17, compiler error trả 0 |
| Chạy test thật | Hoàn thành có điều kiện triển khai | Judge0 production hoặc bubblewrap local; tuyệt đối không chạy binary trực tiếp trên host |
| LLM-as-a-Judge | Hoàn thành có cấu hình | Gemini/OpenAI JSON judge; `grader_mode` cho biết provider/fallback |
| Chat bài tập bằng LLM | Hoàn thành có cấu hình | API chat dùng đúng assignment + latest submission; Socratic fallback khi chưa có khóa |
| Mastery | Hoàn thành | EWMA alpha mặc định 0.35, lưu theo concept |
| EWS Random Forest | Hoàn thành | Model RF huấn luyện trên 373 mẫu CSEDM S19; CV AUC và dataset metadata đi cùng dự đoán |
| 15 tuần/15 bài | Hoàn thành về chương trình | Seed 15 bài có độ khó tăng dần; bài 7–15 có test case |
| 80 sinh viên thực nghiệm | Chưa thể tự sinh | Phải thu thập người tham gia thật; không dùng dữ liệu giả để tuyên bố kết quả nghiên cứu |
| Kappa/Pearson/Human–LLM | Hoàn thành bằng dữ liệu thứ cấp | JorGPT: 3.041 câu trả lời thật, 79 sinh viên, teacher + multi-LLM grades, CC BY 4.0 |
| AI-code detection | Cảnh báo heuristic | Giao diện không được diễn giải như bằng chứng gian lận; cần giảng viên xác minh |
| Database | Khớp báo cáo v4 | Báo cáo v4 chỉ định SQLite (`node:sqlite`); không tuyên bố đang dùng Supabase/PostgreSQL |

## Nguyên tắc hiển thị

- `grader_mode=compiler-gate`: code không biên dịch.
- `grader_mode=gemini:*` hoặc `openai:*`: LLM thật đã chấm.
- `grader_mode=deterministic-rubric`: chưa cấu hình provider, dùng rubric xác định.
- `grader_mode=fallback:*`: provider lỗi, hệ thống đã chuyển sang rubric và lưu nguyên nhân.
- EWS trả `model.mode=random-forest` khi Python/model khả dụng, ngược lại là `threshold-fallback`.
