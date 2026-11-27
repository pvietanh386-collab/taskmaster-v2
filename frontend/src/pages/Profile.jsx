import { useState } from 'react';
import { api } from '../api.js';
import { Avatar, useToast } from '../ui.jsx';

export default function Profile({ user, onUser }) {
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: '', password: '', again: '' });

  async function saveName(e) {
    e.preventDefault();
    try { const u = await api('/me', { method: 'PATCH', body: { name } }); onUser({ ...user, ...u }); toast('Đã cập nhật họ tên'); }
    catch (x) { toast(x.message, 'err'); }
  }
  async function savePw(e) {
    e.preventDefault();
    if (pw.password !== pw.again) return toast('Hai mật khẩu mới chưa khớp.', 'err');
    try { await api('/me/password', { method: 'POST', body: pw }); setPw({ current: '', password: '', again: '' }); toast('Đã đổi mật khẩu'); }
    catch (x) { toast(x.message, 'err'); }
  }

  return (
    <>
      <div className="page-head"><div><h1>Hồ sơ</h1><p className="muted">Quản lý thông tin tài khoản</p></div></div>
      <div className="grid-2">
        <section className="panel">
          <div className="profile-top"><Avatar name={user.name} size={64} /><div><h3>{user.name}</h3><p className="muted">{user.email}</p></div></div>
          <form onSubmit={saveName}>
            <label>Họ và tên</label><input value={name} onChange={e => setName(e.target.value)} required minLength={2} />
            <label>Email</label><input value={user.email} disabled />
            <button className="btn primary">Lưu họ tên</button>
          </form>
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Đổi mật khẩu</h3></div>
          <form onSubmit={savePw}>
            <label>Mật khẩu hiện tại</label><input type="password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" />
            <label>Mật khẩu mới</label><input type="password" value={pw.password} onChange={e => setPw({ ...pw, password: e.target.value })} required minLength={8} autoComplete="new-password" />
            <label>Nhập lại mật khẩu mới</label><input type="password" value={pw.again} onChange={e => setPw({ ...pw, again: e.target.value })} required minLength={8} autoComplete="new-password" />
            <p className="muted small">Ít nhất 8 ký tự, gồm chữ và số.</p>
            <button className="btn primary">Đổi mật khẩu</button>
          </form>
        </section>
      </div>
    </>
  );
}
