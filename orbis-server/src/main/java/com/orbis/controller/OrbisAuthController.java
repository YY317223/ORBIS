package com.orbis.controller;

import com.orbis.pojo.entity.OrbisUser;
import com.orbis.service.OrbisAuthService;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * ORBIS 用户接口（对齐原 /api/auth/*）。
 * 用 HttpOnly Cookie 传递会话，和原版前端一致。
 */
@RestController
public class OrbisAuthController {

    @Autowired private OrbisAuthService auth;

    @PostMapping("/api/auth/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody(required = false) Map<String, Object> body) {
        body = body == null ? Map.of() : body;
        Map<String, Object> r = auth.register(str(body.get("email")), str(body.get("password")));
        // 注册后直接登录，省一次输入（和原版一致）
        if (Boolean.TRUE.equals(r.get("ok"))) {
            Map<String, Object> login = auth.login(str(body.get("email")), str(body.get("password")), true);
            if (Boolean.TRUE.equals(login.get("ok"))) {
                return withCookie(login, OrbisUtil.COOKIE_USER, str(login.get("token")), null);
            }
        }
        return ResponseEntity.ok(r);
    }

    @PostMapping("/api/auth/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody(required = false) Map<String, Object> body) {
        body = body == null ? Map.of() : body;
        boolean remember = !Boolean.FALSE.equals(body.get("remember"));
        Map<String, Object> r = auth.login(str(body.get("email")), str(body.get("password")), remember);
        if (!Boolean.TRUE.equals(r.get("ok"))) {
            return ResponseEntity.status(401).body(r);
        }
        Integer maxAge = remember ? null : 86400;
        return withCookie(r, OrbisUtil.COOKIE_USER, str(r.get("token")), maxAge);
    }

    @PostMapping("/api/auth/logout")
    public ResponseEntity<Map<String, Object>> logout(@CookieValue(value = OrbisUtil.COOKIE_USER, required = false) String token) {
        auth.logout(token);
        return withCookie(OrbisUtil.ok(), OrbisUtil.COOKIE_USER, "", 0);
    }

    @GetMapping("/api/auth/me")
    public Map<String, Object> me(@CookieValue(value = OrbisUtil.COOKIE_USER, required = false) String token) {
        OrbisUser u = auth.userByToken(token);
        if (u == null) {
            return OrbisUtil.fail("error", "未登录");
        }
        return OrbisUtil.ok("user", auth.publicUser(u));
    }

    @PostMapping("/api/auth/buy")
    public Map<String, Object> buy(@CookieValue(value = OrbisUtil.COOKIE_USER, required = false) String token) {
        return auth.buyMember(token);
    }

    private ResponseEntity<Map<String, Object>> withCookie(Map<String, Object> body, String name, String value, Integer maxAge) {
        String header = OrbisUtil.cookieHeader(name, value == null ? "" : value, maxAge);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, header).body(body);
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}
