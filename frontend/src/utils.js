import { useState, useEffect } from 'react';

export const COLS = [['todo', 'Cần làm'], ['doing', 'Đang làm'], ['done', 'Hoàn thành']];
export const STATUS = Object.fromEntries(COLS);
export const PRI = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
export const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444', '#ec4899', '#14b8a6', '#64748b'];

export const pad = n => String(n).padStart(2, '0');
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const fmt = d => (d ? new Date(d + 'T00:00:00').toLocaleDateString('vi-VN') : '—');
export const fmtTime = s => new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
export const daysDiff = d => Math.round((new Date(d + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5);
export const initials = n => (n || '?').trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase();
export const colorFor = n => { let h = 0; for (const c of (n || '?')) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 60% 45%)`; };
export const ago = s => {
  const m = Math.round((Date.now() - new Date(s)) / 6e4);
  if (m < 1) return 'vừa xong';
  if (m < 60) return m + ' phút trước';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' giờ trước' : Math.round(h / 24) + ' ngày trước';
};

// Bộ định tuyến đơn giản dựa trên phần # của địa chỉ
export function useRoute() {
  const [h, setH] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => setH(location.hash.slice(1) || '/');
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h;
}
export const go = p => { location.hash = p; };

// Danh sách n ngày gần nhất (YYYY-MM-DD, giờ máy), ngày cuối cùng là hôm nay
export const lastDays = n => Array.from({ length: n }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - (n - 1 - i));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
});
export const localDay = iso => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const shortDay = d => d.slice(8) + '/' + d.slice(5, 7);
