# -*- coding: utf-8 -*-
"""统一错误类型：业务/校验/鉴权错误统一抛出，由 app.Handler 的全局异常处理转成 JSON。"""


class HTTPError(Exception):
    def __init__(self, status=400, code="BAD_REQUEST", message="请求错误", fields=None):
        super().__init__(message)
        self.status = int(status)
        self.code = code
        self.message = message
        self.fields = fields or {}
