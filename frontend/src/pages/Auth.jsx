import { useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../ui.jsx';

const strength = v => {
  let s = 0;
  if (v.length >= 8) s++;
  if (v.length >= 12) s++;
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
  if (/\d/.test(v)) s++;
  if (/[^A-Za-z0-9]/.test(v)) s++;
  return Math.min(s, 4);
};

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ t: '', ok: false });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const s = strength(f.password);

  async function submit(e) {
    e.preventDefault();
    setMsg({ t: '' }); setBusy(true);
    try {
      if (mode === 'register') {
        await api('/auth/register', { method: 'POST', body: f });
        setMode('login'); setF({ ...f, password: '' });
        setMsg({ t: 'Đăng ký thành công. Hãy đăng nhập.', ok: true });
      } else {
        const d = await api('/auth/login', { method: 'POST', body: { email: f.email, password: f.password } });
        localStorage.setItem('token', d.token);
        localStorage.setItem('user', JSON.stringify(d.user));
        onLogin(d.user);
      }
    } catch (err) { setMsg({ t: err.message }); }
    setBusy(false);
  }

  return (
    <div className="auth">
      <div className="radar" aria-hidden="true" />
      <form className="auth-card" onSubmit={submit}>
        <div className="mark"><Icon n="send" size={24} /></div>
        <div className="status"><span className="dot" />Hệ thống trực tuyến</div>
        <h1>TaskMaster</h1>
        <p className="muted">Quản lý tiến độ đồ án và task học tập</p>
        <div className="seg wide">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Đăng nhập</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Đăng ký</button>
        </div>
        {msg.t && <div className={'alert ' + (msg.ok ? 'ok' : 'err')}>{msg.t}</div>}
        {mode === 'register' && (<><label>Họ và tên</label><input value={f.name} onChange={set('name')} required minLength={2} /></>)}
        <label>Email</label>
        <input type="email" value={f.email} onChange={set('email')} required autoComplete="username" />
        <label>Mật khẩu</label>
        <div className="pw">
          <input type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} required minLength={8}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          <button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Ẩn' : 'Hiện'}</button>
        </div>
        {mode === 'register' && (
          <>
            <div className="meter"><i style={{ width: s * 25 + '%', background: s < 2 ? 'var(--err)' : s < 3 ? 'var(--warn)' : 'var(--ok)' }} /></div>
            <p className="muted">{f.password ? ['Rất yếu', 'Yếu', 'Trung bình', 'Khá mạnh', 'Mạnh'][s] : 'Ít nhất 8 ký tự, gồm chữ và số.'}</p>
          </>
        )}
        <button className="btn primary block" disabled={busy}>{busy ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
      </form>
    </div>
  );
}
