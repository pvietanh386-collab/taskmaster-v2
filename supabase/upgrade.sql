-- DÙNG KHI BẠN ĐÃ CHẠY schema.sql CỦA BẢN TRƯỚC. Dữ liệu cũ được giữ nguyên.
alter table projects add column if not exists color text default '#f59e0b';
alter table tasks add column if not exists labels text[] default '{}';
alter table tasks add column if not exists updated_at timestamptz default now();
alter table tasks add column if not exists completed_at timestamptz;

create table if not exists subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  title text not null,
  done boolean default false,
  created_at timestamptz default now()
);
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  content text not null,
  created_at timestamptz default now()
);
create index if not exists tasks_project_idx on tasks(project_id);
create index if not exists tasks_assignee_idx on tasks(assignee_id);
create index if not exists subtasks_task_idx on subtasks(task_id);
create index if not exists comments_task_idx on comments(task_id);
create index if not exists logs_project_idx on activity_logs(project_id, created_at desc);
alter table subtasks enable row level security;
alter table comments enable row level security;
-- Task cũ đã hoàn thành: gán ngày hoàn thành để thống kê
update tasks set completed_at = created_at where status = 'done' and completed_at is null;

-- Thông báo cho người dùng (được giao task, được bình luận, được thêm vào dự án)
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  type text not null,
  message text not null,
  read boolean default false,
  created_at timestamptz default now()
);
create index if not exists notif_user_idx on notifications(user_id, read, created_at desc);
alter table notifications enable row level security;
