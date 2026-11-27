# TaskMaster v2

Hệ thống quản lý tiến độ đồ án và task học tập. React (Vite) + Node.js (Express) + Supabase (PostgreSQL).

## Chức năng
- Tài khoản: đăng ký, đăng nhập, đổi họ tên, đổi mật khẩu
- Tổng quan: thống kê, biểu đồ tiến độ, biểu đồ 14 ngày, hạn gần nhất, việc của tôi, hoạt động gần đây
- Dự án: tạo, sửa, xóa, chọn màu, tìm kiếm, quản lý thành viên (thêm, xóa, rời dự án)
- Task: bảng Kanban kéo thả, danh sách, lịch tháng; thêm nhanh; lọc theo người, ưu tiên, nhãn, quá hạn
- Chi tiết task: mô tả, ưu tiên, hạn, người phụ trách, nhãn, checklist, bình luận
- Biểu đồ dự án: task tạo mới và hoàn thành, burndown
- Thông báo: khi được giao task, có bình luận mới, được thêm vào dự án (có số chưa đọc)
- Báo cáo: theo dự án, thành viên, mức ưu tiên, tỷ lệ xong đúng hạn; in hoặc lưu PDF
- Việc của tôi, xuất CSV, giao diện sáng/tối, thông báo nhanh, lịch sử hoạt động
- Bảo mật: phân quyền theo vai trò, giới hạn số lần đăng nhập, kiểm tra dữ liệu ở máy chủ

## Chạy trên máy
1. Supabase (SQL Editor): chạy `supabase/schema.sql` (project mới) HOẶC `supabase/upgrade.sql` (đã có bảng bản trước).
2. Backend:  `cd backend`  → sao chép `.env.example` thành `.env`, điền khóa → `npm install` → `npm run dev`
3. Frontend: `cd frontend` → sao chép `.env.example` thành `.env` → `npm install` → `npm run dev`
4. Mở http://localhost:5173

## Kiểm thử
`cd backend` rồi `npm test` (10 test kiểm tra dữ liệu và giới hạn tần suất, không cần kết nối mạng).

## Tài liệu
- `docs/API.md`: danh sách API
- `supabase/schema.sql`: 8 bảng (profiles, projects, project_members, tasks, subtasks, comments, activity_logs, notifications)
