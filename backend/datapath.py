#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""运行时数据目录的统一解析（项目与数据/数据库分离）。

优先级：
  1. 环境变量 ORBIS_DATA_DIR（绝对路径，或相对项目根目录的路径）
  2. backend/dataset.json 中的 data_dir（相对项目根目录的路径）
  3. 默认值 backend/data（兼容旧布局）

所有数据库（users.db / subs.db / admin.db）、JSON 快照（wb.json / trade.json /
fx.json / owid.json / dbnomics.json）以及缓存、暂存区、备份都放在这个目录下，
不再写进项目代码目录。
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def _resolve():
    raw = (os.environ.get("ORBIS_DATA_DIR") or "").strip()
    if not raw:
        cfg = os.path.join(HERE, "dataset.json")
        if os.path.isfile(cfg):
            try:
                with open(cfg, encoding="utf-8") as f:
                    raw = (json.load(f).get("data_dir") or "").strip()
            except (OSError, ValueError):
                raw = ""
    if raw:
        p = os.path.expanduser(raw)
        if not os.path.isabs(p):
            p = os.path.join(ROOT, p)
        return os.path.normpath(os.path.abspath(p))
    return os.path.join(HERE, "data")


DATA = _resolve()


def ensure():
    os.makedirs(DATA, exist_ok=True)
    return DATA
