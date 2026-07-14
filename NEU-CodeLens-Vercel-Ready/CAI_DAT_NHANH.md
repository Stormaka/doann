# Cài đặt nhanh NEU-CodeLens

## 1. Thu hồi khóa đã gửi trong hội thoại

Mở Google AI Studio > API Keys, xóa khóa cũ và tạo một khóa Gemini mới.

## 2. Nhập khóa mới an toàn

Windows PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\setup-gemini.ps1
```

Linux/macOS:

```bash
chmod +x setup-gemini.sh
./setup-gemini.sh
```

Script tạo `backend/.env`. Khóa không được ghi vào source, `.env.example` hoặc file ZIP.

## 3. Chạy backend

```bash
cd backend
npm install
npm run dev
```

## 4. Chạy frontend trong terminal khác

```bash
cd frontend
npm install
npm run dev
```

Mở địa chỉ Vite in ra trên terminal. Khi chưa có Judge0, Test Runner dùng chế độ biên dịch C++ (`compile-only`); Gemini vẫn có thể chấm rubric và trả phản hồi.
