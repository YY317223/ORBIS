import { api } from './http.js';

/**
 * 会话守卫：进入管理后台前确认 orbis_admin Cookie 有效。
 * 未登录时跳转登录页，并带上回跳地址。
 */
export async function requireAdmin() {
  try {
    const r = await api.admin.status();
    if (r && r.authed) return true;
  } catch {
    /* 网络异常同样按未登录处理 */
  }
  const here = encodeURIComponent(location.pathname + location.search);
  location.replace(`/auth.html?admin=1&next=${here}`);
  return false;
}

/** 已登录则返回用户信息，否则 null（用于页面顶部展示） */
export async function currentUser() {
  try {
    const r = await api.auth.me();
    return r && r.user ? r.user : null;
  } catch {
    return null;
  }
}
