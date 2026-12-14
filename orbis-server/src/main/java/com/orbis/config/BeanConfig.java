package com.orbis.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * 通用 Bean：密码编码器 + 定时任务开关。
 *
 * <p>原 Python 版用 scrypt 存密码，迁移到 Java 后统一改为 BCrypt；
 * 新注册用户与启动时初始化的管理员都走这个 Bean。</p>
 *
 * <p>{@code @EnableScheduling} 供数据管线的 {@code @Scheduled} 抓取任务生效；
 * 任务本身有 {@code orbis.pipeline.enabled} 总开关，默认关闭。</p>
 */
@Configuration
@EnableScheduling
public class BeanConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
