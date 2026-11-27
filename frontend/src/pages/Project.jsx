import { useState, useEffect, useCallback } from 'react';
import { api } from '../api.js';
import { go, COLS, STATUS, PRI, COLORS, pad, todayStr, ago } from '../utils.js';
import { Icon, Avatar, Modal, Progress, Donut, DueBadge, PriBadge, Skeleton, useToast } from '../ui.jsx';
import TaskModal from './TaskModal.jsx';
import { ProjectCharts } from '../charts.jsx';

function QuickAdd({ onAdd }) {
  const [v, setV] = useState('');
  return (
    <form className="quick" onSubmit={e => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <Icon n="plus" size={16} /><input placeholder="Thêm task, nhấn Enter..." value={v} onChange={e => setV(e.target.value)} />
    </form>
  );
}

function TaskCard({ t, members, onOpen }) {
  const a = members.find(m => m.id === t.assignee_id);
  return (
    <div className="tcard" draggable onDragStart={e => e.dataTransfer.setData('text/plain', t.id)} onClick={() => onOpen(t.id)}>
      {t.labels?.length > 0 && <div className="chips">{t.labels.map(l => <span key={l} className="chip">{l}</span>)}</div>}
      <div className="ttitle">{t.title}</div>
      <div className="tmeta"><PriBadge p={t.priority} /><DueBadge date={t.due_date} status={t.status} /></div>
      <div className="tfoot">
        <span className="muted tcount">
          {t.sub_total > 0 && <><Icon n="check" size={13} /> {t.sub_done}/{t.sub_total}</>}
          {t.comments > 0 && <><Icon n="chat" size={13} /> {t.comments}</>}
        </span>
        {a && <Avatar name={a.name} size={24} />}
      </div>
    </div>
  );
}

function Calendar({ tasks, onOpen }) {
  const [m, setM] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const y = m.getFullYear(), mo = m.getMonth();
  const first = (new Date(y, mo, 1).getDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
  const days = new Date(y, mo + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const key = d => `${y}-${pad(mo + 1)}-${pad(d)}`;
  const today = todayStr();
  return (
    <div className="panel">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => setM(new Date(y, mo - 1, 1))} aria-label="Tháng trước"><Icon n="chevL" /></button>
        <h3>Tháng {mo + 1}, {y}</h3>
        <button className="icon-btn" onClick={() => setM(new Date(y, mo + 1, 1))} aria-label="Tháng sau"><Icon n="chevR" /></button>
      </div>
      <div className="cal">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <div key={d} className="cal-dow">{d}</div>)}
        {cells.map((d, i) => (
          <div key={i} className={'cal-day' + (d && key(d) === today ? ' today' : '') + (d ? '' : ' empty')}>
            {d && <span className="cal-n">{d}</span>}
            {d && tasks.filter(t => t.due_date === key(d)).map(t => (
              <button key={t.id} className={'cal-chip pri-' + t.priority + (t.status === 'done' ? ' done' : '')} onClick={() => onOpen(t.id)} title={t.title}>{t.title}</button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function exportCsv(d) {
  const rows = [['Tiêu đề', 'Trạng thái', 'Ưu tiên', 'Hạn', 'Người phụ trách', 'Nhãn']];
  d.tasks.forEach(t => rows.push([t.title, STATUS[t.status], PRI[t.priority], t.due_date || '',
    (d.members.find(m => m.id === t.assignee_id) || {}).name || '', (t.labels || []).join('; ')]));
  const csv = '\uFEFF' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = d.project.name + '.csv';
  a.click();
}

export default function Project({ id, user }) {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState(() => localStorage.getItem('view') || 'board');
  const [f, setF] = useState({ q: '', a: '', p: '', l: '', od: false });
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(false);
  const [email, setEmail] = useState('');

  const load = useCallback(() => api('/projects/' + id).then(setD).catch(e => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { localStorage.setItem('view', view); }, [view]);

  const run = async (fn, ok) => {
    try { await fn(); await load(); if (ok) toast(ok); } catch (e) { toast(e.message, 'err'); }
  };

  if (err) return <div className="alert err">{err} <button className="link" onClick={() => go('/projects')}>Quay lại</button></div>;
  if (!d) return <><Skeleton h={60} /><Skeleton h={120} /><Skeleton h={300} /></>;

  const { project: p, members, tasks } = d;
  const isOwner = d.role === 'owner';
  const done = tasks.filter(t => t.status === 'done').length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const today = todayStr();
  const overdue = tasks.filter(t => t.status !== 'done' && t.due_date && t.due_date < today).length;
  const labels = [...new Set(tasks.flatMap(t => t.labels || []))];
  const visible = tasks.filter(t =>
    (!f.q || t.title.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.a || (f.a === 'none' ? !t.assignee_id : t.assignee_id === f.a)) &&
    (!f.p || t.priority === f.p) &&
    (!f.l || (t.labels || []).includes(f.l)) &&
    (!f.od || (t.status !== 'done' && t.due_date && t.due_date < today)));
  const nameOf = uid => (members.find(m => m.id === uid) || {}).name;
  const count = s => tasks.filter(t => t.status === s).length;
  const filtering = f.q || f.a || f.p || f.l || f.od;

  const add = (title, status) => run(() => api(`/projects/${id}/tasks`, { method: 'POST', body: { title, status } }));
  const move = (tid, status) => {
    const t = tasks.find(x => x.id === tid);
    if (!t || t.status === status) return;
    setD(prev => ({ ...prev, tasks: prev.tasks.map(x => (x.id === tid ? { ...x, status } : x)) })); // cập nhật ngay cho mượt
    run(() => api('/tasks/' + tid, { method: 'PATCH', body: { status } }));
  };
  const maxLoad = Math.max(1, ...members.map(m => tasks.filter(t => t.assignee_id === m.id && t.status !== 'done').length));

  return (
    <>
      <div className="proj-head" style={{ '--pc': p.color }}>
        <button className="link back" onClick={() => go('/projects')}><Icon n="chevL" size={16} /> Tất cả dự án</button>
        <div className="page-head">
          <div><h1><i className="dot big" style={{ background: p.color }} /> {p.name}</h1><p className="muted">{p.description || 'Chưa có mô tả'}</p></div>
          <div className="head-actions">
            <button className="btn" onClick={() => exportCsv(d)}><Icon n="download" size={16} /> Xuất CSV</button>
            {isOwner && <button className="btn" onClick={() => setEdit(true)}><Icon n="edit" size={16} /> Sửa dự án</button>}
          </div>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi wide"><div className="row"><span>Tiến độ</span><b>{pct}%</b></div><Progress value={pct} color={p.color} /><small className="muted">{done}/{tasks.length} task hoàn thành</small></div>
        <div className="kpi"><small>Hạn nộp</small><b><DueBadge date={p.deadline} status="todo" /></b></div>
        <div className="kpi"><small>Quá hạn</small><b className={overdue ? 'text-err' : ''}>{overdue}</b></div>
        <div className="kpi"><small>Thành viên</small><b>{members.length}</b></div>
      </div>

      <div className="toolbar">
        <div className="seg">
          {[['board', 'board', 'Bảng'], ['list', 'list', 'Danh sách'], ['cal', 'calendar', 'Lịch']].map(([k, ic, label]) => (
            <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}><Icon n={ic} size={15} /> {label}</button>
          ))}
        </div>
        <div className="search"><Icon n="search" size={16} /><input placeholder="Tìm task..." value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
        <select value={f.a} onChange={e => setF({ ...f, a: e.target.value })}>
          <option value="">Mọi người</option><option value="none">Chưa giao</option>
          {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={f.p} onChange={e => setF({ ...f, p: e.target.value })}>
          <option value="">Mọi ưu tiên</option>{Object.entries(PRI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {labels.length > 0 && <select value={f.l} onChange={e => setF({ ...f, l: e.target.value })}><option value="">Mọi nhãn</option>{labels.map(l => <option key={l}>{l}</option>)}</select>}
        <label className="check"><input type="checkbox" checked={f.od} onChange={e => setF({ ...f, od: e.target.checked })} /> Quá hạn</label>
        {filtering && <button className="link" onClick={() => setF({ q: '', a: '', p: '', l: '', od: false })}>Xóa lọc</button>}
      </div>

      {view === 'board' && (
        <div className="board">
          {COLS.map(([st, label]) => (
            <div key={st} className={'col col-' + st} onDragOver={e => e.preventDefault()}
              onDrop={e => { const tid = e.dataTransfer.getData('text/plain'); if (tid) move(tid, st); }}>
              <div className="col-head"><h3>{label}</h3><span className="count">{visible.filter(t => t.status === st).length}</span></div>
              {visible.filter(t => t.status === st).map(t => <TaskCard key={t.id} t={t} members={members} onOpen={setOpen} />)}
              <QuickAdd onAdd={title => add(title, st)} />
            </div>
          ))}
        </div>
      )}

      {view === 'list' && (
        <div className="panel table-wrap">
          <table>
            <thead><tr><th>Task</th><th>Trạng thái</th><th>Ưu tiên</th><th>Hạn</th><th>Phụ trách</th></tr></thead>
            <tbody>
              {visible.map(t => (
                <tr key={t.id} onClick={() => setOpen(t.id)}>
                  <td><b>{t.title}</b>{t.labels?.map(l => <span key={l} className="chip">{l}</span>)}</td>
                  <td onClick={e => e.stopPropagation()}>
                    <select value={t.status} onChange={e => move(t.id, e.target.value)}>{COLS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  </td>
                  <td><PriBadge p={t.priority} /></td>
                  <td><DueBadge date={t.due_date} status={t.status} /></td>
                  <td>{nameOf(t.assignee_id) ? <span className="who"><Avatar name={nameOf(t.assignee_id)} size={22} /> {nameOf(t.assignee_id)}</span> : <span className="muted">Chưa giao</span>}</td>
                </tr>
              ))}
              {!visible.length && <tr><td colSpan={5} className="muted pad">Không có task nào.</td></tr>}
            </tbody>
          </table>
          <QuickAdd onAdd={title => add(title, 'todo')} />
        </div>
      )}

      {view === 'cal' && <Calendar tasks={visible} onOpen={setOpen} />}

      <ProjectCharts tasks={tasks} />

      <div className="grid-3">
        <section className="panel">
          <div className="panel-head"><h3>Thống kê</h3></div>
          <div className="donut-row">
            <Donut size={120} label={tasks.length} sub="task" data={[
              { value: count('todo'), color: 'var(--c-blue)' }, { value: count('doing'), color: 'var(--c-amber)' }, { value: count('done'), color: 'var(--c-green)' }]} />
            <ul className="legend">
              <li><i style={{ background: 'var(--c-blue)' }} />Cần làm <b>{count('todo')}</b></li>
              <li><i style={{ background: 'var(--c-amber)' }} />Đang làm <b>{count('doing')}</b></li>
              <li><i style={{ background: 'var(--c-green)' }} />Hoàn thành <b>{count('done')}</b></li>
            </ul>
          </div>
          <h4>Khối lượng việc đang mở</h4>
          {members.map(m => {
            const n = tasks.filter(t => t.assignee_id === m.id && t.status !== 'done').length;
            return <div key={m.id} className="load"><span>{m.name}</span><Progress value={(n / maxLoad) * 100} color="var(--c-amber)" /><b>{n}</b></div>;
          })}
        </section>

        <section className="panel">
          <div className="panel-head"><h3>Thành viên</h3></div>
          <ul className="people">
            {members.map(m => (
              <li key={m.id}>
                <Avatar name={m.name} size={34} />
                <div className="grow"><b>{m.name}</b><small>{m.email}</small></div>
                {m.role === 'owner' ? <span className="badge">Chủ dự án</span>
                  : isOwner ? <button className="icon-btn danger" title="Xóa khỏi dự án" aria-label="Xóa khỏi dự án"
                      onClick={() => confirm('Xóa ' + m.name + ' khỏi dự án?') && run(() => api(`/projects/${id}/members/${m.id}`, { method: 'DELETE' }), 'Đã xóa thành viên')}><Icon n="trash" size={16} /></button>
                  : m.id === user.id ? <button className="link danger" onClick={() => confirm('Rời khỏi dự án này?') && api(`/projects/${id}/members/${m.id}`, { method: 'DELETE' }).then(() => go('/projects')).catch(e => toast(e.message, 'err'))}>Rời dự án</button> : null}
              </li>
            ))}
          </ul>
          {isOwner && (
            <form className="inline" onSubmit={e => { e.preventDefault(); run(async () => { await api(`/projects/${id}/members`, { method: 'POST', body: { email } }); setEmail(''); }, 'Đã thêm thành viên'); }}>
              <input type="email" placeholder="Email thành viên (đã đăng ký)" value={email} onChange={e => setEmail(e.target.value)} required />
              <button className="btn primary">Thêm</button>
            </form>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h3>Hoạt động</h3></div>
          <ul className="feed">
            {d.logs.map((l, i) => <li key={i}><span className="feed-dot" /><div><b>{l.profiles?.name || 'Ai đó'}</b> {l.action}<em>{ago(l.created_at)}</em></div></li>)}
          </ul>
        </section>
      </div>

      {open && <TaskModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
      {edit && <EditProject p={p} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); toast('Đã lưu dự án'); }} onDeleted={() => { toast('Đã xóa dự án'); go('/projects'); }} />}
    </>
  );
}

function EditProject({ p, onClose, onSaved, onDeleted }) {
  const toast = useToast();
  const [f, setF] = useState({ name: p.name, description: p.description || '', deadline: p.deadline || '', color: p.color || COLORS[0] });
  const save = async e => { e.preventDefault(); try { await api('/projects/' + p.id, { method: 'PATCH', body: f }); onSaved(); } catch (x) { toast(x.message, 'err'); } };
  const del = async () => {
    if (!confirm('Xóa dự án "' + p.name + '"? Toàn bộ task, bình luận và lịch sử sẽ bị xóa vĩnh viễn.')) return;
    try { await api('/projects/' + p.id, { method: 'DELETE' }); onDeleted(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <Modal title="Sửa dự án" onClose={onClose}>
      <form onSubmit={save}>
        <label>Tên dự án</label><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required />
        <label>Mô tả</label><textarea rows={3} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
        <label>Hạn nộp</label><input type="date" value={f.deadline} onChange={e => setF({ ...f, deadline: e.target.value })} />
        <label>Màu dự án</label>
        <div className="swatches">{COLORS.map(c => <button type="button" key={c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} aria-label={c} />)}</div>
        <div className="modal-actions"><button type="button" className="btn danger" onClick={del}><Icon n="trash" size={16} /> Xóa dự án</button><button className="btn primary">Lưu thay đổi</button></div>
      </form>
    </Modal>
  );
}
