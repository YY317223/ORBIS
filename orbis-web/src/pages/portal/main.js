import '@/styles/base.css';
import '@/styles/components.css';
import './style.css';
import { api } from '@/shared/http.js';
import { $, setText } from '@/shared/dom.js';
import { num } from '@/shared/format.js';

/**
 * 门户：只做一件事 —— 拉取 /api/status 填充数据条。
 * 后端未启动（纯静态预览）时保持占位，不抛错打扰用户。
 */
async function loadMetrics() {
  try {
    const s = await api.data.status();
    const years = Array.isArray(s.years) ? s.years : [];

    setText($('#m-countries'), s.countries ? num(s.countries) : '—');
    setText(
      $('#m-years'),
      years.length >= 2 ? `${years[0]}—${years[years.length - 1]}` : '—'
    );
    setText($('#m-fx'), s.fx && s.fx.count ? `${num(s.fx.count)} 种` : '—');
    setText(
      $('#m-updated'),
      (s.fx && s.fx.date) || s.source_updated || (s.server_time ? String(s.server_time).slice(0, 10) : '—')
    );
  } catch (err) {
    console.warn('[portal] 状态接口不可用：', err.message);
  }
}

loadMetrics();
