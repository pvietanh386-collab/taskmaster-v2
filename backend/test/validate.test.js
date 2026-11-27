// Chạy bằng: npm test   (dùng bộ test có sẵn của Node.js, không cần cài thêm gì)
import test from 'node:test';
import assert from 'node:assert/strict';
import { strongPw, isHexColor, isDate, cleanLabels, validateRegister, parseTaskFields, normalizeEmail } from '../lib/validate.js';
import { rateLimit } from '../lib/rateLimit.js';

test('strongPw: yêu cầu từ 8 ký tự, có chữ và số', () => {
  assert.equal(strongPw('abc12345'), true);
  assert.equal(strongPw('abcdefgh'), false);
  assert.equal(strongPw('12345678'), false);
  assert.equal(strongPw('ab12'), false);
  assert.equal(strongPw(undefined), false);
});

test('normalizeEmail: bỏ khoảng trắng và đổi thành chữ thường', () => {
  assert.equal(normalizeEmail('  An@Truong.EDU.vn '), 'an@truong.edu.vn');
  assert.equal(normalizeEmail(null), '');
});

test('isHexColor', () => {
  assert.equal(isHexColor('#f59e0b'), true);
  assert.equal(isHexColor('f59e0b'), false);
  assert.equal(isHexColor('#12345'), false);
});

test('isDate: chỉ nhận định dạng YYYY-MM-DD hợp lệ', () => {
  assert.equal(isDate('2026-11-27'), true);
  assert.equal(isDate('27/11/2026'), false);
  assert.equal(isDate('2026-13-40'), false);
  assert.equal(isDate(''), false);
});

test('cleanLabels: bỏ trống, bỏ trùng, giới hạn độ dài và số lượng', () => {
  assert.deepEqual(cleanLabels([' a ', 'a', '', 'b']), ['a', 'b']);
  assert.deepEqual(cleanLabels('không phải mảng'), []);
  assert.equal(cleanLabels(Array.from({ length: 20 }, (_, i) => 'n' + i)).length, 8);
  assert.equal(cleanLabels(['x'.repeat(50)])[0].length, 24);
});

test('validateRegister: dữ liệu đúng', () => {
  const r = validateRegister({ name: ' Nguyễn An ', email: 'AN@truong.edu.vn', password: 'matkhau123' });
  assert.deepEqual(r, { name: 'Nguyễn An', email: 'an@truong.edu.vn', password: 'matkhau123' });
});

test('validateRegister: báo lỗi 400 khi sai dữ liệu', () => {
  for (const bad of [
    { name: 'A', email: 'a@b.vn', password: 'matkhau123' },
    { name: 'An', email: 'khong-hop-le', password: 'matkhau123' },
    { name: 'An', email: 'a@b.vn', password: 'yeu' },
  ]) assert.throws(() => validateRegister(bad), e => e.status === 400);
});

test('parseTaskFields: chỉ trả về các trường được gửi lên', () => {
  assert.deepEqual(parseTaskFields({ status: 'done' }), { status: 'done' });
  const o = parseTaskFields({ title: '  Viết báo cáo ', priority: 'high', due_date: '', assignee_id: '' });
  assert.deepEqual(o, { title: 'Viết báo cáo', priority: 'high', due_date: null, assignee_id: null });
});

test('parseTaskFields: từ chối giá trị không hợp lệ', () => {
  assert.throws(() => parseTaskFields({ title: '   ' }), /Tiêu đề/);
  assert.throws(() => parseTaskFields({ status: 'xong' }), /Trạng thái/);
  assert.throws(() => parseTaskFields({ priority: 'rat-cao' }), /ưu tiên/);
  assert.throws(() => parseTaskFields({ due_date: 'mai' }), /Ngày hạn/);
});

test('rateLimit: chặn khi vượt quá số lần cho phép', () => {
  const limiter = rateLimit({ max: 2, windowMs: 60e3 });
  const run = () => {
    const out = { code: 200, headers: {} };
    const res = {
      setHeader: (k, v) => { out.headers[k] = v; },
      status(c) { out.code = c; return this; },
      json() { return this; },
    };
    let passed = false;
    limiter({ ip: '1.2.3.4' }, res, () => { passed = true; });
    return { ...out, passed };
  };
  assert.equal(run().passed, true);
  assert.equal(run().passed, true);
  const third = run();
  assert.equal(third.passed, false);
  assert.equal(third.code, 429);
  assert.ok(third.headers['Retry-After'] > 0);
});
