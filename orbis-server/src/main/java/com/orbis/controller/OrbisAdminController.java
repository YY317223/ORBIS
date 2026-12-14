package com.orbis.controller;

import com.orbis.service.OrbisAdminService;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 管理后台接口（对齐原 /api/admin/*）。
 * 除 login 外，全部要求 orbis_admin Cookie 有效。
 */
@RestController
@RequestMapping("/api/admin")
public class OrbisAdminController {

    @Autowired private OrbisAdminService admin;
    @Autowired private com.orbis.pipeline.DataPipelineService pipeline;

    /** 未登录统一响应 */
    private Map<String, Object> unauth() {
        return OrbisUtil.fail("error", "未登录或会话失效", "code", 401);
    }

    @GetMapping("/login")
    public Map<String, Object> loginStatus(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        return OrbisUtil.ok("ok", true, "authed", admin.valid(token));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody(required = false) Map<String, Object> body) {
        body = body == null ? Map.of() : body;
        Map<String, Object> r = admin.login(str(body.get("username")), str(body.get("password")));
        if (!Boolean.TRUE.equals(r.get("ok"))) {
            return ResponseEntity.status(401).body(r);
        }
        String h = OrbisUtil.cookieHeader(OrbisUtil.COOKIE_ADMIN, str(r.get("token")), 12 * 3600);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, h).body(r);
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        admin.logout(token);
        String h = OrbisUtil.cookieHeader(OrbisUtil.COOKIE_ADMIN, "", 0);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, h).body(OrbisUtil.ok());
    }

    @GetMapping("/me")
    public Map<String, Object> me(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        return admin.valid(token) ? OrbisUtil.ok("admin", true) : unauth();
    }

    @GetMapping("/overview")
    public Map<String, Object> overview(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        return admin.valid(token) ? admin.overview() : unauth();
    }

    @GetMapping("/users")
    public Map<String, Object> users(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                     @RequestParam(defaultValue = "1") int page,
                                     @RequestParam(defaultValue = "20") int size,
                                     @RequestParam(required = false) String q) {
        return admin.valid(token) ? admin.users(page, size, q) : unauth();
    }

    @GetMapping("/subscriptions")
    public Map<String, Object> subscriptions(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                             @RequestParam(defaultValue = "1") int page,
                                             @RequestParam(defaultValue = "20") int size,
                                             @RequestParam(required = false) String q) {
        return admin.valid(token) ? admin.subscriptions(page, size) : unauth();
    }

    @GetMapping("/data/status")
    public Map<String, Object> dataStatus(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        return admin.valid(token) ? admin.dataStatus() : unauth();
    }

    @GetMapping("/events")
    public Map<String, Object> events(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                      @RequestParam(defaultValue = "50") int limit) {
        return admin.valid(token) ? admin.events(limit) : unauth();
    }

    @GetMapping("/settings")
    public Map<String, Object> settings(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        if (!admin.valid(token)) {
            return unauth();
        }
        return OrbisUtil.ok("admin_user", "admin", "default_password", false, "mail", "outbox");
    }

    @PostMapping("/password")
    public Map<String, Object> password(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                        @RequestBody(required = false) Map<String, Object> body) {
        if (!admin.valid(token)) {
            return unauth();
        }
        body = body == null ? Map.of() : body;
        boolean ok = admin.changePassword(str(body.get("old")), str(body.get("new")));
        return ok ? OrbisUtil.ok() : OrbisUtil.fail("error", "修改失败，请检查旧密码与新密码（至少 8 位）");
    }

    @PostMapping("/username")
    public Map<String, Object> username(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                        @RequestBody(required = false) Map<String, Object> body) {
        if (!admin.valid(token)) {
            return unauth();
        }
        body = body == null ? Map.of() : body;
        boolean ok = admin.setUsername(str(body.get("username")), str(body.get("password")));
        return ok ? OrbisUtil.ok() : OrbisUtil.fail("error", "修改失败，请检查账号格式与密码");
    }

    @PostMapping("/subs/delete")
    public Map<String, Object> subsDelete(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                          @RequestBody(required = false) Map<String, Object> body) {
        if (!admin.valid(token)) {
            return unauth();
        }
        body = body == null ? Map.of() : body;
        return OrbisUtil.ok("ok", true);
    }

    /**
     * 手动触发数据抓取。
     *
     * <p>未配置可写数据目录时直接返回原因（jar 内数据只读）；
     * 配置后逐源抓取、校验、原子落盘并刷新缓存。
     *
     * @param source 可选，只抓单个源（WDI / FRANKFURTER）
     */
    @PostMapping("/data/refresh")
    public Map<String, Object> refresh(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token,
                                       @RequestParam(required = false) String source) {
        if (!admin.valid(token)) {
            return unauth();
        }
        return pipeline.run(source);
    }

    /** 查看上次抓取摘要。 */
    @GetMapping("/data/pipeline")
    public Map<String, Object> pipelineStatus(@CookieValue(value = OrbisUtil.COOKIE_ADMIN, required = false) String token) {
        if (!admin.valid(token)) {
            return unauth();
        }
        Map<String, Object> last = pipeline.lastRun();
        if (last == null || last.isEmpty()) {
            return OrbisUtil.ok("ok", true, "last_run", null, "message", "尚未执行过抓取");
        }
        return OrbisUtil.ok("ok", true, "last_run", last);
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}
