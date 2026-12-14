package com.orbis.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * 通用 Bean：密码编码器。
 *
 * <p>原 Python 版用 scrypt 存密码，迁移到 Java 后统一改为 BCrypt；
 * 新注册用户与启动时初始化的管理员都走这个 Bean。</p>
 */
@Configuration
public class BeanConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
