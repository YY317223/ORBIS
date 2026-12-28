# -*- coding: utf-8 -*-
"""统一 JSON 序列化（对应自定义 ObjectMapper）：

- UTF-8 不转义中文；禁止 NaN/Infinity（非法 JSON 会导致前端解析失败）
- 日期/时间统一 ISO 8601 字符串
- 集合统一转数组
- 雪花 ID 等大整数一律由调用方以字符串输出，避免前端 Number 精度丢失
"""
import json
from datetime import date, datetime, timedelta, timezone


def _default(o):
    if isinstance(o, (datetime, date)):
        return o.isoformat()
    if isinstance(o, (set, frozenset)):
        return sorted(o)
    raise TypeError("Object of type %s is not JSON serializable" % type(o).__name__)


def dumps(obj, **kw):
    kw.setdefault("ensure_ascii", False)
    kw.setdefault("allow_nan", False)
    kw.setdefault("separators", (",", ":"))
    return json.dumps(obj, default=_default, **kw)


def iso_now_cn():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")
