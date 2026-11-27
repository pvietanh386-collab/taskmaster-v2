import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { initials, colorFor, daysDiff, fmt, PRI } from './utils.js';

const P = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  check: 'M20 6 9 17l-5-5',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  plus: 'M12 5v14M5 12h14',
  search: 'M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  x: 'M18 6 6 18M6 6l12 12',
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  board: 'M4 4h5v16H4zM15 4h5v9h-5z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 3',
  chevL: 'M15 18l-6-6 6-6',
  chevR: 'M9 18l6-6-6-6',
  send: 'M22 2 11 13M22 2 15 22l-4-9-9-4z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
};

export function Icon({ n, size = 18 }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
  );
}

export function Avatar({ name = '?', size = 28 }) {
  return <span className="avatar" title={name} style={{ width: size, height: size, background: colorFor(name), fontSize: size * 0.38 }}>{initials(name)}</span>;
}
export function AvatarStack({ names = [], max = 4 }) {
  return (
    <span className="avatars">
      {names.slice(0, max).map((n, i) => <Avatar key={i} name={n} size={26} />)}
      {names.length > max && <span className="avatar more" style={{ width: 26, height: 26 }}>+{names.length - max}</span>}
    </span>
  );
}

export function Progress({ value, color }) {
  return <div className="progress"><i style={{ width: value + '%', background: color }} /></div>;
}

export function Donut({ data, size = 150, label, sub }) {
  const r = 52, C = 2 * Math.PI * r, total = data.reduce((s, x) => s + x.value, 0);
  let off = 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} className="donut-bg" />
        {total > 0 && data.map((x, i) => {
          const len = (x.value / total) * C;
          const el = <circle key={i} cx="60" cy="60" r={r} fill="none" style={{ stroke: x.color }} strokeWidth="12"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />;
          off += len;
          return el;
        })}
      </svg>
      <div className="donut-c"><b>{label}</b><span>{sub}</span></div>
    </div>
  );
}

export function DueBadge({ date, status }) {
  if (!date) return <span className="due none">Không hạn</span>;
  if (status === 'done') return <span className="due">{fmt(date)}</span>;
  const n = daysDiff(date);
  if (n < 0) return <span className="due late"><Icon n="alert" size={12} /> Quá hạn {-n} ngày</span>;
  if (n === 0) return <span className="due warn"><Icon n="clock" size={12} /> Hôm nay</span>;
  if (n <= 3) return <span className="due warn"><Icon n="clock" size={12} /> Còn {n} ngày</span>;
  return <span className="due">{fmt(date)}</span>;
}
export const PriBadge = ({ p }) => <span className={'pri pri-' + p}>{PRI[p]}</span>;

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true">
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Đóng"><Icon n="x" /></button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ icon = 'folder', title, text, children }) {
  return <div className="empty"><div className="empty-ico"><Icon n={icon} size={26} /></div><h3>{title}</h3><p>{text}</p>{children}</div>;
}
export const Skeleton = ({ h = 90, n = 1 }) => <>{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" style={{ height: h }} />)}</>;

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const toast = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setList(l => [...l, { id, msg, type }]);
    setTimeout(() => setList(l => l.filter(x => x.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite">{list.map(t => <div key={t.id} className={'toast ' + t.type}>{t.msg}</div>)}</div>
    </ToastCtx.Provider>
  );
}
