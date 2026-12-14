package com.orbis.util;

import javax.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

/** ORBIS 通用工具：时间格式、随机 token、Cookie 解析、响应包装 */
public final class OrbisUtil {

    public static final String COOKIE_USER = "orbis_sid";
    public static final String COOKIE_ADMIN = "orbis_admin";
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private static final SecureRandom RANDOM = new SecureRandom();

    private OrbisUtil() {}

    /** 东八区当前时间，ISO 风格字符串 */
    public static String now() {
        return LocalDateTime.now(ZoneOffset.ofHours(8)).format(FMT);
    }

    public static String token() {
        byte[] b = new byte[32];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    /** 解析 Cookie 头，取指定名字的值 */
    public static String cookie(HttpServletRequest req, String name) {
        String header = req.getHeader("Cookie");
        if (header == null || header.isEmpty()) {
            return null;
        }
        for (String part : header.split(";")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2 && kv[0].equals(name)) {
                return kv[1];
            }
        }
        return null;
    }

    /** 判断 expires 字符串是否已过期 */
    public static boolean expired(String expires) {
        if (expires == null || expires.isEmpty()) {
            return true;
        }
        try {
            return LocalDateTime.parse(expires, FMT).isBefore(LocalDateTime.now(ZoneOffset.ofHours(8)));
        } catch (Exception e) {
            return true;
        }
    }

    /** 生成 Set-Cookie 头；maxAge=0 表示删除 */
    public static String cookieHeader(String name, String value, Integer maxAge) {
        int age = maxAge == null ? 30 * 86400 : maxAge;
        return String.format("%s=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d", name, value, age);
    }

    /** Set-Cookie 响应头（Map 形式，方便 controller 统一设置） */
    public static Map<String, String> setCookie(String name, String value, Integer maxAge) {
        Map<String, String> h = new HashMap<>();
        h.put("Set-Cookie", cookieHeader(name, value, maxAge));
        return h;
    }

    /** 快速构造 {ok: true/false, ...} 响应，贴合原 Python 版结构 */
    public static Map<String, Object> ok(Object... kv) {
        Map<String, Object> m = new HashMap<>();
        m.put("ok", true);
        for (int i = 0; i + 1 < kv.length; i += 2) {
            m.put(String.valueOf(kv[i]), kv[i + 1]);
        }
        return m;
    }

    public static Map<String, Object> fail(Object... kv) {
        Map<String, Object> m = new HashMap<>();
        m.put("ok", false);
        for (int i = 0; i + 1 < kv.length; i += 2) {
            m.put(String.valueOf(kv[i]), kv[i + 1]);
        }
        return m;
    }
}
