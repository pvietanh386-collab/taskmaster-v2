import { useState } from 'react';
import { lastDays, localDay, shortDay } from './utils.js';

// Biểu đồ đường vẽ bằng SVG, không cần thư viện ngoài.
// series: [{ name, color, values, area }]   labels: nhãn trục ngang
export function LineChart({ labels, series, height = 190 }) {
  const [hover, setHover] = useState(null);
  const W = 560, H = height, pl = 30, pr = 12, pt = 14, pb = 26;
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const top = Math.max(4, Math.ceil(max / 4) * 4); // đỉnh trục dọc, chia hết cho 4
  const x = i => pl + (labels.length < 2 ? 0 : (i * (W - pl - pr)) / (labels.length - 1));
  const y = v => pt + (1 - v / top) * (H - pt - pb);
  const ticks = [0, 1, 2, 3, 4].map(i => (top * i) / 4);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Biểu đồ đường">
        {ticks.map(t => (
          <g key={t}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={pl - 6} y={y(t) + 4} textAnchor="end" className="chart-txt">{t}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % 2 === 0 || labels.length < 8) && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="chart-txt">{l}</text>
        ))}
        {series.map(s => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
          return (
            <g key={s.name}>
              {s.area && <polygon points={`${x(0)},${y(0)} ${pts} ${x(labels.length - 1)},${y(0)}`} style={{ fill: s.color }} opacity=".14" />}
              <polyline points={pts} fill="none" style={{ stroke: s.color }} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 3} style={{ fill: s.color }} />)}
            </g>
          );
        })}
        {labels.map((l, i) => (
          <rect key={i} x={x(i) - 14} y={pt} width="28" height={H - pt - pb} fill="transparent"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
        ))}
      </svg>
      <div className="chart-legend">
        {series.map(s => <span key={s.name}><i style={{ background: s.color }} />{s.name}{hover !== null && <b> {s.values[hover]}</b>}</span>)}
        {hover !== null && <em>{labels[hover]}</em>}
      </div>
    </div>
  );
}

// Hai biểu đồ cho một dự án: tạo mới/hoàn thành mỗi ngày và burndown (số task còn lại)
export function ProjectCharts({ tasks, days = 14 }) {
  const list = lastDays(days);
  const labels = list.map(shortDay);
  const created = list.map(d => tasks.filter(t => localDay(t.created_at) === d).length);
  const completed = list.map(d => tasks.filter(t => t.completed_at && localDay(t.completed_at) === d).length);
  // Còn lại tại ngày d = số task đã tạo đến ngày d mà chưa hoàn thành đến ngày d
  const remaining = list.map(d => tasks.filter(t => localDay(t.created_at) <= d && !(t.completed_at && localDay(t.completed_at) <= d)).length);

  return (
    <div className="grid-2 charts">
      <section className="panel">
        <div className="panel-head"><h3>Task tạo mới và hoàn thành ({days} ngày)</h3></div>
        <LineChart labels={labels} series={[
          { name: 'Tạo mới', color: 'var(--c-blue)', values: created },
          { name: 'Hoàn thành', color: 'var(--c-green)', values: completed }]} />
      </section>
      <section className="panel">
        <div className="panel-head"><h3>Burndown: task còn lại</h3></div>
        <LineChart labels={labels} series={[{ name: 'Còn lại', color: 'var(--c-amber)', values: remaining, area: true }]} />
      </section>
    </div>
  );
}
