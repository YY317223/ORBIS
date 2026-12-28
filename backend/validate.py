# -*- coding: utf-8 -*-
"""参数校验器（对应 Bean Validation：@NotNull / @Size / @Pattern）。

校验失败抛出 HTTPError(422, "VALIDATION_ERROR", ..., fields=...)。
"""
import re

from errors import HTTPError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ISO3_RE = re.compile(r"^[A-Za-z]{3}$")
METRIC_KEYS = ("pop", "gdp", "pc", "exports", "imports")


def _fail(field, message):
    raise HTTPError(422, "VALIDATION_ERROR", message, {field: message})


def require_object(body, what="请求体"):
    if not isinstance(body, dict):
        raise HTTPError(400, "BAD_REQUEST", "%s 必须是 JSON 对象" % what)
    return body


def email(value):
    text = (value or "").strip().lower() if isinstance(value, str) else ""
    if not text:
        _fail("email", "邮箱不能为空")
    if not EMAIL_RE.match(text):
        _fail("email", "邮箱格式不正确")
    if len(text) > 254:
        _fail("email", "邮箱太长")
    return text


def password(value):
    if not isinstance(value, str) or len(value) < 6:
        _fail("password", "密码至少 6 位")
    if len(value) > 128:
        _fail("password", "密码太长（最多 128 位）")
    return value


def code(value):
    text = str(value or "").strip()
    if not re.match(r"^\d{6}$", text):
        _fail("code", "请输入 6 位数字验证码")
    return text


def iso3(value):
    text = value.strip().upper() if isinstance(value, str) else ""
    if not ISO3_RE.match(text):
        _fail("iso3", "国家代码必须是 3 位字母")
    return text


def metrics(value):
    if value is None:
        return list(METRIC_KEYS)
    if not isinstance(value, list):
        _fail("metrics", "metrics 必须是数组")
    out = []
    for item in value:
        if not isinstance(item, str) or item not in METRIC_KEYS:
            _fail("metrics", "不支持的指标：%s" % item)
        if item not in out:
            out.append(item)
    if not out:
        _fail("metrics", "至少勾选一个指标")
    return out


def codes(value, max_n=60):
    if value is None:
        value = []
    if not isinstance(value, list):
        _fail("codes", "codes 必须是数组")
    out = []
    for item in value:
        text = str(item).strip().upper()
        if len(text) != 3 or not text.isalpha():
            _fail("codes", "国家代码格式不正确：%s" % item)
        if text not in out:
            out.append(text)
    if len(out) > max_n:
        _fail("codes", "一次最多订阅 %d 个国家" % max_n)
    return out


def pagination(query, default_size=20, max_size=100):
    """解析 ?page=&size=，返回 (page, size)。非法时返回 422。"""
    def one(key, default):
        vals = (query or {}).get(key)
        return (vals[0] if vals else default)
    try:
        page = int(one("page", 1))
        size = int(one("size", default_size))
    except (TypeError, ValueError):
        raise HTTPError(422, "VALIDATION_ERROR", "page/size 必须是整数")
    if page < 1:
        raise HTTPError(422, "VALIDATION_ERROR", "page 必须 >= 1")
    if size < 1 or size > max_size:
        raise HTTPError(422, "VALIDATION_ERROR", "size 必须在 1–%d 之间" % max_size)
    return page, size
