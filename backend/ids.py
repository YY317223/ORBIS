# -*- coding: utf-8 -*-
"""雪花 ID（Snowflake）生成器。

64 位布局：1 位符号 + 41 位毫秒时间戳 + 10 位机器号 + 12 位序列号，
趋势递增、单机无中心依赖。对外一律转成字符串，避免 JavaScript 精度丢失。
"""
import os
import threading
import time

EPOCH_MS = 1704067200000  # 2024-01-01 00:00:00 UTC
WORKER_BITS = 10
SEQ_BITS = 12
MAX_SEQ = (1 << SEQ_BITS) - 1

_lock = threading.Lock()
_last_ts = -1
_seq = 0
_worker = int(os.environ.get("ORBIS_WORKER_ID") or (os.getpid() & ((1 << WORKER_BITS) - 1)))


def _next_ms(last):
    ts = int(time.time() * 1000)
    while ts <= last:
        time.sleep(0.001)
        ts = int(time.time() * 1000)
    return ts


def snowflake_id():
    global _last_ts, _seq
    with _lock:
        ts = int(time.time() * 1000)
        if ts < _last_ts:
            # 时钟回拨保护：沿用上次时间戳并推进序列，保证单调递增
            ts = _last_ts
        if ts == _last_ts:
            _seq = (_seq + 1) & MAX_SEQ
            if _seq == 0:
                ts = _next_ms(_last_ts)
        else:
            _seq = 0
        _last_ts = ts
        return ((ts - EPOCH_MS) << (WORKER_BITS + SEQ_BITS)) | (_worker << SEQ_BITS) | _seq


def snowflake_str():
    return str(snowflake_id())
