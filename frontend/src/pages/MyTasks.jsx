import { useState, useEffect, useCallback } from 'react';
import { api } from '../api.js';
import { COLS, daysDiff } from '../utils.js';
import { PriBadge, DueBadge, Skeleton, Empty, useToast } from '../ui.jsx';
import TaskModal from './TaskModal.jsx';

const TABS = [['open', 'Đang mở'], ['overdue', 'Quá hạn'], ['week', 'Trong 7 ngày'], ['done', 'Đã xong'], ['all', 'Tất cả']];

export default function MyTasks() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [tab, setTab] = useState('open');
  const [open, setOpen] = useState(null);
  const load = useCallback(() => api('/my-tasks').then(setList).catch(e => toast(e.message, 'err')), []);
  useEffect(() => { load(); }, [load]);

  const rules = {
    open: t => t.status !== 'done',
    overdue: t => t.status !== 'done' && t.due_date && daysDiff(t.due_date) < 0,
    week: t => t.status !== 'done' && t.due_date && daysDiff(t.due_date) >= 0 && daysDiff(t.due_date) <= 7,
    done: t => t.status === 'done',
    all: () => true,
  };
  const shown = (list || []).filter(rules[tab]);
  const setStatus = (t, status) => api('/tasks/' + t.id, { method: 'PATCH', body: { status } }).then(load).catch(e => toast(e.message, 'err'));

  return (
    <>
      <div className="page-head"><div><h1>Việc của tôi</h1><p className="muted">Tất cả task được giao cho bạn ở mọi dự án</p></div></div>
      <div className="seg">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}{list && <span className="count">{list.filter(rules[k]).length}</span>}</button>)}</div>
      {list === null && <Skeleton h={64} n={4} />}
      {list && !shown.length && <Empty icon="check" title="Không có task nào" text="Mục này đang trống." />}
      <div className="panel list-panel">
        {shown.map(t => (
          <div key={t.id} className="row-item big" onClick={() => setOpen(t.id)}>
            <span className="dot" style={{ background: t.project_color }} />
            <div className="grow"><b>{t.title}</b><small>{t.project_name}</small></div>
            <PriBadge p={t.priority} />
            <DueBadge date={t.due_date} status={t.status} />
            <span onClick={e => e.stopPropagation()}>
              <select value={t.status} onChange={e => setStatus(t, e.target.value)}>{COLS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </span>
          </div>
        ))}
      </div>
      {open && <TaskModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </>
  );
}
