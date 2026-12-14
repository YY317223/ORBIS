import { cp, copyFile, mkdir, rm, stat, readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { resolve } from 'node:path';

/**
 * 构建后处理：把 dist 补成一个「可直接部署」的完整产物。
 *
 * 前后端已分离，本脚本**只操作本工程的 dist，不再写入后端目录**：
 *  1) 清理上一次构建的 web/（Vite 产物带 hash，不清会累积旧文件）
 *  2) legacy 大页面（地球主页、图集、data.js）→ dist 对应文件名
 *  3) assets（静态图片/字体）→ dist/assets，已存在则跳过；FORCE_ASSETS=1 强制覆盖
 *  4) 校验必需文件齐全，缺一个就失败（避免部署出半成品）
 *
 * 产物 dist/ 交给 nginx 托管，/api 由 nginx 反代到 Spring Boot。
 */
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(root, 'dist');
const legacyDir = resolve(root, 'legacy');
const assetsSrc = resolve(root, 'assets');

const REQUIRED = ['index.html', 'auth.html', 'admin.html', 'earth.html', 'atlas.html', 'data.js'];

async function main() {
  if (!existsSync(dist)) {
    throw new Error('未找到 dist，请先执行 vite build');
  }

  // 1. 清旧 hash 产物
  await rm(resolve(dist, 'web'), { recursive: true, force: true });

  // 2. legacy 页面：地球主页为 earth.html，图集沿用 atlas.html
  //    earth.html 里的 __ORBIS_API__ 由 ORBIS_API 环境变量注入（仓库中不留真实地址）
  const legacyMap = [
    ['orbis.html', 'earth.html'],
    ['atlas.html', 'atlas.html'],
    ['data.js', 'data.js'],
  ];
  const apiBase = (process.env.ORBIS_API || '').trim();
  for (const [from, to] of legacyMap) {
    const src = resolve(legacyDir, from);
    if (!existsSync(src)) {
      throw new Error(`缺少 legacy 文件：${from}`);
    }
    const target = resolve(dist, to);
    if (from === 'orbis.html') {
      const html = await readFile(src, 'utf8');
      if (!html.includes('__ORBIS_API__')) {
        throw new Error('legacy/orbis.html 缺少 __ORBIS_API__ 占位符');
      }
      await writeFile(target, html.replaceAll('__ORBIS_API__', apiBase), 'utf8');
      console.log(`[postbuild] legacy ${from} → dist/${to}（ORBIS_API ${apiBase ? '已注入' : '留空 = 离线快照'}）`);
      continue;
    }
    await copyFile(src, target);
    console.log(`[postbuild] legacy ${from} → dist/${to}`);
  }

  // 3. assets：体积大，默认复用已有副本
  const assetsTarget = resolve(dist, 'assets');
  const force = process.env.FORCE_ASSETS === '1';
  if (force || !existsSync(assetsTarget)) {
    if (!existsSync(assetsSrc)) {
      throw new Error('缺少 assets 源目录');
    }
    await mkdir(assetsTarget, { recursive: true });
    await cp(assetsSrc, assetsTarget, { recursive: true, force: true });
    console.log('[postbuild] assets 已复制到 dist/assets');
  } else {
    console.log('[postbuild] dist/assets 已存在，跳过（FORCE_ASSETS=1 强制覆盖）');
  }

  // 4. 完整性校验
  const missing = [];
  for (const f of REQUIRED) {
    const p = resolve(dist, f);
    if (!existsSync(p) || (await stat(p)).size === 0) {
      missing.push(f);
    }
  }
  if (!existsSync(assetsTarget)) {
    missing.push('assets/');
  }
  if (missing.length) {
    throw new Error(`dist 不完整，缺少：${missing.join(', ')}`);
  }

  console.log(`[postbuild] dist 就绪：${(await dirSize(dist) / 1048576).toFixed(1)} MB`);
}

async function dirSize(dir) {
  let total = 0;
  const walk = async (d) => {
    for (const item of await readdir(d, { withFileTypes: true })) {
      const p = resolve(d, item.name);
      if (item.isDirectory()) {
        await walk(p);
      } else {
        try {
          total += (await stat(p)).size;
        } catch {
          /* 忽略读取失败的临时文件 */
        }
      }
    }
  };
  await walk(dir);
  return total;
}

main().catch((err) => {
  console.error('[postbuild] 失败：', err);
  process.exit(1);
});
