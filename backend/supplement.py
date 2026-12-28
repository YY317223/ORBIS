#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""离线/备用数据源合并（方案 3 + 方案 4）。

优先级：wb.json（正式快照）> dbnomics.json（备用通道）> owid.json（离线基线）。
规则：只补 None，不覆盖已有值；只新增 data.js 里存在的国家（diffdata.names()）。
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
from datapath import DATA  # noqa: E402
WB = os.path.join(DATA, "wb.json")


def _allowed():
    try:
        import diffdata
        return set(diffdata.names().keys())
    except Exception:  # noqa: BLE001
        return None


def merge_into(doc, allowed=None):
    """返回各来源的补入统计；单个补充源失败不影响主流程。"""
    import fetch_dbnomics
    import fetch_owid

    if allowed is None:
        allowed = _allowed()
    stats = {}
    try:
        stats["dbnomics"] = fetch_dbnomics.merge_into(doc, allowed=allowed)
    except Exception as e:  # noqa: BLE001
        stats["dbnomics"] = {"error": str(e)[:100]}
    try:
        stats["owid"] = fetch_owid.merge_into(doc, allowed=allowed)
    except Exception as e:  # noqa: BLE001
        stats["owid"] = {"error": str(e)[:100]}
    return stats


def offline_doc():
    """断网/世行 API 失败时的底库文档：wb.json + 离线补充。"""
    with open(WB, encoding="utf-8") as f:
        doc = json.load(f)
    merge_into(doc)
    return doc


def main():
    doc = offline_doc()
    stats = merge_into(doc)
    n = len(doc.get("countries") or {})
    print("offline doc: %d countries, stats=%s" % (n, stats))


if __name__ == "__main__":
    main()
