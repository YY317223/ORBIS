#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""OWID 离线数据集接入（方案 3 / 方案 4）。

数据：Our World in Data 的 life-expectancy.csv（预期寿命，来源 UN WPP / HMD）。
为什么接：世行 API 不可用、或世行未收录的国家/地区（西撒哈拉、安圭拉、库克群岛等
data.js 里存在但 wb.json 没有的国家）可以作为离线底库补上预期寿命。

产物：
  backend/data/owid/life-expectancy.csv   原始 CSV（离线底库，可断网解析）
  backend/data/owid.json                  对齐到 2000-2025 年份轴的 {iso3: [le...]}

CLI：
  python3 fetch_owid.py            # 本地 CSV 不存在时才下载
  python3 fetch_owid.py --refresh  # 强制重新下载
  python3 fetch_owid.py --offline  # 只用本地 CSV，不联网
"""
import csv
import json
import os
import shutil
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

from datapath import DATA  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OWID_DIR = os.path.join(DATA, "owid")
CSV = os.path.join(OWID_DIR, "life-expectancy.csv")
OUT = os.path.join(DATA, "owid.json")

URL = "https://ourworldindata.org/grapher/life-expectancy.csv"
UA = "ORBIS/1.0 (own data service; contact admin)"
Y0, Y1 = 2000, 2025
YEARS = list(range(Y0, Y1 + 1))
INDICATOR = "le"


def _now():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def download(refresh=False, timeout=180, tries=3):
    """确保本地 CSV 存在；默认离线优先（有文件就不联网）。"""
    if os.path.exists(CSV) and os.path.getsize(CSV) > 0 and not refresh:
        return CSV
    os.makedirs(OWID_DIR, exist_ok=True)
    last = None
    for i in range(tries):
        tmp = CSV + ".tmp"
        try:
            req = urllib.request.Request(URL, headers={"User-Agent": UA, "Accept": "text/csv"})
            with urllib.request.urlopen(req, timeout=timeout) as r, open(tmp, "wb") as f:
                shutil.copyfileobj(r, f)
            if os.path.getsize(tmp) < 1024:
                raise RuntimeError("下载内容过小")
            os.replace(tmp, CSV)
            return CSV
        except Exception as e:  # noqa: BLE001
            last = e
            if i < tries - 1:
                time.sleep(3 * (i + 1))
    raise RuntimeError("OWID 预期寿命下载失败: %s" % str(last)[:120])


def parse(path=None):
    """解析 CSV -> {iso3: [le 2000..2025]}；只保留 3 位字母 ISO 代码（排除 OWID_ 聚合）。"""
    path = path or CSV
    out = {}
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = (row.get("Code") or "").strip().upper()
            if len(code) != 3 or not code.isalpha():
                continue
            try:
                y = int(str(row.get("Year") or "").strip())
                v = float(row.get("Life expectancy"))
            except (TypeError, ValueError):
                continue
            if y < Y0 or y > Y1 or v != v:
                continue
            arr = out.get(code)
            if arr is None:
                arr = [None] * len(YEARS)
                out[code] = arr
            arr[y - Y0] = round(v, 4)
    return {k: v for k, v in out.items() if any(x is not None for x in v)}


def build(refresh=False, offline=False):
    if offline:
        if not os.path.exists(CSV):
            raise RuntimeError("本地缺少 %s（方案 4 离线底库）" % CSV)
        path = CSV
    else:
        path = download(refresh=refresh)
    countries = parse(path)
    doc = {"fetched_at": _now(),
           "source": "Our World in Data · life-expectancy.csv（UN WPP / HMD）",
           "indicator": INDICATOR, "years": YEARS, "countries": countries}
    os.makedirs(DATA, exist_ok=True)
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, OUT)
    return doc


def load():
    try:
        with open(OUT, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else None
    except (OSError, json.JSONDecodeError):
        return None


def merge_into(doc, owid=None, allowed=None):
    """把 OWID 的 le 填进 wb 文档，只填空值，不覆盖世行已有值。

    allowed: 允许新增的国家集合（通常传 diffdata.names() 的键），
    防止把 BES/BLM/REU 等不在 data.js 里的地区加进 wb 文档。
    返回 {"filled": 填入的年份数, "added": 新增国家数}。
    """
    if owid is None:
        owid = load()
    if not owid:
        return {"filled": 0, "added": 0}
    years = [int(y) for y in (doc.get("years") or [])]
    idx = {y: i for i, y in enumerate(years)}
    oyears = [int(y) for y in (owid.get("years") or [])]
    oidx = {y: i for i, y in enumerate(oyears)}
    countries = doc.setdefault("countries", {})
    filled = added = 0
    for iso, arr in (owid.get("countries") or {}).items():
        if not isinstance(arr, list):
            continue
        c = countries.get(iso)
        new_country = False
        if c is None:
            if allowed is not None and iso not in allowed:
                continue
            # 先算这个国家有没有可填的值，避免建空记录
            has = False
            for y in years:
                j = oidx.get(y)
                if j is not None and j < len(arr) and arr[j] is not None:
                    has = True
                    break
            if not has:
                continue
            c = countries[iso] = {}
            new_country = True
        le = c.get("le")
        if not isinstance(le, list) or len(le) != len(years):
            has = False
            for y in years:
                j = oidx.get(y)
                if j is not None and j < len(arr) and arr[j] is not None:
                    has = True
                    break
            if not has:
                if new_country:
                    countries.pop(iso, None)
                continue
            le = [None] * len(years)
            c["le"] = le
        for y in years:
            j = oidx.get(y)
            if j is None or j >= len(arr) or arr[j] is None:
                continue
            i = idx.get(y)
            if i is None:
                continue
            if le[i] is None:
                le[i] = arr[j]
                filled += 1
        if new_country:
            added += 1
    return {"filled": filled, "added": added}


def main(argv):
    doc = build(refresh="--refresh" in argv, offline="--offline" in argv)
    n = len(doc["countries"])
    yrs = sorted({y for arr in doc["countries"].values()
                  for y, v in zip(YEARS, arr) if v is not None})
    print("owid le: %d countries, %d-%d, %d bytes" % (
        n, yrs[0] if yrs else 0, yrs[-1] if yrs else 0, os.path.getsize(OUT)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
