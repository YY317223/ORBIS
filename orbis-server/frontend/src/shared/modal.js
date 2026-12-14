import { esc } from './dom.js';

/**
 * 对话框：确认框与单/多字段输入框。
 * 返回 Promise —— 确认时给出结果，取消时给出 null。
 */
function mount(html) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-mask';
  wrap.innerHTML = html;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('is-in'));
  return wrap;
}

function unmount(wrap) {
  wrap.classList.remove('is-in');
  setTimeout(() => wrap.remove(), 220);
}

/**
 * @returns {Promise<boolean>}
 */
export function confirmDialog({
  title = '请确认',
  message = '',
  confirmText = '确认',
  cancelText = '取消',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const wrap = mount(`
      <div class="modal" role="dialog" aria-modal="true">
        <h3 class="modal__title">${esc(title)}</h3>
        <p class="modal__text">${esc(message)}</p>
        <div class="modal__actions">
          <button class="btn btn--ghost" data-act="cancel">${esc(cancelText)}</button>
          <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-act="ok">${esc(confirmText)}</button>
        </div>
      </div>`);
    const done = (val) => {
      unmount(wrap);
      resolve(val);
    };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return done(false);
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done(true);
      if (act === 'cancel') done(false);
    });
    wrap.querySelector('[data-act="ok"]')?.focus();
  });
}

/**
 * 单字段输入对话框。
 * @returns {Promise<string|null>}
 */
export function promptDialog({
  title = '请输入',
  label = '',
  type = 'text',
  placeholder = '',
  confirmText = '确定',
  cancelText = '取消',
  validate,
} = {}) {
  return new Promise((resolve) => {
    const wrap = mount(`
      <div class="modal" role="dialog" aria-modal="true">
        <h3 class="modal__title">${esc(title)}</h3>
        <label class="field field--dialog">
          ${label ? `<span class="field__label">${esc(label)}</span>` : ''}
          <input class="input" type="${esc(type)}" placeholder="${esc(placeholder)}" autocomplete="off">
        </label>
        <p class="modal__error" hidden></p>
        <div class="modal__actions">
          <button class="btn btn--ghost" data-act="cancel">${esc(cancelText)}</button>
          <button class="btn btn--primary" data-act="ok">${esc(confirmText)}</button>
        </div>
      </div>`);
    const input = wrap.querySelector('input');
    const errBox = wrap.querySelector('.modal__error');
    const done = (val) => {
      unmount(wrap);
      resolve(val);
    };
    const submit = () => {
      const val = input.value.trim();
      const err = validate ? validate(val) : (val ? '' : '不能为空');
      if (err) {
        errBox.textContent = err;
        errBox.hidden = false;
        input.focus();
        return;
      }
      done(val);
    };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return done(null);
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') submit();
      if (act === 'cancel') done(null);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    input.focus();
  });
}
