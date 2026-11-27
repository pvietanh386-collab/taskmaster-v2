import { useState, useEffect, useCallback } from 'react';
import { api } from '../api.js';
import { go, ago } from '../utils.js';
import { Icon, Skeleton, Empty, useToast } from '../ui.jsx';

const ICON = { assigned: 'user', comment: 'chat', member_added: 'folder' };

export default function Notifications({ onChange }) {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('all');

  const load = useCallback(() => api('/notifications')
    .then(x => { setD(x); if (onChange) onChange(); })
    .catch(e => toast(e.message, 'err')), []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    try { await fn(); await load(); if (ok) toast(ok); } catch (e) { toast(e.message, 'err'); }
  };
  const openItem = n => {
    api(`/notifications/${n.id}/read`, { method: 'PATCH' }).then(load).catch(() => {});
    if (n.project_id) go('/project/' + n.project_id);
  };

  const items = d ? d.items.filter(n => tab === 'all' || !n.read) : [];
  return (
    <>
      <div className="page-head">
        <div><h1>Thông báo</h1><p className="muted">{d ? (d.unread ? d.unread + ' thông báo chưa đọc' : 'Bạn đã đọc hết thông báo') : 'Đang tải...'}</p></div>
        <div className="head-actions">
          <button className="btn" disabled={!d || !d.unread} onClick={() => act(() => api('/notifications/read-all', { method: 'POST' }), 'Đã đánh dấu đã đọc')}><Icon n="check" size={16} /> Đọc tất cả</button>
          <button className="btn danger" disabled={!d || !d.items.length} onClick={() => confirm('Xóa toàn bộ thông báo?') && act(() => api('/notifications', { method: 'DELETE' }), 'Đã xóa thông báo')}><Icon n="trash" size={16} /> Xóa hết</button>
        </div>
      </div>
      <div className="seg">
        <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>Tất cả</button>
        <button className={tab === 'unread' ? 'on' : ''} onClick={() => setTab('unread')}>Chưa đọc{d && d.unread > 0 && <span className="count">{d.unread}</span>}</button>
      </div>
      {!d && <Skeleton h={64} n={4} />}
      {d && !items.length && <Empty icon="bell" title="Chưa có thông báo" text="Khi có người giao task, bình luận hoặc thêm bạn vào dự án, thông báo sẽ hiện ở đây." />}
      {items.length > 0 && (
        <div className="panel list-panel">
          {items.map(n => (
            <div key={n.id} className={'notif' + (n.read ? '' : ' unread')} onClick={() => openItem(n)}>
              <span className="notif-ico"><Icon n={ICON[n.type] || 'bell'} size={18} /></span>
              <div className="grow"><p>{n.message}</p><small className="muted">{ago(n.created_at)}</small></div>
              {!n.read && <i className="unread-dot" aria-label="Chưa đọc" />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
