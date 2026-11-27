import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { go, COLORS } from '../utils.js';
import { Icon, Modal, AvatarStack, Progress, DueBadge, Skeleton, Empty, useToast } from '../ui.jsx';

export default function Projects() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', description: '', deadline: '', color: COLORS[0] });
  useEffect(() => { api('/projects').then(setList).catch(e => toast(e.message, 'err')); }, []);

  async function create(e) {
    e.preventDefault();
    try {
      const p = await api('/projects', { method: 'POST', body: f });
      toast('Đã tạo dự án');
      go('/project/' + p.id);
    } catch (x) { toast(x.message, 'err'); }
  }

  const shown = (list || []).filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="page-head">
        <div><h1>Dự án</h1><p className="muted">{list ? list.length + ' dự án bạn tham gia' : 'Đang tải...'}</p></div>
        <div className="head-actions">
          <div className="search"><Icon n="search" size={16} /><input placeholder="Tìm dự án..." value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn primary" onClick={() => setOpen(true)}><Icon n="plus" size={16} /> Dự án mới</button>
        </div>
      </div>

      {list === null && <div className="cards"><Skeleton h={190} n={3} /></div>}
      {list && !list.length && <Empty icon="folder" title="Chưa có dự án nào" text="Tạo dự án đầu tiên để bắt đầu."><button className="btn primary" onClick={() => setOpen(true)}>Tạo dự án</button></Empty>}
      <div className="cards">
        {shown.map(p => {
          const v = p.total ? Math.round((p.done / p.total) * 100) : 0;
          return (
            <article key={p.id} className="pcard" onClick={() => go('/project/' + p.id)} style={{ '--pc': p.color }}>
              <div className="pcard-top" />
              <h3>{p.name}</h3>
              <p className="muted clamp">{p.description || 'Không có mô tả'}</p>
              <div className="row"><span className="muted">{p.done}/{p.total} task</span><b>{v}%</b></div>
              <Progress value={v} color={p.color} />
              <div className="row">
                <AvatarStack names={p.members} />
                <span>{p.overdue > 0 ? <span className="due late">{p.overdue} quá hạn</span> : <DueBadge date={p.deadline} status="todo" />}</span>
              </div>
            </article>
          );
        })}
      </div>

      {open && (
        <Modal title="Tạo dự án mới" onClose={() => setOpen(false)}>
          <form onSubmit={create}>
            <label>Tên dự án / đồ án</label>
            <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required autoFocus />
            <label>Mô tả</label>
            <textarea rows={3} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
            <label>Hạn nộp</label>
            <input type="date" value={f.deadline} onChange={e => setF({ ...f, deadline: e.target.value })} />
            <label>Màu dự án</label>
            <div className="swatches">{COLORS.map(c => <button type="button" key={c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} aria-label={c} />)}</div>
            <button className="btn primary block">Tạo dự án</button>
          </form>
        </Modal>
      )}
    </>
  );
}
