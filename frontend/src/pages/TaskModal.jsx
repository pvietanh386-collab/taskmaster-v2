import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { COLS, PRI, ago } from '../utils.js';
import { Icon, Avatar, Modal, Progress, Skeleton, useToast } from '../ui.jsx';

export default function TaskModal({ id, onClose, onChanged }) {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [lab, setLab] = useState('');
  const [sub, setSub] = useState('');
  const [com, setCom] = useState('');
  const me = JSON.parse(localStorage.getItem('user') || '{}');

  const load = () => api('/tasks/' + id).then(x => { setD(x); setTitle(x.task.title); setDesc(x.task.description || ''); })
    .catch(e => { toast(e.message, 'err'); onClose(); });
  const refresh = () => api('/tasks/' + id).then(x => setD(p => ({ ...p, subtasks: x.subtasks, comments: x.comments })));
  useEffect(() => { load(); }, [id]);

  const save = async patch => {
    try {
      await api('/tasks/' + id, { method: 'PATCH', body: patch });
      setD(p => ({ ...p, task: { ...p.task, ...patch } }));
      onChanged();
    } catch (e) { toast(e.message, 'err'); }
  };
  const act = async (fn, after) => { try { await fn(); await refresh(); onChanged(); after && after(); } catch (e) { toast(e.message, 'err'); } };

  if (!d) return <Modal title="Đang tải..." onClose={onClose}><Skeleton h={200} /></Modal>;
  const t = d.task;
  const subDone = d.subtasks.filter(s => s.done).length;
  const subPct = d.subtasks.length ? Math.round((subDone / d.subtasks.length) * 100) : 0;
  const addLabel = () => {
    const v = lab.trim();
    if (v && !(t.labels || []).includes(v)) save({ labels: [...(t.labels || []), v] });
    setLab('');
  };

  return (
    <Modal title={<span className="muted">{d.project?.name}</span>} onClose={onClose} wide>
      <div className="tm">
        <div className="tm-main">
          <input className="tm-title" value={title} onChange={e => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== t.title && save({ title })} />
          <label>Mô tả</label>
          <textarea rows={4} placeholder="Thêm mô tả chi tiết cho task..." value={desc} onChange={e => setDesc(e.target.value)}
            onBlur={() => desc !== (t.description || '') && save({ description: desc })} />

          <div className="sec-head"><label>Việc nhỏ (checklist)</label>{d.subtasks.length > 0 && <small className="muted">{subDone}/{d.subtasks.length}</small>}</div>
          {d.subtasks.length > 0 && <Progress value={subPct} color="var(--c-green)" />}
          <ul className="checklist">
            {d.subtasks.map(s => (
              <li key={s.id} className={s.done ? 'done' : ''}>
                <input type="checkbox" checked={s.done} onChange={e => act(() => api('/subtasks/' + s.id, { method: 'PATCH', body: { done: e.target.checked } }))} />
                <span>{s.title}</span>
                <button className="icon-btn danger" aria-label="Xóa" onClick={() => act(() => api('/subtasks/' + s.id, { method: 'DELETE' }))}><Icon n="x" size={14} /></button>
              </li>
            ))}
          </ul>
          <form className="inline" onSubmit={e => { e.preventDefault(); if (sub.trim()) act(() => api(`/tasks/${id}/subtasks`, { method: 'POST', body: { title: sub } }), () => setSub('')); }}>
            <input placeholder="Thêm việc nhỏ..." value={sub} onChange={e => setSub(e.target.value)} /><button className="btn">Thêm</button>
          </form>

          <div className="sec-head"><label>Bình luận ({d.comments.length})</label></div>
          <ul className="comments">
            {d.comments.map(c => (
              <li key={c.id}>
                <Avatar name={c.user_name || '?'} size={30} />
                <div className="bubble">
                  <div className="row"><b>{c.user_name || 'Ai đó'}</b><small className="muted">{ago(c.created_at)}</small></div>
                  <p>{c.content}</p>
                  {c.user_id === me.id && <button className="link danger" onClick={() => act(() => api('/comments/' + c.id, { method: 'DELETE' }))}>Xóa</button>}
                </div>
              </li>
            ))}
          </ul>
          <form className="comment-form" onSubmit={e => { e.preventDefault(); if (com.trim()) act(() => api(`/tasks/${id}/comments`, { method: 'POST', body: { content: com } }), () => setCom('')); }}>
            <textarea rows={2} placeholder="Viết bình luận..." value={com} onChange={e => setCom(e.target.value)} />
            <button className="btn primary"><Icon n="send" size={16} /> Gửi</button>
          </form>
        </div>

        <aside className="tm-side">
          <label>Trạng thái</label>
          <select value={t.status} onChange={e => save({ status: e.target.value })}>{COLS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label>Ưu tiên</label>
          <select value={t.priority} onChange={e => save({ priority: e.target.value })}>{Object.entries(PRI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label>Hạn hoàn thành</label>
          <input type="date" value={t.due_date || ''} onChange={e => save({ due_date: e.target.value })} />
          <label>Người phụ trách</label>
          <select value={t.assignee_id || ''} onChange={e => save({ assignee_id: e.target.value })}>
            <option value="">Chưa giao</option>{d.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <label>Nhãn</label>
          <div className="chips">{(t.labels || []).map(l => <span key={l} className="chip">{l}<button aria-label="Xóa nhãn" onClick={() => save({ labels: t.labels.filter(x => x !== l) })}>×</button></span>)}</div>
          <input placeholder="Thêm nhãn, nhấn Enter" value={lab} onChange={e => setLab(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addLabel(); } }} />
          <p className="muted small">Tạo {ago(t.created_at)}{t.completed_at ? ' · hoàn thành ' + ago(t.completed_at) : ''}</p>
          <button className="btn danger block" onClick={() => confirm('Xóa task này?') && api('/tasks/' + id, { method: 'DELETE' }).then(() => { toast('Đã xóa task'); onChanged(); onClose(); }).catch(e => toast(e.message, 'err'))}>
            <Icon n="trash" size={16} /> Xóa task
          </button>
        </aside>
      </div>
    </Modal>
  );
}
