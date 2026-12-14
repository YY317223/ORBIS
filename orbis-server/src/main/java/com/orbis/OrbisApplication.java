package com.orbis;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * ORBIS 星球数据平台 · 应用入口。
 *
 * <p>技术栈：Spring Boot 2.7 + MyBatis-Plus + MySQL + BCrypt。
 * 前端页面由 src/main/resources/static 同源托管，接口统一挂在 /api/* 下。</p>
 */
@SpringBootApplication
public class OrbisApplication {

    public static void main(String[] args) {
        SpringApplication.run(OrbisApplication.class, args);
    }
}
