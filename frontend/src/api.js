const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  let r;
  try {
    r = await fetch(BASE + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Không kết nối được máy chủ. Nếu dùng Render miễn phí, hãy chờ khoảng 30 giây rồi thử lại.');
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && token) {
    localStorage.removeItem('token'); localStorage.removeItem('user'); location.reload();
  }
  if (!r.ok) throw new Error(d.error || 'Có lỗi xảy ra');
  return d;
}
