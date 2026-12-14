import '@/styles/base.css';
import '@/styles/components.css';
import './style.css';
import { api, ApiError } from '@/shared/http.js';
import { $, $$, esc } from '@/shared/dom.js';
import { toast, toastError } from '@/shared/toast.js';
import { num, dateTime, countryList } from '@/shared/format.js';

const state = {
  panel: 'overview',
  users: { page: 1, size: 20, q: '' },
  subs: { page: 1, size: 20 },
  loaded: { overview: false, users: false, subs: false, data: false },
};

const el = {
  loginView: $('#login-view'),
  appView: $('#app-view'),
  loginForm: $('#login-form'),
  loginUser: $('#login-username'),
  loginPass: $('#login-password'),
  loginError: $('#login-error'),
  loginSubmit: $('#login-submit'),
  logout: $('#logout'),
  nav: $('#admin-nav'),
  reload: $('#reload'),
  panelEyebrow: $('#panel-eyebrow'),
  panelTitle: $('#panel-title'),
  health: $('#health'),
  overviewStats: $('#overview-stats'),
  overviewDetail: $('#overview-detail'),
  snapshotBadge: $('#snapshot-badge'),
  userRows: $('#user-rows'),
  userQ: $('#user-q'),
  userSearch: $('#user-search'),
  userPage: $('#user-page'),
  userPrev: $('#user-prev'),
  userNext: $('#user-next'),
  subRows: $('#sub-rows'),
  subsTotal: $('#subs-total'),
  subPage: $('#sub-page'),
  subPrev: $('#sub-prev'),
  subNext: $('#sub-next'),
  dataDetail: $('#data-detail'),
  dataRefresh: $('#data-refresh'),
};

const PANELS = {
  overview: { eyebrow: 'OVERVIEW', title: '概览' },
  users: { eyebrow: 'USERS', title: '用户' },
  subs: { eyebrow: 'SUBSCRIPTIONS', title: '订阅' },
  data: { eyebrow: 'DATA SOURCES', title: '数据源' },
};

/* ===== 视图切换 ===== */
function showLogin(message) {
  el.appView.hidden = true;
  el.loginView.hidden = false;
  el.loginPass.value = '';
  if (message) {
    el.loginError.textContent = message;
    el.loginError.hidden = false;
  }
  el.loginPass.focus();
}

function showApp() {
  el.loginView.hidden = true;
  el.appView.hidden = false;
  switchPanel(state.panel);
}

/** 统一处理 401：会话失效时回到登录视图 */
function handleAuthError(err) {
  if (err instanceof ApiError && (err.code === 401 || (err.payload && err.payload.code === 401))) {
    showLogin('会话已失效，请重新登录');
    return true;
  }
  return false;
}

/* ===== 概览 ===== */
function renderOverview(data) {
  const s = data.status || {};
  const cards = [
    ['用户', data.users, '人'],
    ['订阅', data.subs, '条'],
    ['活跃会话', data.sessions, '个'],
    ['待发邮件', data.outbox, '封'],
  ];
  el.overviewStats.innerHTML = cards
    .map(
      ([label, value, unit]) => `
      <div class="stat">
        <span class="stat__label">${esc(label)}</span>
        <b class="stat__value">${value == null ? '—' : num(value)}<small>${esc(unit)}</small></b>
      </div>`
    )
    .join('');

  const fx = s.fx || {};
  el.snapshotBadge.textContent = s.source_updated ? `WB ${s.source_updated}` : '本地快照';
  el.overviewDetail.innerHTML = `
    <dl class="kv">
      <div><dt>覆盖国家</dt><dd>${s.countries ? num(s.countries) : '—'}</dd></div>
      <div><dt>年份跨度</dt><dd>${Array.isArray(s.years) && s.years.length >= 2 ? `${s.years[0]}—${s.years[s.years.length - 1]}` : '—'}</dd></div>
      <div><dt>WB 数据更新</dt><dd>${esc(s.source_updated || '—')}</dd></div>
      <div><dt>汇率快照</dt><dd>${esc(fx.date || '—')} · ${fx.count ? `${num(fx.count)} 币种` : '—'}</dd></div>
      <div><dt>数据时效</dt><dd>${s.age_hours == null ? '—' : `${num(s.age_hours)} 小时`}</dd></div>
      <div><dt>服务器时间</dt><dd>${esc(dateTime(s.server_time))}</dd></div>
    </dl>`;
}

