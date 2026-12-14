package com.orbis.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.orbis.mapper.OrbisSubMapper;
import com.orbis.pojo.entity.OrbisSub;
import com.orbis.util.OrbisUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/** 数据变化订阅：订阅/退订/列表，落 MySQL */
@Slf4j
@Service
public class OrbisSubService {

    @Autowired private OrbisSubMapper subMapper;

    /** 订阅：合并已有国家，返回 {ok:true,email,codes,watched,is_new,token} */
    public Map<String, Object> subscribe(String emailRaw, List<String> codesRaw) {
        String email = emailRaw == null ? "" : emailRaw.trim().toLowerCase();
        if (!email.contains("@") || email.length() < 5 || !email.split("@")[1].contains(".")) {
            return OrbisUtil.fail("error", "邮箱格式不对");
        }
        LinkedHashSet<String> codes = new LinkedHashSet<>();
        for (Object x : codesRaw == null ? Collections.<String>emptyList() : codesRaw) {
            String c = String.valueOf(x).trim().toUpperCase();
            if (!c.isEmpty()) {
                codes.add(c);
            }
        }
        if (codes.size() > 60) {
            return OrbisUtil.fail("error", "一次最多订阅 60 个国家");
        }
        if (codes.isEmpty()) {
            return OrbisUtil.fail("error", "先选几个国家");
        }

        LambdaQueryWrapper<OrbisSub> w = new LambdaQueryWrapper<>();
        w.eq(OrbisSub::getEmail, email);
        OrbisSub old = subMapper.selectOne(w);
        boolean isNew = old == null;
        String token;
        LinkedHashSet<String> merged = new LinkedHashSet<>(codes);
        if (old != null) {
            token = old.getToken();
            for (String c : (old.getCodes() == null ? "" : old.getCodes()).split(",")) {
                if (!c.trim().isEmpty()) {
                    merged.add(c.trim());
                }
            }
            old.setCodes(String.join(",", merged));
            subMapper.updateById(old);
        } else {
            token = OrbisUtil.token();
            OrbisSub s = new OrbisSub(null, email, String.join(",", merged), token, OrbisUtil.now());
            subMapper.insert(s);
        }
        List<String> finalCodes = new ArrayList<>(merged);
        return OrbisUtil.ok("email", email, "codes", finalCodes, "watched", finalCodes.size(),
                "is_new", isNew, "token", token, "mail", "outbox", "confirm", "skip");
    }

    /** 退订：按 token 或 email 删除 */
    public int unsubscribe(String token, String email) {
        LambdaQueryWrapper<OrbisSub> w = new LambdaQueryWrapper<>();
        if (token != null && !token.trim().isEmpty()) {
            w.eq(OrbisSub::getToken, token.trim());
        } else if (email != null && !email.trim().isEmpty()) {
            w.eq(OrbisSub::getEmail, email.trim().toLowerCase());
        } else {
            return 0;
        }
        return subMapper.delete(w);
    }

    public List<Map<String, Object>> rows(int limit) {
        List<Map<String, Object>> out = new ArrayList<>();
        LambdaQueryWrapper<OrbisSub> w = new LambdaQueryWrapper<>();
        w.orderByDesc(OrbisSub::getId).last("LIMIT " + Math.max(1, Math.min(limit, 500)));
        for (OrbisSub s : subMapper.selectList(w)) {
            Map<String, Object> m = new HashMap<>();
            m.put("email", s.getEmail());
            m.put("codes", s.getCodes());
            m.put("created", s.getCreated());
            out.add(m);
        }
        return out;
    }

    public long count() {
        return subMapper.selectCount(null);
    }
}
