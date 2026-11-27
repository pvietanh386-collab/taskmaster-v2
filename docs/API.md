# Tài liệu API TaskMaster

Mọi đường dẫn bắt đầu bằng `/api`. Trừ đăng ký và đăng nhập, mọi API đều cần header
`Authorization: Bearer <token>`. Lỗi trả về dạng `{ "error": "nội dung lỗi" }`.

| Mã | Ý nghĩa |
|---|---|
| 400 | Dữ liệu gửi lên không hợp lệ |
| 401 | Chưa đăng nhập hoặc token hết hạn |
| 403 | Không có quyền (không thuộc dự án, không phải chủ dự án) |
| 404 | Không tìm thấy |
| 409 | Trùng dữ liệu (email đã đăng ký, đã là thành viên) |
| 429 | Gọi quá nhiều lần (giới hạn đăng nhập, đăng ký) |

## Tài khoản
| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| POST | `/auth/register` | Đăng ký `{name, email, password}` |
| POST | `/auth/login` | Đăng nhập `{email, password}`, trả `{token, user}` |
| PATCH | `/me` | Đổi họ tên `{name}` |
| POST | `/me/password` | Đổi mật khẩu `{current, password}` |

## Tổng quan, báo cáo, việc của tôi
| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| GET | `/dashboard` | Thống kê, hạn gần nhất, hoạt động, xu hướng 14 ngày |
| GET | `/reports` | Báo cáo theo dự án, thành viên, mức ưu tiên, tỷ lệ xong đúng hạn |
| GET | `/my-tasks` | Task được giao cho tôi ở mọi dự án |

## Dự án
| Phương thức | Đường dẫn | Chức năng | Quyền |
|---|---|---|---|
| GET | `/projects` | Danh sách dự án của tôi | Thành viên |
| POST | `/projects` | Tạo dự án `{name, description, deadline, color}` | Bất kỳ |
| GET | `/projects/:id` | Chi tiết: thành viên, task, lịch sử | Thành viên |
| PATCH | `/projects/:id` | Sửa dự án | Chủ dự án |
| DELETE | `/projects/:id` | Xóa dự án (kèm task, bình luận, lịch sử) | Chủ dự án |
| POST | `/projects/:id/members` | Thêm thành viên `{email}` | Chủ dự án |
| DELETE | `/projects/:id/members/:uid` | Xóa thành viên hoặc tự rời dự án | Chủ dự án / chính mình |

## Task, checklist, bình luận
| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| POST | `/projects/:id/tasks` | Tạo task |
| GET | `/tasks/:id` | Chi tiết task kèm checklist, bình luận, thành viên |
| PATCH | `/tasks/:id` | Sửa task (title, description, status, priority, due_date, labels, assignee_id) |
| DELETE | `/tasks/:id` | Xóa task |
| POST | `/tasks/:id/subtasks` | Thêm việc nhỏ `{title}` |
| PATCH | `/subtasks/:id` | Đánh dấu xong hoặc sửa `{done, title}` |
| DELETE | `/subtasks/:id` | Xóa việc nhỏ |
| POST | `/tasks/:id/comments` | Thêm bình luận `{content}` |
| DELETE | `/comments/:id` | Xóa bình luận (của mình, hoặc chủ dự án) |

## Thông báo
| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| GET | `/notifications` | Danh sách và số chưa đọc |
| PATCH | `/notifications/:id/read` | Đánh dấu một thông báo đã đọc |
| POST | `/notifications/read-all` | Đánh dấu tất cả đã đọc |
| DELETE | `/notifications` | Xóa tất cả thông báo |

Thông báo được tạo tự động khi: được giao task, task của mình có bình luận mới, được thêm vào dự án.
