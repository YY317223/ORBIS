package com.orbis.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.orbis.mapper.OrbisAdminMapper;
import com.orbis.mapper.OrbisAdminSessionMapper;
import com.orbis.mapper.OrbisSessionMapper;
import com.orbis.mapper.OrbisUserMapper;
import com.orbis.pojo.entity.OrbisAdmin;
import com.orbis.pojo.entity.OrbisAdminSession;
import com.orbis.util.JsonData;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** 管理后台认证与数据查询 */
@Service
public class OrbisAdminService {

    @Autowired private OrbisAdminMapper adminMapper;
    @Autowired private OrbisAdminSessionMapper adminSessionMapper;
    @Autowired private OrbisUserMapper userMapper;
    @Autowired private OrbisSessionMapper sessionMapper;
    @Autowired private PasswordEncoder encoder;
    @Autowired private JsonData data;
    @Autowired private OrbisSubService subs;
    @Autowired private OrbisDataService dataSvc;

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    /** 管理员登录 */
    public Map<String, Object> login(String user, String password) {
        LambdaQueryWrapper<OrbisAdmin> w = new LambdaQueryWrapper<>();
        w.eq(OrbisAdmin::getUsername, user == null ? "" : user.trim().toLowerCase());
        OrbisAdmin admin = adminMapper.selectOne(w);
        boolean ok = admin != null && encoder.matches(password == null ? "" : password, admin.getPassHash());
        if (!ok) {
            return OrbisUtil.fail("error", "密码不正确");
        }
        String token = OrbisUtil.token();
        OrbisAdminSession s = new OrbisAdminSession();
        s.setToken(token);
        s.setCreated(OrbisUtil.now());
        s.setExpires(LocalDateTime.now(ZoneOffset.ofHours(8)).plusHours(12).format(FMT));
        adminSessionMapper.insert(s);
        return OrbisUtil.ok("token", token, "expires", s.getExpires(), "default_password", false);
    }

    public boolean valid(String token) {
        if (!StringUtils.hasText(token)) {
            return false;
        }
        OrbisAdminSession s = adminSessionMapper.selectById(token);
        if (s == null || OrbisUtil.expired(s.getExpires())) {
            return false;
        }
        return true;
    }

    public void logout(String token) {
        if (StringUtils.hasText(token)) {
            adminSessionMapper.deleteById(token);
        }
    }

    public boolean changePassword(String old, String newPwd) {
        if (newPwd == null || newPwd.length() < 8) {
            return false;
        }
        LambdaQueryWrapper<OrbisAdmin> w = new LambdaQueryWrapper<>();
        w.eq(OrbisAdmin::getUsername, "admin");
        OrbisAdmin a = adminMapper.selectOne(w);
        if (a == null || !encoder.matches(old == null ? "" : old, a.getPassHash())) {
            return false;
        }
        a.setPassHash(encoder.encode(newPwd));
        adminMapper.updateById(a);
        return true;
    }

    public boolean setUsername(String username, String password) {
        if (username == null || !username.matches("[a-z0-9_]{3,24}")) {
            return false;
        }
        LambdaQueryWrapper<OrbisAdmin> w = new LambdaQueryWrapper<>();
        w.eq(OrbisAdmin::getUsername, "admin");
        OrbisAdmin a = adminMapper.selectOne(w);
        if (a == null || !encoder.matches(password == null ? "" : password, a.getPassHash())) {
            return false;
        }
        a.setUsername(username);
        adminMapper.updateById(a);
        return true;
    }

    public Map<String, Object> overview() {
        Map<String, Object> out = OrbisUtil.ok(
                "users", userMapper.selectCount(null),
                "sessions", sessionMapper.selectCount(null),
                "subs", subs.count(),
                "sent", 0,
                "outbox", 0,
                "mail", "outbox",
                "admin_default_password", false);
        out.put("status", dataSvc.status());
        out.put("fetch", OrbisUtil.ok("fetching", false, "fx_fetching", false, "last_try", null, "error", null));
        return out;
    }

    public Map<String, Object> users(int page, int size, String q) {
        page = Math.max(1, page);
        size = Math.min(100, Math.max(1, size));
        long total = userMapper.selectCount(null);
        List<Map<String, Object>> rows = new ArrayList<>();
        LambdaQueryWrapper<com.orbis.pojo.entity.OrbisUser> w = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(q)) {
            w.like(com.orbis.pojo.entity.OrbisUser::getEmail, q);
        }
        w.orderByDesc(com.orbis.pojo.entity.OrbisUser::getId);
        w.last("LIMIT " + size + " OFFSET " + ((page - 1) * size));
        for (com.orbis.pojo.entity.OrbisUser u : userMapper.selectList(w)) {
            Map<String, Object> m = new HashMap<>();
            m.put("id", u.getId());
            m.put("email", u.getEmail());
            m.put("coins", u.getCoins());
            m.put("member", u.getMember() != null && u.getMember() == 1);
            m.put("since", u.getSince());
            m.put("created", u.getCreated());
            rows.add(m);
        }
        return OrbisUtil.ok("total", total, "page", page, "size", size, "rows", rows);
    }

    public Map<String, Object> subscriptions(int page, int size) {
        page = Math.max(1, page);
        size = Math.min(100, Math.max(1, size));
        List<Map<String, Object>> rows = subs.rows(size * page);
        int from = Math.min(rows.size(), (page - 1) * size);
        int to = Math.min(rows.size(), from + size);
        return OrbisUtil.ok("total", subs.count(), "page", page, "size", size,
                "rows", rows.subList(from, to));
    }

    public Map<String, Object> dataStatus() {
        Map<String, Object> wb = data.wb();
        Map<String, Object> fx = data.fx();
        Map<String, Object> wbPart = OrbisUtil.ok(
                "fetched_at", wb.get("fetched_at"),
                "source_updated", wb.get("source_updated"),
                "countries", ((Map<?, ?>) wb.getOrDefault("countries", Map.of())).size(),
                "events", ((List<?>) wb.getOrDefault("events", List.of())).size());
        Map<String, Object> fxPart = OrbisUtil.ok(
                "date", fx.get("date"), "updated", fx.get("updated"),
                "base", fx.get("base"), "source", fx.get("source"),
                "count", ((Map<?, ?>) fx.getOrDefault("currencies", Map.of())).size());
        return OrbisUtil.ok("wb", wbPart, "fx", fxPart);
    }

    public Map<String, Object> events(int limit) {
        List<?> ev = (List<?>) data.wb().getOrDefault("events", List.of());
        int n = Math.max(1, Math.min(200, limit));
        return OrbisUtil.ok("total", ev.size(), "rows", ev.subList(0, Math.min(n, ev.size())));
    }
}
