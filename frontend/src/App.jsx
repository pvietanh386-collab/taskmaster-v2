import { useState, useEffect, useCallback } from 'react';
import { api } from './api.js';
import { Icon, Avatar, ToastProvider } from './ui.jsx';
import { useRoute, go } from './utils.js';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Projects from './pages/Projects.jsx';
import Project from './pages/Project.jsx';
import MyTasks from './pages/MyTasks.jsx';
import Notifications from './pages/Notifications.jsx';
import Reports from './pages/Reports.jsx';
import Profile from './pages/Profile.jsx';

const NAV = [
  ['', 'Tổng quan', 'home'], ['projects', 'Dự án', 'folder'], ['tasks', 'Việc của tôi', 'check'],
  ['notifications', 'Thông báo', 'bell'], ['reports', 'Báo cáo', 'chart'], ['profile', 'Hồ sơ', 'user'],
];

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } });
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'auto');
  const [unread, setUnread] = useState(0);
  const route = useRoute();
  const [, seg, arg] = route.split('/');
  const loggedIn = !!user && !!localStorage.getItem('token');

  useEffect(() => {
    const r = document.documentElement;
    theme === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Cập nhật số thông báo chưa đọc: khi chuyển trang và mỗi 30 giây
  const refreshUnread = useCallback(() => {
    if (!localStorage.getItem('token')) return;
    api('/notifications').then(d => setUnread(d.unread)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!loggedIn) return;
    refreshUnread();
    const t = setInterval(refreshUnread, 30000);
    return () => clearInterval(t);
  }, [loggedIn, route, refreshUnread]);

  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setUnread(0); go('/'); };
  const saveUser = u => { setUser(u); localStorage.setItem('user', JSON.stringify(u)); };

  if (!loggedIn) return <ToastProvider><Auth onLogin={setUser} /></ToastProvider>;

  let page;
  if (seg === 'project' && arg) page = <Project key={arg} id={arg} user={user} />;
  else if (seg === 'projects') page = <Projects />;
  else if (seg === 'tasks') page = <MyTasks />;
  else if (seg === 'notifications') page = <Notifications onChange={refreshUnread} />;
  else if (seg === 'reports') page = <Reports />;
  else if (seg === 'profile') page = <Profile user={user} onUser={saveUser} />;
  else page = <Dashboard user={user} />;

  const active = seg === 'project' ? 'projects' : seg || '';
  return (
    <ToastProvider>
      <div className="shell">
        <aside className="side">
          <div className="brand" onClick={() => go('/')}><span className="brand-mark"><Icon n="send" size={18} /></span>TaskMaster</div>
          <nav>
            {NAV.map(([p, label, ic]) => (
              <a key={p} href={'#/' + p} className={active === p ? 'active' : ''}>
                <Icon n={ic} /><span>{label}</span>
                {p === 'notifications' && unread > 0 && <b className="nav-badge">{unread > 99 ? '99+' : unread}</b>}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            <button className="icon-btn" onClick={() => setTheme(dark ? 'light' : 'dark')} title="Đổi giao diện sáng/tối" aria-label="Đổi giao diện sáng/tối">
              <Icon n={dark ? 'sun' : 'moon'} />
            </button>
            <div className="userbox" onClick={() => go('/profile')}><Avatar name={user.name} size={32} /><div><b>{user.name}</b><small>{user.email}</small></div></div>
            <button className="icon-btn" onClick={logout} title="Đăng xuất" aria-label="Đăng xuất"><Icon n="logout" /></button>
          </div>
        </aside>
        <main className="content">{page}</main>
      </div>
    </ToastProvider>
  );
}
