// Giới hạn số lần gọi theo địa chỉ IP (lưu trong bộ nhớ), dùng cho đăng nhập và đăng ký.
export function rateLimit({ windowMs = 15 * 60e3, max = 20, message = 'Thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.' } = {}) {
  const hits = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs);
  timer.unref?.(); // không giữ tiến trình chạy chỉ vì bộ đếm này

  return function limiter(req, res, next) {
    const key = req.ip || 'unknown';
    const now = Date.now();
    let v = hits.get(key);
    if (!v || v.reset <= now) { v = { count: 0, reset: now + windowMs }; hits.set(key, v); }
    v.count++;
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - v.count));
    if (v.count > max) {
      res.setHeader('Retry-After', Math.ceil((v.reset - now) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
}
