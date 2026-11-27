-- DÙNG CHO PROJECT SUPABASE MỚI (chưa có bảng nào).
-- Nếu bạn đã chạy schema bản trước, hãy chạy upgrade.sql thay cho file này.
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  created_at timestamptz default now()
);
create table projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  deadline date,
  color text default '#f59e0b',
  owner_id uuid not null references profiles(id),
  created_at timestamptz default now()
);
create table project_members (
  project_id uuid references projects(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text default 'member',
  primary key (project_id, user_id)
);
create table tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  description text default '',
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  due_date date,
  labels text[] default '{}',
  assignee_id uuid references profiles(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  completed_at timestamptz
);
create table subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  title text not null,
  done boolean default false,
  created_at timestamptz default now()
);
create table comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  content text not null,
  created_at timestamptz default now()
);
create table activity_logs (
  id bigint generated always as identity primary key,
  project_id uuid references projects(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  action text not null,
  created_at timestamptz default now()
);
create index on tasks(project_id);
create index on tasks(assignee_id);
create index on subtasks(task_id);
create index on comments(task_id);
create index on activity_logs(project_id, created_at desc);
alter table profiles enable row level security;
alter table projects enable row level security;
alter table project_members enable row level security;
alter table tasks enable row level security;
alter table subtasks enable row level security;
alter table comments enable row level security;
alter table activity_logs enable row level security;

-- Thông báo cho người dùng (được giao task, được bình luận, được thêm vào dự án)
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  type text not null,
  message text not null,
  read boolean default false,
  created_at timestamptz default now()
);
create index on notifications(user_id, read, created_at desc);
alter table notifications enable row level security;
