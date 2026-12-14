package com.orbis.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.orbis.mapper.OrbisAdminMapper;
import com.orbis.pojo.entity.OrbisAdmin;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** 启动时确保管理员账号存在（默认 admin / orbis2026），密码用 BCrypt 正确编码 */
@Slf4j
@Component
public class OrbisAdminInit implements CommandLineRunner {

    @Autowired private OrbisAdminMapper adminMapper;
    @Autowired private PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        try {
            LambdaQueryWrapper<OrbisAdmin> w = new LambdaQueryWrapper<>();
            w.eq(OrbisAdmin::getUsername, "admin");
            if (adminMapper.selectOne(w) == null) {
                OrbisAdmin a = new OrbisAdmin();
                a.setUsername("admin");
                a.setPassHash(encoder.encode("orbis2026"));
                adminMapper.insert(a);
                log.info("ORBIS 管理员账号已初始化：admin / orbis2026");
            }
        } catch (Exception e) {
            log.warn("管理员账号初始化跳过（数据库可能尚未建表）：{}", e.getMessage());
        }
    }
}
