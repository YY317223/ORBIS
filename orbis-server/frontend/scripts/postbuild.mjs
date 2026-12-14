import { cp, copyFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { resolve } from 'node:path';

/**
 * 构建后同步：
 *  1) dist（Vite 产物：门户 / 登录 / 后台 + web/*.js|css）→ 后端 static
 *  2) legacy 大页面（地球主页、图集、data.js）→ static 对应文件名
 *  3) assets（38M 图片/字体）→ 仅在缺失时复制；如前端资源有更新，加 FORCE_ASSETS=1 重建
 *
 * 这样 static 里只保留一份可运行的产物，后端启动即可访问。
 */
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(root, 'dist');
const staticDir = resolve(root, '../src/main/resources/static');
const legacyDir = resolve(root, 'legacy');
const assetsSrc = resolve(root, '../../ORBIS/assets');

async function main() {
  if (!existsSync(dist)) {
    throw new Error('未找到 dist，请先执行 vite build');
  }
  await mkdir(staticDir, { recursive: true });

  // 0. 清掉上一次构建的 web 目录：Vite 产物带 hash，不清会不断累积旧文件
  await rm(resolve(staticDir, 'web'), { recursive: true, force: true });

  // 1. Vite 产物（覆盖同名文件）
  await cp(dist, staticDir, { recursive: true, force: true });
  console.log('[postbuild] dist → static 完成（已清理旧 web 资源）');

  // 2. legacy 页面：地球主页保持为 earth.html，图集沿用 atlas.html
  const legacyMap = [
    ['orbis.html', 'earth.html'],
    ['atlas.html', 'atlas.html'],
    ['data.js', 'data.js'],
  ];
  for (const [from, to] of legacyMap) {
    const src = resolve(legacyDir, from);
    if (!existsSync(src)) {
      console.warn(`[postbuild] 跳过缺失的 legacy 文件：${from}`);
      continue;
    }
    await copyFile(src, resolve(staticDir, to));
    console.log(`[postbuild] legacy ${from} → static/${to}`);
  }

  // 3. assets
  const assetsTarget = resolve(staticDir, 'assets');
  const force = process.env.FORCE_ASSETS === '1';
  if (force || !existsSync(assetsTarget)) {
    if (!existsSync(assetsSrc)) {
      console.warn('[postbuild] 未找到 ORBIS/assets，跳过静态资源复制');
    } else {
      await cp(assetsSrc, assetsTarget, { recursive: true, force: true });
      console.log('[postbuild] assets 已复制');
    }
  } else {
    console.log('[postbuild] assets 已存在，跳过（FORCE_ASSETS=1 可强制覆盖）');
  }
}

main().catch((err) => {
  console.error('[postbuild] 失败：', err);
  process.exit(1);
});
