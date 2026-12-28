# -*- coding: utf-8 -*-
"""JWT（HS256，纯标准库实现）。

- 密钥首次运行时随机生成并保存到 <数据目录>/jwt_secret（不入库）
- payload 里同时带 sid：JWT 只是会话凭证的签名封装，退出登录时删除
  sessions 表记录即可让对应 JWT 立即失效（弥补 JWT 无状态的缺点）
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time

from datapath import DATA

ALG = "HS256"
ISS = "orbis"
_lock = threading.Lock()
_secret_cache = None


def _secret():
    global _secret_cache
    if _secret_cache:
        return _secret_cache
    with _lock:
        if _secret_cache:
            return _secret_cache
        path = os.path.join(DATA, "jwt_secret")
        try:
            with open(path, "r", encoding="utf-8") as f:
                s = f.read().strip()
            if len(s) >= 32:
                _secret_cache = s
                return s
        except OSError:
            pass
        os.makedirs(DATA, exist_ok=True)
        s = secrets.token_urlsafe(48)
        with open(path, "w", encoding="utf-8") as f:
            f.write(s)
        _secret_cache = s
        return s


def _b64e(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64d(text):
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode((text + pad).encode("ascii"))


def encode(payload, ttl_seconds):
    now = int(time.time())
    body = dict(payload)
    body.setdefault("iss", ISS)
    body["iat"] = now
    body["exp"] = now + int(ttl_seconds)
    body["jti"] = secrets.token_hex(8)
    header = {"alg": ALG, "typ": "JWT"}
    head = _b64e(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    data = _b64e(json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    signing = (head + "." + data).encode("ascii")
    sig = hmac.new(_secret().encode("utf-8"), signing, hashlib.sha256).digest()
    return head + "." + data + "." + _b64e(sig)


def decode(token):
    if not token or token.count(".") != 2:
        raise ValueError("invalid token")
    head, data, sig = token.split(".")
    try:
        header = json.loads(_b64d(head).decode("utf-8"))
    except Exception:
        raise ValueError("invalid token header")
    if header.get("alg") != ALG:
        raise ValueError("unsupported token algorithm")
    expect = _b64e(hmac.new(_secret().encode("utf-8"),
                            (head + "." + data).encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(expect, sig):
        raise ValueError("bad signature")
    try:
        payload = json.loads(_b64d(data).decode("utf-8"))
    except Exception:
        raise ValueError("invalid token payload")
    if payload.get("iss") != ISS:
        raise ValueError("invalid issuer")
    if int(payload.get("exp") or 0) <= int(time.time()):
        raise ValueError("token expired")
    return payload


def sid_from_token(token):
    """兼容新旧凭证：形如 a.b.c 的按 JWT 解析取 sid，否则当作原始 session token。"""
    if not token:
        return None
    if token.count(".") == 2:
        try:
            return decode(token).get("sid")
        except ValueError:
            return None
    return token