async function loadOverview() {
  try {
    const data = await api.admin.overview();
    renderOverview(data);
    el.health.textContent = '● 服务在线';
    el.health.className = 'badge badge--ok';
    state.loaded.overview = true;
  } catch (err) {
    if (handleAuthError(err)) return;
    el.overviewDetail.innerHTML = `<div class="empty">加载失败：${esc(err.message)}</div>`;
    el.health.textContent = '● 接口异常';
    el.health.className = 'badge badge--warn';
  }
}

/* ===== 用户 ===== */
function renderUsers(data) {
  const rows = Array.isArray(data.rows) ? data.rows : [];
  if (!rows.length) {
    el.userRows.innerHTML = '<tr><td colspan="5"><div class="empty">暂无用户</div></td></tr>';
  } else {
    el.userRows.innerHTML = rows
      .map(
        (u) => `
        <tr>
          <td class="mono">${esc(u.id)}</td>
          <td><strong>${esc(u.email)}</strong></td>
          <td>${num(u.coins)}</td>
          <td>${u.member ? '<span class="badge badge--gold">会员</span>' : '<span class="badge badge--muted">普通</span>'}</td>
          <td class="mono">${esc(dateTime(u.created))}</td>
        </tr>`
      )
      .join('');
  }
  const total = Number(data.total) || 0;
  const size = Number(data.size) || state.users.size;
  const pages = Math.max(1, Math.ceil(total / size));
  el.userPage.textContent = `${state.users.page} / ${pages} · 共 ${total}`;
  el.userPrev.disabled = state.users.page <= 1;
  el.userNext.disabled = state.users.page >= pages;
}

async function loadUsers() {
  el.userRows.innerHTML = '<tr><td colspan="5"><div class="empty">加载中…</div></td></tr>';
  try {
    const data = await api.admin.users({
      page: state.users.page,
      size: state.users.size,
      q: state.users.q,
    });
    renderUsers(data);
    state.loaded.users = true;
  } catch (err) {
    if (handleAuthError(err)) return;
    el.userRows.innerHTML = `<tr><td colspan="5"><div class="empty">加载失败：${esc(err.message)}</div></td></tr>`;
  }
}

/* ===== 订阅 ===== */
function renderSubs(data) {
  const rows = Array.isArray(data.rows) ? data.rows : [];
  el.subsTotal.textContent = `共 ${num(data.total || 0)} 条`;
  if (!rows.length) {
    el.subRows.innerHTML = '<tr><td colspan="3"><div class="empty">暂无订阅</div></td></tr>';
  } else {
    el.subRows.innerHTML = rows
      .map(
        (s) => `
        <tr>
          <td><strong>${esc(s.email)}</strong></td>
          <td>${esc(countryList(s.codes))}</td>
          <td class="mono">${esc(dateTime(s.created))}</td>
        </tr>`
      )
      .join('');
  }
  const total = Number(data.total) || 0;
  const size = Number(data.size) || state.subs.size;
  const pages = Math.max(1, Math.ceil(total / size));
  el.subPage.textContent = `${state.subs.page} / ${pages} · 共 ${total}`;
  el.subPrev.disabled = state.subs.page <= 1;
  el.subNext.disabled = state.subs.page >= pages;
}

async function loadSubs() {
  el.subRows.innerHTML = '<tr><td colspan="3"><div class="empty">加载中…</div></td></tr>';
  try {
    const data = await api.admin.subscriptions({ page: state.subs.page, size: state.subs.size });
    renderSubs(data);
    state.loaded.subs = true;
  } catch (err) {
    if (handleAuthError(err)) return;
    el.subRows.innerHTML = `<tr><td colspan="3"><div class="empty">加载失败：${esc(err.message)}</div></td></tr>`;
  }
}

/* ===== 数据源 ===== */
function renderData(data) {
  const wb = data.wb || {};
  const fx = data.fx || {};
  el.dataDetail.innerHTML = `
    <dl class="kv">
      <div><dt>WB 来源更新</dt><dd>${esc(wb.source_updated || '—')}</dd></div>
      <div><dt>WB 抓取时间</dt><dd>${esc(dateTime(wb.fetched_at))}</dd></div>
      <div><dt>汇率快照日期</dt><dd>${esc(fx.date || '—')}</dd></div>
      <div><dt>汇率更新</dt><dd>${esc(dateTime(fx.updated))}</dd></div>
      <div><dt>汇率币种</dt><dd>${fx.count ? `${num(fx.count)} 种` : '—'}</dd></div>
      <div><dt>汇率基准</dt><dd>${esc(fx.base || '—')}</dd></div>
    </dl>
    <p class="hint" style="margin-top:16px">
      数据接口读取的是本地快照（resources/data），不会自动联网抓取；需要更新时由运维脚本替换 JSON 后重启或刷新缓存。
    </p>`;
}

