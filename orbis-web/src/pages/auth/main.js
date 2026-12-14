import '@/styles/base.css';
import '@/styles/components.css';
import './style.css';
import { api, ApiError } from '@/shared/http.js';
import { $, $$ } from '@/shared/dom.js';
import { toast, toastError } from '@/shared/toast.js';

/** 只接受站内相对路径，避免开放重定向 */
function safeNext(fallback) {
  const raw = new URLSearchParams(location.search).get('next');
  if (!raw) return fallback;
  try {
    const url = new URL(raw, location.origin);
    if (url.origin !== location.origin) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

const state = {
  mode: new URLSearchParams(location.search).get('admin') === '1' ? 'admin' : 'user',
  tab: 'login',
  busy: false,
};

const el = {
  tabs: $('#tabs'),
  tabButtons: $$('#tabs .tabs__btn'),
  badge: $('#mode-badge'),
  form: $('#form'),
  emailField: $('#email-field'),
  email: $('#email'),
  usernameField: $('#username-field'),
  username: $('#username'),
  password: $('#password'),
  confirmField: $('#confirm-field'),
  confirm: $('#confirm'),
  rememberRow: $('#remember-row'),
  remember: $('#remember'),
  forgot: $('#forgot'),
  error: $('#form-error'),
  submit: $('#submit'),
  adminToggle: $('#admin-toggle'),
  switchHint: $('#switch-hint'),
  adminHint: $('#admin-hint'),
  backUser: $('#back-user'),
};

/* ===== 视图同步 ===== */
function sync() {
  const isAdmin = state.mode === 'admin';
  const isRegister = !isAdmin && state.tab === 'register';

  el.tabs.hidden = isAdmin;
  el.tabButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.tab === state.tab));

  el.emailField.hidden = isAdmin;
  el.usernameField.hidden = !isAdmin;
  el.confirmField.hidden = !isRegister;
  el.rememberRow.hidden = isRegister;

  el.email.required = !isAdmin;
  el.username.required = isAdmin;
  el.confirm.required = isRegister;

  el.password.autocomplete = isRegister ? 'new-password' : 'current-password';

  el.badge.textContent = isAdmin ? 'ADMIN' : isRegister ? 'REGISTER' : 'USER';
  el.badge.className = `badge ${isAdmin ? 'badge--gold' : 'badge--muted'}`;

  el.submit.textContent = isAdmin
    ? '进入管理后台'
    : isRegister
      ? '注册并进入'
      : '登录并进入';

  el.adminToggle.hidden = isAdmin;
  el.switchHint.hidden = isAdmin;
  el.adminHint.hidden = !isAdmin;

  el.error.hidden = true;
  el.error.textContent = '';
  document.title = isAdmin ? '管理员登录 · ORBIS' : isRegister ? '注册 · ORBIS' : '登录 · ORBIS';
}

/* ===== 校验 ===== */
function setError(message) {
  el.error.textContent = message;
  el.error.hidden = false;
}

function validate() {
  if (state.mode === 'admin') {
    if (!el.username.value.trim()) return '请输入管理员账号';
  } else {
    const email = el.email.value.trim();
    if (!email) return '请输入邮箱';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '邮箱格式不正确';
  }

  const password = el.password.value;
  if (!password) return '请输入密码';
  if (state.tab === 'register' && password.length < 6) return '密码至少 6 位';
  if (state.tab === 'register' && password !== el.confirm.value) return '两次输入的密码不一致';
  return '';
}

function setBusy(busy) {
  state.busy = busy;
  el.submit.disabled = busy;
  el.submit.classList.toggle('is-loading', busy);
}

/* ===== 提交 ===== */
async function submit(e) {
  e.preventDefault();
  if (state.busy) return;
  const message = validate();
  if (message) return setError(message);

  setBusy(true);
  el.error.hidden = true;
  try {
    if (state.mode === 'admin') {
      await api.admin.login({ username: el.username.value.trim(), password: el.password.value });
      toast('管理员登录成功', 'ok');
      location.href = safeNext('/admin.html');
      return;
    }

    if (state.tab === 'register') {
      await api.auth.register({ email: el.email.value.trim(), password: el.password.value });
      toast('注册成功，已自动登录', 'ok');
      location.href = safeNext('/earth.html');
      return;
    }

    await api.auth.login({
      email: el.email.value.trim(),
      password: el.password.value,
      remember: el.remember.checked,
    });
    toast('登录成功', 'ok');
    location.href = safeNext('/earth.html');
  } catch (err) {
    const msg = err instanceof ApiError ? err.message : '操作失败，请稍后重试';
    setError(msg);
    toastError(msg);
  } finally {
    setBusy(false);
  }
}

/* ===== 交互绑定 ===== */
el.tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.tab = btn.dataset.tab;
    sync();
  });
});

document.querySelectorAll('[data-switch]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.tab = btn.dataset.switch;
    sync();
  });
});

el.adminToggle.addEventListener('click', () => {
  state.mode = 'admin';
  state.tab = 'login';
  sync();
  el.username.focus();
});

el.backUser.addEventListener('click', () => {
  state.mode = 'user';
  state.tab = 'login';
  sync();
  el.email.focus();
});

el.forgot.addEventListener('click', () => {
  toast('当前部署未接入邮件服务，请联系管理员重置密码', 'info', 3600);
});

el.form.addEventListener('submit', submit);
el.email.addEventListener('input', () => el.error.hidden = true);
el.password.addEventListener('input', () => el.error.hidden = true);

/* ===== 初始化 ===== */
(async () => {
  sync();
  const params = new URLSearchParams(location.search);
  if (state.mode === 'user') {
    if (params.get('mode') === 'register') {
      state.tab = 'register';
      sync();
    }
    // 已登录用户直接进主页，避免重复登录
    try {
      const r = await api.auth.me();
      if (r && r.user) {
        location.replace(safeNext('/earth.html'));
        return;
      }
    } catch {
      /* 未登录属正常情况 */
    }
  }
  (state.mode === 'admin' ? el.username : el.email).focus();
})();
