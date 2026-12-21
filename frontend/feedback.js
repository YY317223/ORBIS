/* 生成结果的过渡。每个输出区域只保留当前任务，关闭后不回填旧结果。 */
const OrbisFeedback = (function () {
  const jobs = new WeakMap();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function cancel(host) {
    const job = jobs.get(host);
    if (!job) return;
    jobs.delete(host);
    job.abort();
    job.status.remove();
    host.removeAttribute('aria-busy');
    if (job.button) job.button.disabled = false;
  }

  function run(host, { title, detail, button, work, show, fail, duration = 600 }) {
    if (jobs.has(host)) return;
    const job = new AbortController();
    const status = document.createElement('div');
    status.className = 'orb-task';
    status.setAttribute('role', 'status');
    status.innerHTML = '<span class="orb-task-mark" aria-hidden="true"><i></i></span><strong></strong><small></small>';
    status.querySelector('strong').textContent = title;
    status.querySelector('small').textContent = detail || '';
    job.button = button;
    job.status = status;
    jobs.set(host, job);
    if (button) button.disabled = true;
    host.setAttribute('aria-busy', 'true');
    host.replaceChildren(status);
    const current = () => jobs.get(host) === job;
    const wait = new Promise(resolve => setTimeout(resolve, reduce.matches ? 0 : duration));
    // 本地计算先交还一帧供浏览器绘制。请求和最低展示时间并行，绝不伪造进度。
    const start = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const workDone = start.then(() => current() && work ? work(job.signal) : undefined);
    const timeout = work ? setTimeout(() => {
      if (!current()) return;
      cancel(host);
      fail('等待超时，请重试');
    }, 20000) : null;
    job.signal.addEventListener('abort', () => clearTimeout(timeout), {once:true});
    Promise.all([workDone, wait]).then(([value]) => {
      if (!current()) return;
      cancel(host);
      try {
        show(value);
        if (!reduce.matches && host.animate) {
          host.animate([{opacity:0.3, transform:'translateY(4px)'}, {opacity:1, transform:'none'}],
            {duration:210, easing:'ease-out'});
        }
      } catch (err) {
        console.error(err);
        fail(title.replace(/^正在/, '')+'失败，请重试');
      }
    }, err => {
      if (!current()) return;
      cancel(host);
      console.error(err);
      fail('处理失败，请重试');
    });
  }

  // 图片不可用时仍可生成不带配图的快照。
  function image(src, signal) {
    return new Promise(resolve => {
      if (!src || signal.aborted) return resolve(null);
      const im = new Image();
      const done = result => {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
        im.onload = im.onerror = null;
        if (!result) im.removeAttribute('src');
        resolve(result);
      };
      const stop = () => done(null);
      const timer = setTimeout(stop, 6000);
      signal.addEventListener('abort', stop, {once:true});
      im.onload = () => done(im);
      im.onerror = stop;
      im.src = src;
    });
  }
  return { run, cancel, image };
})();
