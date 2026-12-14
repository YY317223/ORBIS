package com.orbis.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Web 层配置：
 * 1) 页面短路由 —— 对齐原 Python 版的 /admin、/atlas、/login、/auth；
 * 2) CORS —— 前端若单独起服务（如 VSCode Live Server）也能带 Cookie 调接口。
 *
 * <p>静态资源本身由 Spring Boot 的 static 目录自动托管，无需额外映射。</p>
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/admin").setViewName("forward:/admin.html");
        registry.addViewController("/admin/").setViewName("forward:/admin.html");
        registry.addViewController("/atlas").setViewName("forward:/atlas.html");
        // 登录与注册是同一页面（tabs 切换），/login 与 /auth 都指向 auth.html
        registry.addViewController("/login").setViewName("forward:/auth.html");
        registry.addViewController("/auth").setViewName("forward:/auth.html");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns("http://localhost:*", "http://127.0.0.1:*")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(3600);
    }
}
