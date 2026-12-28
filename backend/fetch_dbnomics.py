#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""DBnomics 聚合平台备用通道（方案 3）。

数据源仍是 World Bank WDI，走 DBnomics v22 REST：
  https://api.db.nomics.world/v22/series/WB/WDI?dimensions={"indicator":["SP.POP.TOTL"]}&observations=1&limit=1000
与 fetch_wb.py 口径一致（同 10 个指标），但更新滞后（约 2023），定位：
  - 世行 API 失败/限流时的备用快照；
  - 离线底库（写 backend/data/dbnomics.json，断网可读）。

CLI：
  python3 fetch_dbnomics.py              # 拉取全部 10 个指标
  python3 fetch_dbnomics.py --only le    # 只拉指定指标（验证用）
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

from datapath import DATA  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(DATA, "dbnomics.json")

BASE = "https://api.db.nomics.world/v22/series/WB/WDI"
UA = "ORBIS/1.0 (own data service; contact admin)"
Y0, Y1 = 2000, 2025
YEARS = list(range(Y0, Y1 + 1))
CODES = {
    "gdp": "NY.GDP.MKTP.CD",
    "pc": "NY.GDP.PCAP.CD",
    "pop": "SP.POP.TOTL",
    "le": "SP.DYN.LE00.IN",
    "a0": "SP.POP.0014.TO.ZS",
    "a65": "SP.POP.65UP.TO.ZS",
    "urb": "SP.URB.TOTL.IN.ZS",
    "agr": "NV.AGR.TOTL.ZS",
    "ind": "NV.IND.TOTL.ZS",
    "srv": "NV.SRV.TOTL.ZS",
}
IND = list(CODES.keys())


def _now():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def _get(indicator, timeout=90, tries=3):
    dims = urllib.parse.quote(json.dumps({"indicator": [indicator]}))
    url = "%s?dimensions=%s&observations=1&limit=1000" % (BASE, dims)
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            last = e
            if i < tries - 1:
                time.sleep(4 * (i + 1))
    raise RuntimeError("DBnomics 抓取失败 %s: %s" % (indicator, str(last)[:100]))


def parse_indicator(j, key):
    """{iso3: [series 2000..2025]}，只保留 3 位字母 ISO。"""
    out = {}
    docs = ((j.get("series") or {}).get("docs")) or []
    for d in docs:
        dims = d.get("dimensions") or {}
        iso = str(dims.get("country") or "").strip().upper()
        if len(iso) != 3 or not iso.isalpha():
            continue
        periods = d.get("period") or []
        values = d.get("value") or []
        arr = out.get(iso)
        if arr is None:
            arr = [None] * len(YEARS)
            out[iso] = arr
        for p, v in zip(periods, values):
            try:
                y = int(str(p)[:4])
            except (TypeError, ValueError):
                continue
            if y < Y0 or y > Y1 or v is None:
                continue
            try:
                arr[y - Y0] = float(v)
            except (TypeError, ValueError):
                continue
    return {k: v for k, v in out.items() if any(x is not None for x in v)}


def build(indicators=None, verbose=True):
    keys = [k for k in (indicators or IND) if k in CODES]
    countries = {}
    for key in keys:
        t0 = time.time()
        j = _get(CODES[key])
        part = parse_indicator(j, key)
        for iso, arr in part.items():
            c = countries.get(iso)
            if c is None:
                c = countries[iso] = {}
            c[key] = arr
        if verbose:
            print("  %s %s: %d countries, %.1fs" % (
                key, CODES[key], len(part), time.time() - t0))
        time.sleep(0.4)
    clean = {}
    for iso, d in countries.items():
        d2 = {k: v for k, v in d.items() if any(x is not None for x in v)}
        if d2:
            clean[iso] = d2
    doc = {"fetched_at": _now(),
           "source": "DBnomics · WB/WDI（World Bank WDI 备用通道）",
           "indicators": keys, "years": YEARS, "countries": clean}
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


def merge_into(doc, dnb=None, allowed=None):
    """把 DBnomics 的指标填进 wb 文档：只填 None，不覆盖已有值。"""
    if dnb is None:
        dnb = load()
    if not dnb:
        return {"filled": 0, "added": 0}
    years = [int(y) for y in (doc.get("years") or [])]
    idx = {y: i for i, y in enumerate(years)}
    dyears = [int(y) for y in (dnb.get("years") or [])]
    didx = {y: i for i, y in enumerate(dyears)}
    countries = doc.setdefault("countries", {})
    filled = added = 0
    for iso, data in (dnb.get("countries") or {}).items():
        if not isinstance(data, dict):
            continue
        c = countries.get(iso)
        new_country = False
        if c is None:
            if allowed is not None and iso not in allowed:
                continue
            c = countries[iso] = {}
            new_country = True
        touched = new_country
        for key, arr in data.items():
            if key not in CODES or not isinstance(arr, list):
                continue
            dst = c.get(key)
            if not isinstance(dst, list) or len(dst) != len(years):
                # 只有确实有可填年份时才建数组
                has = False
                for y in years:
                    j = didx.get(y)
                    if j is not None and j < len(arr) and arr[j] is not None:
                        has = True
                        break
                if not has:
                    continue
                dst = [None] * len(years)
                c[key] = dst
            for y in years:
                j = didx.get(y)
                if j is None or j >= len(arr) or arr[j] is None:
                    continue
                i = idx.get(y)
                if i is None:
                    continue
                if dst[i] is None:
                    dst[i] = arr[j]
                    filled += 1
                    touched = True
        if new_country:
            if not touched or not c:
                countries.pop(iso, None)
            else:
                added += 1
    return {"filled": filled, "added": added}


def main(argv):
    only = None
    if "--only" in argv:
        i = argv.index("--only")
        only = [x for x in argv[i + 1:] if not x.startswith("--")]
    doc = build(only)
    print("dbnomics: %d countries, %d indicators, %d bytes" % (
        len(doc["countries"]), len(doc["indicators"]), os.path.getsize(OUT)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
