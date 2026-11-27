// Các hàm kiểm tra dữ liệu thuần (không phụ thuộc Express hay Supabase) nên dễ viết test.
export const STATUS = ['todo', 'doing', 'done'];
export const PRIORITY = ['low', 'medium', 'high'];
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const httpError = (status, message) => Object.assign(new Error(message), { status });
export const normalizeEmail = e => String(e || '').trim().toLowerCase();
export const strongPw = p => typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
export const isHexColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
export const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Làm sạch danh sách nhãn: bỏ trống, bỏ trùng, tối đa 8 nhãn, mỗi nhãn tối đa 24 ký tự
export const cleanLabels = arr =>
  (Array.isArray(arr) ? arr : [])
    .map(x => String(x).trim().slice(0, 24))
    .filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i)
    .slice(0, 8);

export function validateRegister(b = {}) {
  const name = String(b.name || '').trim();
  const email = normalizeEmail(b.email);
  const password = String(b.password || '');
  if (name.length < 2) throw httpError(400, 'Họ tên tối thiểu 2 ký tự.');
  if (!EMAIL.test(email)) throw httpError(400, 'Email chưa đúng định dạng.');
  if (!strongPw(password)) throw httpError(400, 'Mật khẩu cần từ 8 ký tự, gồm chữ và số.');
  return { name, email, password };
}

// Phần kiểm tra task không cần truy cập cơ sở dữ liệu. Chỉ trả về các trường có trong `b`.
export function parseTaskFields(b = {}) {
  const o = {};
  if ('title' in b) {
    const t = String(b.title || '').trim();
    if (!t) throw httpError(400, 'Tiêu đề không được để trống.');
    o.title = t.slice(0, 200);
  }
  if ('description' in b) o.description = String(b.description || '').slice(0, 5000);
  if ('status' in b) {
    if (!STATUS.includes(b.status)) throw httpError(400, 'Trạng thái không hợp lệ.');
    o.status = b.status;
  }
  if ('priority' in b) {
    if (!PRIORITY.includes(b.priority)) throw httpError(400, 'Mức ưu tiên không hợp lệ.');
    o.priority = b.priority;
  }
  if ('due_date' in b) {
    if (b.due_date && !isDate(b.due_date)) throw httpError(400, 'Ngày hạn không hợp lệ.');
    o.due_date = b.due_date || null;
  }
  if ('labels' in b) o.labels = cleanLabels(b.labels);
  if ('assignee_id' in b) o.assignee_id = b.assignee_id || null;
  return o;
}
