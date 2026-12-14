/**
 * 统一请求层：所有页面只通过这里访问 /api。
 *
 * 约定（与后端一致）：
 * - 会话走 HttpOnly Cookie，必须 credentials: 'include'
 * - 业务成功 = HTTP 2xx 且 body.ok !== false
 * - 业务失败 = body.ok === false（未登录时仍是 HTTP 200 + {ok:false,code:401}）
 */
const BASE = import.meta.env.VITE_API_BASE || '';

export class ApiError extends Error {
  constructor(message, payload) {
    super(message);
    this.name = 'ApiError';
    this.payload = payload || null;
    this.code = payload && payload.code ? payload.code : null;
  }
}

async function request(path, { method = 'GET', body, signal, timeout = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const abort = () => controller.abort();
  if (signal) signal.addEventListener('abort', abort, { once: true });

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw new ApiError('请求超时，请检查服务是否已启动');
    throw new ApiError('网络异常，无法连接服务器');
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', abort);
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(`服务返回了非 JSON 内容（HTTP ${res.status}）`);
    }
  }

  if (!res.ok) {
    throw new ApiError((data && data.error) || `请求失败（HTTP ${res.status}）`, data);
  }
  if (data && data.ok === false) {
    throw new ApiError(data.error || '操作失败', data);
  }
  return data;
}

const get = (path, opts) => request(path, { ...opts, method: 'GET' });
const post = (path, body, opts) => request(path, { ...opts, method: 'POST', body: body ?? {} });

export const http = { request, get, post };

export const api = {
  auth: {
    register: (payload) => post('/api/auth/register', payload),
    login: (payload) => post('/api/auth/login', payload),
    logout: () => post('/api/auth/logout'),
    me: () => get('/api/auth/me'),
    buy: () => post('/api/auth/buy'),
  },
  sub: {
    subscribe: (payload) => post('/api/subscribe', payload),
    unsubscribe: (payload) => post('/api/unsubscribe', payload),
    list: () => get('/api/subscriptions'),
  },
  data: {
    status: () => get('/api/status'),
    wb: () => get('/api/wb'),
    fx: () => get('/api/fx'),
    country: (iso) => get(`/api/country?iso=${encodeURIComponent(iso)}`),
    detail: (iso) => get(`/api/country/detail?iso=${encodeURIComponent(iso)}`),
    countryStatus: (iso) => get(`/api/country/status?iso=${encodeURIComponent(iso)}`),
    predict: (iso) => get(`/api/predict?iso=${encodeURIComponent(iso)}`),
    refresh: () => post('/api/refresh'),
  },
  admin: {
    login: (payload) => post('/api/admin/login', payload),
    status: () => get('/api/admin/login'),
    logout: () => post('/api/admin/logout'),
    me: () => get('/api/admin/me'),
    overview: () => get('/api/admin/overview'),
    users: (params = {}) => get(`/api/admin/users?${new URLSearchParams(params)}`),
    subscriptions: (params = {}) => get(`/api/admin/subscriptions?${new URLSearchParams(params)}`),
    dataStatus: () => get('/api/admin/data/status'),
    events: (limit = 50) => get(`/api/admin/events?limit=${limit}`),
    settings: () => get('/api/admin/settings'),
    password: (payload) => post('/api/admin/password', payload),
    username: (payload) => post('/api/admin/username', payload),
    deleteSub: (payload) => post('/api/admin/subs/delete', payload),
  },
};
