import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { httpError, normalizeEmail, strongPw, isHexColor, validateRegister, parseTaskFields } from './lib/validate.js';
import { rateLimit } from './lib/rateLimit.js';

const { SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_ANON_KEY, CLIENT_URL = 'http://localhost:5173', PORT = 4000 } = process.env;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, opts);      // quyền cao, chỉ dùng ở server
const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opts); // dùng để kiểm tra mật khẩu

const app = express();
app.use(cors({ origin: CLIENT_URL.split(',').map(s => s.trim()) }));
app.set('trust proxy', 1); // đứng sau Render nên cần để lấy đúng IP người dùng
app.use(express.json());
app.use((req, res, next) => { // ghi log mỗi yêu cầu
  const t = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - t}ms)`));
  next();
});
const authLimit = rateLimit({ max: 30 }); // tối đa 30 lần đăng nhập/đăng ký mỗi 15 phút cho mỗi IP

const LABEL = { todo: 'Cần làm', doing: 'Đang làm', done: 'Hoàn thành' };
const todayVN = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const vnDay = iso => new Date(new Date(iso).getTime() + 7 * 36e5).toISOString().slice(0, 10);

// Số task tạo mới / hoàn thành trong n ngày gần nhất (giờ Việt Nam)
function trendOf(tasks, n = 14) {
  const days = Array.from({ length: n }, (_, i) => new Date(Date.now() + 7 * 36e5 - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
  return {
    days,
    created: days.map(d => tasks.filter(t => t.created_at && vnDay(t.created_at) === d).length),
    completed: days.map(d => tasks.filter(t => t.completed_at && vnDay(t.completed_at) === d).length),
  };
}

const err = httpError;
// Bọc hàm async: lỗi được trả về dạng JSON, không làm sập server
const h = fn => (req, res) => fn(req, res).catch(e => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.message || 'Lỗi máy chủ' });
});

// ---------- Middleware & tiện ích ----------
async function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Chưa đăng nhập' });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn' });
  req.user = data.user;
  next();
}
async function member(projectId, userId) {
  const { data } = await db.from('project_members').select('role')
    .eq('project_id', projectId).eq('user_id', userId).maybeSingle();
  return data;
}
async function mustBeMember(projectId, userId) {
  const m = await member(projectId, userId);
  if (!m) throw err(403, 'Bạn không thuộc dự án này.');
  return m;
}
async function mustBeOwner(projectId, userId) {
  const m = await mustBeMember(projectId, userId);
  if (m.role !== 'owner') throw err(403, 'Chỉ chủ dự án mới thực hiện được thao tác này.');
}
async function taskCtx(taskId, userId) {
  const { data: t } = await db.from('tasks').select('*').eq('id', taskId).maybeSingle();
  if (!t) throw err(404, 'Không tìm thấy task.');
  return { t, m: await mustBeMember(t.project_id, userId) };
}
const log = (project_id, user_id, action) => db.from('activity_logs').insert({ project_id, user_id, action });
const nameOf = async id => (await db.from('profiles').select('name').eq('id', id).maybeSingle()).data?.name || '';
const actor = req => req.user.user_metadata?.name || req.user.email;
// Tạo thông báo cho người khác (không tự thông báo cho chính mình)
const notify = (user_id, actor_id, o) => (user_id && user_id !== actor_id ? db.from('notifications').insert({ user_id, ...o }) : null);

// Làm sạch dữ liệu task từ client (phần kiểm tra thuần nằm ở lib/validate.js)
async function cleanTask(b, projectId) {
  const o = parseTaskFields(b);
  if (o.assignee_id && !(await member(projectId, o.assignee_id))) throw err(400, 'Người phụ trách phải là thành viên dự án.');
  return o;
}

app.get('/', (req, res) => res.json({ ok: true, name: 'TaskMaster API', version: 2 }));

// ================= TÀI KHOẢN =================
app.post('/api/auth/register', authLimit, h(async (req, res) => {
  const { name, email, password } = validateRegister(req.body);
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (error) throw err(409, /already|registered/i.test(error.message) ? 'Email này đã được đăng ký.' : error.message);
  const { error: e2 } = await db.from('profiles').insert({ id: data.user.id, name, email });
  if (e2) throw e2;
  res.json({ ok: true });
}));

app.post('/api/auth/login', authLimit, h(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { data, error } = await authClient.auth.signInWithPassword({ email, password: String(req.body.password || '') });
  if (error) throw err(401, 'Email hoặc mật khẩu không đúng.');
  const { data: user } = await db.from('profiles').select('id,name,email').eq('id', data.user.id).single();
  res.json({ token: data.session.access_token, user });
}));

app.patch('/api/me', auth, h(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) throw err(400, 'Họ tên tối thiểu 2 ký tự.');
  await db.from('profiles').update({ name }).eq('id', req.user.id);
  await db.auth.admin.updateUserById(req.user.id, { user_metadata: { name } });
  res.json({ id: req.user.id, name, email: req.user.email });
}));

app.post('/api/me/password', auth, h(async (req, res) => {
  const { current = '', password = '' } = req.body;
  if (!strongPw(String(password))) throw err(400, 'Mật khẩu mới cần từ 8 ký tự, gồm chữ và số.');
  const { error: e1 } = await authClient.auth.signInWithPassword({ email: req.user.email, password: String(current) });
  if (e1) throw err(400, 'Mật khẩu hiện tại không đúng.');
  const { error } = await db.auth.admin.updateUserById(req.user.id, { password: String(password) });
  if (error) throw err(400, error.message);
  res.json({ ok: true });
}));

// ================= TỔNG QUAN =================
app.get('/api/dashboard', auth, h(async (req, res) => {
  const uid = req.user.id, today = todayVN();
  const { data: ms } = await db.from('project_members').select('projects(id,name,color)').eq('user_id', uid);
  const projects = (ms || []).map(m => m.projects).filter(Boolean);
  const ids = projects.map(p => p.id);
  if (!ids.length) return res.json({ stats: { projects: 0, total: 0, todo: 0, doing: 0, done: 0, overdue: 0, mine: 0 }, upcoming: [], mine: [], activity: [], projects: [] });
  const [ts, ac] = await Promise.all([
    db.from('tasks').select('id,project_id,title,status,priority,due_date,assignee_id,created_at,completed_at').in('project_id', ids),
    db.from('activity_logs').select('action,created_at,project_id,profiles(name)').in('project_id', ids)
      .order('created_at', { ascending: false }).limit(10),
  ]);
  const tasks = ts.data || [];
  const byId = Object.fromEntries(projects.map(p => [p.id, p]));
  const open = tasks.filter(t => t.status !== 'done');
  const deco = t => ({ ...t, project_name: byId[t.project_id]?.name, project_color: byId[t.project_id]?.color });
  const byDue = (a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999');
  const cnt = s => tasks.filter(t => t.status === s).length;
  res.json({
    trend: trendOf(tasks),
    stats: {
      projects: projects.length, total: tasks.length, todo: cnt('todo'), doing: cnt('doing'), done: cnt('done'),
      overdue: open.filter(t => t.due_date && t.due_date < today).length,
      mine: open.filter(t => t.assignee_id === uid).length,
    },
    upcoming: open.filter(t => t.due_date).sort(byDue).slice(0, 6).map(deco),
    mine: open.filter(t => t.assignee_id === uid).sort(byDue).slice(0, 6).map(deco),
    activity: (ac.data || []).map(a => ({
      action: a.action, created_at: a.created_at, user_name: a.profiles?.name,
      project_id: a.project_id, project_name: byId[a.project_id]?.name,
    })),
    projects: projects.map(p => {
      const t = tasks.filter(x => x.project_id === p.id);
      return { ...p, total: t.length, done: t.filter(x => x.status === 'done').length };
    }),
  });
}));

// ================= VIỆC CỦA TÔI =================
app.get('/api/my-tasks', auth, h(async (req, res) => {
  const { data, error } = await db.from('tasks').select('*, projects(name,color)')
    .eq('assignee_id', req.user.id).order('due_date', { ascending: true, nullsFirst: false }).limit(300);
  if (error) throw error;
  res.json((data || []).map(({ projects: p, ...t }) => ({ ...t, project_name: p?.name, project_color: p?.color })));
}));

// ================= DỰ ÁN =================
app.get('/api/projects', auth, h(async (req, res) => {
  const { data: ms, error } = await db.from('project_members').select('role, projects(*)').eq('user_id', req.user.id);
  if (error) throw error;
  const list = ms.filter(m => m.projects);
  const ids = list.map(m => m.projects.id);
  if (!ids.length) return res.json([]);
  const [ts, mm] = await Promise.all([
    db.from('tasks').select('project_id,status,due_date').in('project_id', ids),
    db.from('project_members').select('project_id, profiles(name)').in('project_id', ids),
  ]);
  const now = todayVN();
  res.json(list.map(m => {
    const t = (ts.data || []).filter(x => x.project_id === m.projects.id);
    return {
      ...m.projects, role: m.role, total: t.length,
      done: t.filter(x => x.status === 'done').length,
      overdue: t.filter(x => x.status !== 'done' && x.due_date && x.due_date < now).length,
      members: (mm.data || []).filter(x => x.project_id === m.projects.id).map(x => x.profiles?.name).filter(Boolean),
    };
  }));
}));

app.post('/api/projects', auth, h(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw err(400, 'Nhập tên dự án.');
  const color = isHexColor(req.body.color) ? req.body.color : '#f59e0b';
  const { data, error } = await db.from('projects').insert({
    name: name.slice(0, 120), description: String(req.body.description || '').slice(0, 1000),
    deadline: req.body.deadline || null, color, owner_id: req.user.id,
  }).select().single();
  if (error) throw error;
  await db.from('project_members').insert({ project_id: data.id, user_id: req.user.id, role: 'owner' });
  await log(data.id, req.user.id, 'tạo dự án');
  res.json(data);
}));

app.get('/api/projects/:id', auth, h(async (req, res) => {
  const id = req.params.id;
  const m = await mustBeMember(id, req.user.id);
  const [p, mem, t, l] = await Promise.all([
    db.from('projects').select('*').eq('id', id).single(),
    db.from('project_members').select('role, profiles(id,name,email)').eq('project_id', id),
    db.from('tasks').select('*').eq('project_id', id).order('created_at'),
    db.from('activity_logs').select('action,created_at,profiles(name)').eq('project_id', id)
      .order('created_at', { ascending: false }).limit(20),
  ]);
  const tasks = t.data || [], tids = tasks.map(x => x.id);
  const [subs, coms] = tids.length
    ? await Promise.all([db.from('subtasks').select('task_id,done').in('task_id', tids), db.from('comments').select('task_id').in('task_id', tids)])
    : [{ data: [] }, { data: [] }];
  res.json({
    project: p.data, role: m.role, logs: l.data || [],
    members: (mem.data || []).map(x => ({ ...x.profiles, role: x.role })),
    tasks: tasks.map(x => {
      const s = (subs.data || []).filter(y => y.task_id === x.id);
      return { ...x, sub_total: s.length, sub_done: s.filter(y => y.done).length, comments: (coms.data || []).filter(y => y.task_id === x.id).length };
    }),
  });
}));

app.patch('/api/projects/:id', auth, h(async (req, res) => {
  await mustBeOwner(req.params.id, req.user.id);
  const b = req.body, o = {};
  if ('name' in b) { const n = String(b.name || '').trim(); if (!n) throw err(400, 'Tên dự án không được để trống.'); o.name = n.slice(0, 120); }
  if ('description' in b) o.description = String(b.description || '').slice(0, 1000);
  if ('deadline' in b) o.deadline = b.deadline || null;
  if ('color' in b && isHexColor(b.color)) o.color = b.color;
  await db.from('projects').update(o).eq('id', req.params.id);
  await log(req.params.id, req.user.id, 'cập nhật thông tin dự án');
  res.json({ ok: true });
}));

app.delete('/api/projects/:id', auth, h(async (req, res) => {
  await mustBeOwner(req.params.id, req.user.id);
  await db.from('projects').delete().eq('id', req.params.id); // xóa luôn task, thành viên, lịch sử (cascade)
  res.json({ ok: true });
}));

// ---------- Thành viên ----------
app.post('/api/projects/:id/members', auth, h(async (req, res) => {
  await mustBeOwner(req.params.id, req.user.id);
  const email = String(req.body.email || '').trim().toLowerCase();
  const { data: u } = await db.from('profiles').select('id,name').eq('email', email).maybeSingle();
  if (!u) throw err(404, 'Không tìm thấy người dùng với email này (họ cần đăng ký trước).');
  const { error } = await db.from('project_members').insert({ project_id: req.params.id, user_id: u.id });
  if (error) throw err(409, 'Người này đã là thành viên.');
  await log(req.params.id, req.user.id, 'thêm thành viên ' + u.name);
  const { data: pr } = await db.from('projects').select('name').eq('id', req.params.id).single();
  await notify(u.id, req.user.id, { project_id: req.params.id, type: 'member_added', message: actor(req) + ' thêm bạn vào dự án "' + (pr?.name || '') + '"' });
  res.json({ ok: true });
}));

app.delete('/api/projects/:id/members/:uid', auth, h(async (req, res) => {
  const { id, uid } = req.params;
  const m = await mustBeMember(id, req.user.id);
  const self = uid === req.user.id;
  if (!self && m.role !== 'owner') throw err(403, 'Chỉ chủ dự án mới xóa được thành viên.');
  const target = await member(id, uid);
  if (!target) throw err(404, 'Người này không thuộc dự án.');
  if (target.role === 'owner') throw err(400, 'Chủ dự án không thể rời hoặc bị xóa.');
  const nm = await nameOf(uid);
  await db.from('project_members').delete().eq('project_id', id).eq('user_id', uid);
  await db.from('tasks').update({ assignee_id: null }).eq('project_id', id).eq('assignee_id', uid);
  await log(id, req.user.id, self ? 'rời dự án' : 'xóa thành viên ' + nm);
  res.json({ ok: true });
}));

// ================= TASK =================
app.post('/api/projects/:id/tasks', auth, h(async (req, res) => {
  await mustBeMember(req.params.id, req.user.id);
  const o = await cleanTask(req.body, req.params.id);
  if (!o.title) throw err(400, 'Nhập tiêu đề task.');
  o.project_id = req.params.id; o.created_by = req.user.id;
  if (o.status === 'done') o.completed_at = new Date().toISOString();
  const { data, error } = await db.from('tasks').insert(o).select().single();
  if (error) throw error;
  await log(req.params.id, req.user.id, 'thêm task "' + o.title + '"');
  await notify(o.assignee_id, req.user.id, { project_id: req.params.id, task_id: data.id, type: 'assigned', message: actor(req) + ' giao cho bạn task "' + o.title + '"' });
  res.json(data);
}));

app.get('/api/tasks/:id', auth, h(async (req, res) => {
  const { t } = await taskCtx(req.params.id, req.user.id);
  const [subs, coms, mem, proj] = await Promise.all([
    db.from('subtasks').select('*').eq('task_id', t.id).order('created_at'),
    db.from('comments').select('id,content,created_at,user_id,profiles(name)').eq('task_id', t.id).order('created_at'),
    db.from('project_members').select('role, profiles(id,name,email)').eq('project_id', t.project_id),
    db.from('projects').select('id,name,color').eq('id', t.project_id).single(),
  ]);
  res.json({
    task: t, project: proj.data, subtasks: subs.data || [],
    comments: (coms.data || []).map(c => ({ ...c, user_name: c.profiles?.name })),
    members: (mem.data || []).map(x => ({ ...x.profiles, role: x.role })),
  });
}));

app.patch('/api/tasks/:id', auth, h(async (req, res) => {
  const { t } = await taskCtx(req.params.id, req.user.id);
  const o = await cleanTask(req.body, t.project_id);
  if (!Object.keys(o).length) return res.json({ ok: true });
  if (o.status && o.status !== t.status) o.completed_at = o.status === 'done' ? new Date().toISOString() : null;
  o.updated_at = new Date().toISOString();
  const { error } = await db.from('tasks').update(o).eq('id', t.id);
  if (error) throw error;
  if (o.status && o.status !== t.status) await log(t.project_id, req.user.id, 'chuyển "' + t.title + '" sang ' + LABEL[o.status]);
  if ('assignee_id' in o && o.assignee_id !== t.assignee_id) {
    await log(t.project_id, req.user.id, o.assignee_id ? 'giao "' + t.title + '" cho ' + await nameOf(o.assignee_id) : 'bỏ người phụ trách "' + t.title + '"');
    await notify(o.assignee_id, req.user.id, { project_id: t.project_id, task_id: t.id, type: 'assigned', message: actor(req) + ' giao cho bạn task "' + t.title + '"' });
  }
  res.json({ ok: true });
}));

app.delete('/api/tasks/:id', auth, h(async (req, res) => {
  const { t } = await taskCtx(req.params.id, req.user.id);
  await db.from('tasks').delete().eq('id', t.id);
  await log(t.project_id, req.user.id, 'xóa task "' + t.title + '"');
  res.json({ ok: true });
}));

// ---------- Checklist ----------
app.post('/api/tasks/:id/subtasks', auth, h(async (req, res) => {
  await taskCtx(req.params.id, req.user.id);
  const title = String(req.body.title || '').trim().slice(0, 200);
  if (!title) throw err(400, 'Nhập nội dung việc nhỏ.');
  const { data, error } = await db.from('subtasks').insert({ task_id: req.params.id, title }).select().single();
  if (error) throw error;
  res.json(data);
}));
async function subCtx(id, userId) {
  const { data: s } = await db.from('subtasks').select('*').eq('id', id).maybeSingle();
  if (!s) throw err(404, 'Không tìm thấy mục này.');
  await taskCtx(s.task_id, userId);
  return s;
}
app.patch('/api/subtasks/:id', auth, h(async (req, res) => {
  await subCtx(req.params.id, req.user.id);
  const o = {};
  if ('done' in req.body) o.done = !!req.body.done;
  if ('title' in req.body && String(req.body.title).trim()) o.title = String(req.body.title).trim().slice(0, 200);
  await db.from('subtasks').update(o).eq('id', req.params.id);
  res.json({ ok: true });
}));
app.delete('/api/subtasks/:id', auth, h(async (req, res) => {
  await subCtx(req.params.id, req.user.id);
  await db.from('subtasks').delete().eq('id', req.params.id);
  res.json({ ok: true });
}));

// ---------- Bình luận ----------
app.post('/api/tasks/:id/comments', auth, h(async (req, res) => {
  const { t } = await taskCtx(req.params.id, req.user.id);
  const content = String(req.body.content || '').trim().slice(0, 2000);
  if (!content) throw err(400, 'Nhập nội dung bình luận.');
  const { data, error } = await db.from('comments').insert({ task_id: t.id, user_id: req.user.id, content }).select().single();
  if (error) throw error;
  await log(t.project_id, req.user.id, 'bình luận ở "' + t.title + '"');
  for (const uid of new Set([t.assignee_id, t.created_by].filter(Boolean)))
    await notify(uid, req.user.id, { project_id: t.project_id, task_id: t.id, type: 'comment', message: actor(req) + ' bình luận ở "' + t.title + '"' });
  res.json(data);
}));
app.delete('/api/comments/:id', auth, h(async (req, res) => {
  const { data: c } = await db.from('comments').select('*').eq('id', req.params.id).maybeSingle();
  if (!c) throw err(404, 'Không tìm thấy bình luận.');
  const { m } = await taskCtx(c.task_id, req.user.id);
  if (c.user_id !== req.user.id && m.role !== 'owner') throw err(403, 'Bạn chỉ xóa được bình luận của mình.');
  await db.from('comments').delete().eq('id', c.id);
  res.json({ ok: true });
}));

// ================= THÔNG BÁO =================
app.get('/api/notifications', auth, h(async (req, res) => {
  const { data, error } = await db.from('notifications').select('*').eq('user_id', req.user.id)
    .order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  res.json({ items: data || [], unread: (data || []).filter(n => !n.read).length });
}));
app.post('/api/notifications/read-all', auth, h(async (req, res) => {
  await db.from('notifications').update({ read: true }).eq('user_id', req.user.id).eq('read', false);
  res.json({ ok: true });
}));
app.patch('/api/notifications/:id/read', auth, h(async (req, res) => {
  await db.from('notifications').update({ read: true }).eq('id', req.params.id).eq('user_id', req.user.id);
  res.json({ ok: true });
}));
app.delete('/api/notifications', auth, h(async (req, res) => {
  await db.from('notifications').delete().eq('user_id', req.user.id);
  res.json({ ok: true });
}));

// ================= BÁO CÁO =================
app.get('/api/reports', auth, h(async (req, res) => {
  const today = todayVN();
  const { data: ms } = await db.from('project_members').select('projects(id,name,color,deadline)').eq('user_id', req.user.id);
  const projects = (ms || []).map(m => m.projects).filter(Boolean);
  const ids = projects.map(p => p.id);
  if (!ids.length) return res.json({ summary: { projects: 0, total: 0, done: 0, open: 0, overdue: 0, pct: 0, onTimeRate: null, avgDays: null }, projects: [], members: [], priority: { low: 0, medium: 0, high: 0 } });
  const [ts, mm] = await Promise.all([
    db.from('tasks').select('id,project_id,status,priority,due_date,assignee_id,created_at,completed_at').in('project_id', ids),
    db.from('project_members').select('project_id, profiles(id,name)').in('project_id', ids),
  ]);
  const tasks = ts.data || [];
  const isOver = t => t.status !== 'done' && t.due_date && t.due_date < today;
  const done = tasks.filter(t => t.status === 'done');
  const timed = done.filter(t => t.due_date && t.completed_at);
  const spans = done.filter(t => t.completed_at).map(t => (new Date(t.completed_at) - new Date(t.created_at)) / 864e5);
  const round1 = n => Math.round(n * 10) / 10;
  const people = new Map();
  (mm.data || []).forEach(x => x.profiles && people.set(x.profiles.id, x.profiles.name));
  const open = tasks.filter(t => t.status !== 'done');
  res.json({
    summary: {
      projects: projects.length, total: tasks.length, done: done.length, open: open.length,
      overdue: tasks.filter(isOver).length, pct: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
      onTimeRate: timed.length ? Math.round((timed.filter(t => vnDay(t.completed_at) <= t.due_date).length / timed.length) * 100) : null,
      avgDays: spans.length ? round1(spans.reduce((a, b) => a + b, 0) / spans.length) : null,
    },
    projects: projects.map(p => {
      const t = tasks.filter(x => x.project_id === p.id), d = t.filter(x => x.status === 'done').length;
      return { ...p, total: t.length, done: d, doing: t.filter(x => x.status === 'doing').length, overdue: t.filter(isOver).length, pct: t.length ? Math.round((d / t.length) * 100) : 0 };
    }),
    members: [...people].map(([id, name]) => {
      const a = tasks.filter(t => t.assignee_id === id);
      return { id, name, assigned: a.length, done: a.filter(t => t.status === 'done').length, overdue: a.filter(isOver).length };
    }).sort((a, b) => b.assigned - a.assigned),
    priority: { low: open.filter(t => t.priority === 'low').length, medium: open.filter(t => t.priority === 'medium').length, high: open.filter(t => t.priority === 'high').length },
  });
}));

app.listen(PORT, () => console.log('API chạy tại http://localhost:' + PORT));
