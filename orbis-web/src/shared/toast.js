/**
 * 轻量提示条：右上角堆叠，自动消失。
 * 不依赖任何 UI 库；样式在 styles/components.css 的 .toast 中。
 */
let host = null;

function ensureHost() {
  if (host && document.body.contains(host)) return host;
  host = document.createElement('div');
  host.className = 'toast-host';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);
  return host;
}

/**
 * @param {string} message
 * @param {'info'|'ok'|'error'} type
 * @param {number} duration 毫秒
 */
export function toast(message, type = 'info', duration = 2800) {
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = message;
  ensureHost().appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));

  const close = () => {
    el.classList.remove('is-in');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  };
  const timer = setTimeout(close, duration);
  el.addEventListener('click', () => {
    clearTimeout(timer);
    close();
  });
  return close;
}

export const toastOk = (m) => toast(m, 'ok');
export const toastError = (m) => toast(m, 'error');
