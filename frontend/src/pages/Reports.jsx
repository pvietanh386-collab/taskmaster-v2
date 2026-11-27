import { useState, useEffect } from 'react';
import { api } from '../api.js';
import { go, fmt } from '../utils.js';
import { Icon, Donut, Progress, Skeleton, Empty, Avatar, useToast } from '../ui.jsx';

export default function Reports() {
  const toast = useToast();
  const [d, setD] = useState(null);
  useEffect(() => { api('/reports').then(setD).catch(e => toast(e.message, 'err')); }, []);

  const head = (
    <div className="page-head">
      <div><h1>Báo cáo</h1><p className="muted">Tổng hợp tiến độ các dự án bạn tham gia · {new Date().toLocaleDateString('vi-VN')}</p></div>
      <button className="btn primary no-print" onClick={() => window.print()}><Icon n="download" size={16} /> In / lưu PDF</button>
    </div>
  );
  if (!d) return <>{head}<Skeleton h={90} n={3} /></>;
  const s = d.summary;
  if (!s.projects) return <>{head}<Empty icon="chart" title="Chưa có dữ liệu" text="Hãy tạo dự án và thêm task để xem báo cáo." /></>;

  const kpis = [
    ['Tổng số task', s.total],
    ['Đã hoàn thành', `${s.done} (${s.pct}%)`],
    ['Đang mở', s.open],
    ['Quá hạn', s.overdue],
    ['Xong đúng hạn', s.onTimeRate === null ? '—' : s.onTimeRate + '%'],
    ['Xử lý trung bình', s.avgDays === null ? '—' : s.avgDays + ' ngày'],
  ];
  const pr = d.priority;

  return (
    <>
      {head}
      <div className="kpis6">{kpis.map(([l, v]) => <div key={l} className="kpi"><small>{l}</small><b className={l === 'Quá hạn' && s.overdue ? 'text-err' : ''}>{v}</b></div>)}</div>

      <section className="panel table-wrap">
        <div className="panel-head pad"><h3>Theo dự án</h3></div>
        <table>
          <thead><tr><th>Dự án</th><th>Hạn nộp</th><th>Task</th><th>Đang làm</th><th>Quá hạn</th><th style={{ minWidth: 160 }}>Hoàn thành</th></tr></thead>
          <tbody>
            {d.projects.map(p => (
              <tr key={p.id} onClick={() => go('/project/' + p.id)}>
                <td><span className="who"><i className="dot" style={{ background: p.color }} /><b>{p.name}</b></span></td>
                <td>{fmt(p.deadline)}</td><td>{p.done}/{p.total}</td><td>{p.doing}</td>
                <td className={p.overdue ? 'text-err' : ''}>{p.overdue}</td>
                <td><div className="row"><Progress value={p.pct} color={p.color} /><b>{p.pct}%</b></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head"><h3>Theo thành viên</h3></div>
          {d.members.map(m => {
            const v = m.assigned ? Math.round((m.done / m.assigned) * 100) : 0;
            return (
              <div key={m.id} className="member-row">
                <Avatar name={m.name} size={30} />
                <div className="grow"><div className="row"><b>{m.name}</b><small className="muted">{m.done}/{m.assigned} task{m.overdue > 0 && <span className="text-err"> · {m.overdue} quá hạn</span>}</small></div><Progress value={v} color="var(--c-green)" /></div>
              </div>
            );
          })}
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Task đang mở theo mức ưu tiên</h3></div>
          <div className="donut-row">
            <Donut size={140} label={s.open} sub="đang mở" data={[
              { value: pr.high, color: 'var(--err)' }, { value: pr.medium, color: 'var(--c-amber)' }, { value: pr.low, color: 'var(--c-green)' }]} />
            <ul className="legend">
              <li><i style={{ background: 'var(--err)' }} />Cao <b>{pr.high}</b></li>
              <li><i style={{ background: 'var(--c-amber)' }} />Trung bình <b>{pr.medium}</b></li>
              <li><i style={{ background: 'var(--c-green)' }} />Thấp <b>{pr.low}</b></li>
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}