async function loadData() {
  el.dataDetail.innerHTML = '<div class="empty">加载中…</div>';
  try {
    const data = await api.admin.dataStatus();
    renderData(data);
    state.loaded.data = true;
  } catch (err) {
    if (handleAuthError(err)) return;
    el.dataDetail.innerHTML = `<div class="empty">加载失败：${esc(err.message)}</div>`;
  }
}

/* ===== 面板切换 ===== */
function switchPanel(name) {
  state.panel = name;
  const meta = PANELS[name] || PANELS.overview;
  el.panelEyebrow.textContent = meta.eyebrow;
  el.panelTitle.textContent = meta.title;

  // 同步到 hash：刷新或分享链接时停留在同一面板
  if (location.hash !== `#${name}`) {
    history.replaceState(null, '', `#${name}`);
  }

  $$('.admin-nav__item').forEach((b) => b.classList.toggle('is-active', b.dataset.panel === name));
  $$('.admin-panel').forEach((p) => (p.hidden = p.dataset.panel !== name));

  if (name === 'overview') loadOverview();
  if (name === 'users') loadUsers();
  if (name === 'subs') loadSubs();
  if (name === 'data') loadData();
}

/* ===== 登录 ===== */
async function doLogin(e) {
  e.preventDefault();
  const username = el.loginUser.value.trim();
  const password = el.loginPass.value;
  if (!username) return showLogin('请输入管理员账号');
  if (!password) return showLogin('请输入密码');

  el.loginSubmit.disabled = true;
  el.loginSubmit.classList.add('is-loading');
  el.loginError.hidden = true;
  try {
    await api.admin.login({ username, password });
    toast('管理员登录成功', 'ok');
    state.loaded = { overview: false, users: false, subs: false, data: false };
    showApp();
  } catch (err) {
    showLogin(err.message || '登录失败');
    toastError(err.message || '登录失败');
  } finally {
    el.loginSubmit.disabled = false;
    el.loginSubmit.classList.remove('is-loading');
  }
}

/* ===== 事件绑定 ===== */
el.loginForm.addEventListener('submit', doLogin);
el.loginPass.addEventListener('input', () => (el.loginError.hidden = true));

el.logout.addEventListener('click', async () => {
  try {
    await api.admin.logout();
  } catch {
    /* 即使接口失败也回到登录视图 */
  }
  toast('已退出管理后台', 'info');
  showLogin();
});

el.nav.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-panel]');
  if (btn) switchPanel(btn.dataset.panel);
});

el.reload.addEventListener('click', () => {
  state.loaded = { overview: false, users: false, subs: false, data: false };
  switchPanel(state.panel);
});

el.userSearch.addEventListener('click', () => {
  state.users.page = 1;
  state.users.q = el.userQ.value.trim();
  loadUsers();
});
el.userQ.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') el.userSearch.click();
});

el.userPrev.addEventListener('click', () => {
  if (state.users.page > 1) {
    state.users.page -= 1;
    loadUsers();
  }
});
el.userNext.addEventListener('click', () => {
  state.users.page += 1;
  loadUsers();
});

el.subPrev.addEventListener('click', () => {
  if (state.subs.page > 1) {
    state.subs.page -= 1;
    loadSubs();
  }
});
el.subNext.addEventListener('click', () => {
  state.subs.page += 1;
  loadSubs();
});

el.dataRefresh.addEventListener('click', async () => {
  el.dataRefresh.disabled = true;
  try {
    const r = await api.admin.dataStatus();
    renderData(r);
    toast('已刷新数据源状态', 'ok');
  } catch (err) {
    if (!handleAuthError(err)) toastError(err.message || '刷新失败');
  } finally {
    el.dataRefresh.disabled = false;
  }
});

/* ===== 初始化 ===== */
(async () => {
  // 支持 /admin#users 直达某个面板
  const fromHash = location.hash.replace('#', '');
  if (PANELS[fromHash]) state.panel = fromHash;

  try {
    const r = await api.admin.status();
    if (r && r.authed) {
      showApp();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
})();
