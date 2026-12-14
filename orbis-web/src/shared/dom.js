/** DOM 小工具：选择、转义、事件委托 */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** HTML 转义，所有拼接到 innerHTML 的动态文本都必须过这一层 */
export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 事件委托：在 root 上监听，命中 selector 时回调 */
export function delegate(root, selector, type, handler) {
  root.addEventListener(type, (e) => {
    const target = e.target.closest(selector);
    if (target && root.contains(target)) handler(e, target);
  });
}

/** 设置元素文本（空值显示占位） */
export function setText(el, value, fallback = '—') {
  if (!el) return;
  el.textContent = value == null || value === '' ? fallback : String(value);
}
