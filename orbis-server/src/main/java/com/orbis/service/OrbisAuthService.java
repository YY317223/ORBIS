package com.orbis.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.orbis.mapper.OrbisSessionMapper;
import com.orbis.mapper.OrbisUserMapper;
import com.orbis.pojo.entity.OrbisSession;
import com.orbis.pojo.entity.OrbisUser;
import com.orbis.util.OrbisUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * ORBIS 真实账号系统。
 * 原 Python 版用 scrypt + SQLite session；这里改用脚手架现成的 BCrypt + MySQL，
 * 对外返回值（token/user/coins/member/since）保持一致。
 */
@Slf4j
@Service
public class OrbisAuthService {

    private static final Pattern EMAIL_RE = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    @Autowired private OrbisUserMapper userMapper;
    @Autowired private OrbisSessionMapper sessionMapper;
    @Autowired private PasswordEncoder passwordEncoder;

    /** 对外公开的用户信息（不含密码哈希） */
    public Map<String, Object> publicUser(OrbisUser u) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", u.getId());
        m.put("email", u.getEmail());
        m.put("coins", u.getCoins());
        m.put("member", u.getMember() != null && u.getMember() == 1);
        m.put("since", u.getSince());
        return m;
    }

    /** 注册：成功返回 {ok:true,user}，失败返回 {ok:false,error} */
    public Map<String, Object> register(String email, String password) {
        email = email == null ? "" : email.trim().toLowerCase();
        password = password == null ? "" : password;
        if (!EMAIL_RE.matcher(email).matches()) {
            return fail("邮箱格式不正确");
        }
        if (password.length() < 6) {
            return fail("密码至少 6 位");
        }
        if (password.length() > 128) {
            return fail("密码太长（最多 128 位）");
        }
        if (findByEmail(email) != null) {
            return fail("这个邮箱已注册，请直接登录");
        }
        try {
            OrbisUser u = new OrbisUser();
            u.setEmail(email);
            u.setPassHash(passwordEncoder.encode(password));
            u.setCoins(100);
            u.setMember(0);
            u.setCreated(OrbisUtil.now());
            userMapper.insert(u);
            return ok("user", publicUser(u));
        } catch (Exception e) {
            log.warn("注册失败: {}", e.getMessage());
            return fail("这个邮箱已注册，请直接登录");
        }
    }

    /** 登录：成功返回 {ok:true,token,user,expires}，失败返回 {ok:false,error} */
    public Map<String, Object> login(String email, String password, boolean remember) {
        email = email == null ? "" : email.trim().toLowerCase();
        OrbisUser u = findByEmail(email);
        if (u == null || !passwordEncoder.matches(password == null ? "" : password, u.getPassHash())) {
            return fail("邮箱或密码不正确");
        }
        String token = OrbisUtil.token();
        int days = remember ? 30 : 1;
        String expires = OrbisUtil.now(); // 用创建时间 + 天数字符串近似，具体过期判断在 session 里做
        OrbisSession s = new OrbisSession();
        s.setToken(token);
        s.setUserId(u.getId());
        s.setCreated(expires);
        s.setExpires(java.time.LocalDateTime.now(java.time.ZoneOffset.ofHours(8))
                .plusDays(days).format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss")));
        sessionMapper.insert(s);
        Map<String, Object> out = ok("token", token, "user", publicUser(u), "expires", s.getExpires());
        out.put("remember", remember);
        return out;
    }

    public void logout(String token) {
        if (StringUtils.hasText(token)) {
            sessionMapper.deleteById(token);
        }
    }

    /** 由 cookie token 找用户；过期则清除并返回 null */
    public OrbisUser userByToken(String token) {
        if (!StringUtils.hasText(token)) {
            return null;
        }
        OrbisSession s = sessionMapper.selectById(token);
        if (s == null || OrbisUtil.expired(s.getExpires())) {
            if (s != null) {
                sessionMapper.deleteById(token);
            }
            return null;
        }
        return userMapper.selectById(s.getUserId());
    }

    /** 购买会员：扣 39 币开通 */
    public Map<String, Object> buyMember(String token) {
        OrbisUser u = userByToken(token);
        if (u == null) {
            return fail("请先登录");
        }
        if (u.getMember() != null && u.getMember() == 1) {
            return fail("你已是完整版会员");
        }
        if (u.getCoins() == null || u.getCoins() < 39) {
            return fail("虚拟币不足，需 39，当前 " + (u.getCoins() == null ? 0 : u.getCoins()));
        }
        u.setCoins(u.getCoins() - 39);
        u.setMember(1);
        u.setSince(OrbisUtil.now());
        userMapper.updateById(u);
        return ok("user", publicUser(u));
    }

    private OrbisUser findByEmail(String email) {
        LambdaQueryWrapper<OrbisUser> w = new LambdaQueryWrapper<>();
        w.eq(OrbisUser::getEmail, email);
        return userMapper.selectOne(w);
    }

    private Map<String, Object> ok(Object... kv) {
        return OrbisUtil.ok(kv);
    }

    private Map<String, Object> fail(Object... kv) {
        return OrbisUtil.fail(kv);
    }
}
