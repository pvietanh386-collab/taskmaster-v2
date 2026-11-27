import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { go, ago } from '../utils.js';
import { Icon, Donut, DueBadge, Progress, Skeleton, Empty } from '../ui.jsx';
import { LineChart } from '../charts.jsx';
import { shortDay } from '../utils.js';

function TaskRow({ t }) {
  return (
    <div className="row-item" onClick={() => go('/project/' + t.project_id)}>
      <span className="dot" style={{ background: t.project_color }} />
      <div className="grow"><b>{t.title}</b><small>{t.project_name}</small></div>
      <DueBadge date={t.due_date} status={t.status} />
    </div>
  );
}

export default function Dashboard({ user }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/dashboard').then(setD).catch(e => setErr(e.message)); }, []);

  const hour = new Date().getHours();
  const hello = hour < 11 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const head = (
    <div className="page-head">
      <div><h1>{hello}, {user.name}</h1><p className="muted">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      <button className="btn primary" onClick={() => go('/projects')}><Icon n="plus" size={16} /> Dự án mới</button>
    </div>
  );
  if (err) return <>{head}<div className="alert err">{err}</div></>;
  if (!d) return <>{head}<div className="stats"><Skeleton h={96} n={4} /></div></>;

  const s = d.stats;
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const cards = [
    ['folder', 'Dự án', s.projects, 'var(--c-blue)'],
    ['list', 'Task đang mở', s.todo + s.doing, 'var(--c-amber)'],
    ['user', 'Việc của tôi', s.mine, 'var(--c-violet)'],
    ['alert', 'Quá hạn', s.overdue, 'var(--err)'],
  ];

  if (!s.projects) return <>{head}<Empty icon="folder" title="Chưa có dự án nào" text="Hãy tạo dự án đầu tiên để bắt đầu quản lý task."><button className="btn primary" onClick={() => go('/projects')}>Tạo dự án</button></Empty></>;

  return (
    <>
      {head}
      <div className="stats">
        {cards.map(([ic, label, val, c]) => (
          <div key={label} className="stat">
            <span className="stat-ico" style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}><Icon n={ic} size={20} /></span>
            <div><b>{val}</b><small>{label}</small></div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head"><h3>Tiến độ chung</h3></div>
          <div className="donut-row">
            <Donut size={150} label={pct + '%'} sub="hoàn thành" data={[
              { label: 'Cần làm', value: s.todo, color: 'var(--c-blue)' },
              { label: 'Đang làm', value: s.doing, color: 'var(--c-amber)' },
              { label: 'Hoàn thành', value: s.done, color: 'var(--c-green)' }]} />
            <ul className="legend">
              <li><i style={{ background: 'var(--c-blue)' }} />Cần làm <b>{s.todo}</b></li>
              <li><i style={{ background: 'var(--c-amber)' }} />Đang làm <b>{s.doing}</b></li>
              <li><i style={{ background: 'var(--c-green)' }} />Hoàn thành <b>{s.done}</b></li>
            </ul>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Tiến độ từng dự án</h3><a href="#/projects">Xem tất cả</a></div>
          {d.projects.slice(0, 5).map(p => {
            const v = p.total ? Math.round((p.done / p.total) * 100) : 0;
            return (
              <div key={p.id} className="proj-line" onClick={() => go('/project/' + p.id)}>
                <div className="row"><span><i className="dot" style={{ background: p.color }} /> {p.name}</span><b>{v}%</b></div>
                <Progress value={v} color={p.color} />
              </div>
            );
          })}
        </section>
      </div>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head"><h3>Hạn gần nhất</h3></div>
          {d.upcoming.length ? d.upcoming.map(t => <TaskRow key={t.id} t={t} />) : <p className="muted pad">Không có task nào có hạn.</p>}
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Việc của tôi</h3><a href="#/tasks">Xem tất cả</a></div>
          {d.mine.length ? d.mine.map(t => <TaskRow key={t.id} t={t} />) : <p className="muted pad">Bạn chưa được giao task nào.</p>}
        </section>
      </div>

      {d.trend && (
        <section className="panel">
          <div className="panel-head"><h3>Hoạt động 14 ngày qua</h3></div>
          <LineChart labels={d.trend.days.map(shortDay)} series={[
            { name: 'Tạo mới', color: 'var(--c-blue)', values: d.trend.created },
            { name: 'Hoàn thành', color: 'var(--c-green)', values: d.trend.completed }]} />
        </section>
      )}

      <section className="panel">
        <div className="panel-head"><h3>Hoạt động gần đây</h3></div>
        <ul className="feed">
          {d.activity.map((a, i) => (
            <li key={i}><span className="feed-dot" /><div><b>{a.user_name || 'Ai đó'}</b> {a.action} <small>trong {a.project_name}</small><em>{ago(a.created_at)}</em></div></li>
          ))}
        </ul>
      </section>
    </>
  );
}
