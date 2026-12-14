package com.orbis.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Web 层配置：仅保留 CORS，且只用于本地开发。
 *
 * <p>前后端已分离：页面由 nginx 托管、/api 反代到本服务，生产环境同源，不需要 CORS。
 * 这里放行 localhost 是为了本地用 Vite（5173）直连后端（8081）调试时仍能带 Cookie。</p>
 *
 * <p>页面短路由（/admin、/atlas、/login、/auth）已交给 nginx 处理，
 * 后端不再 forward 到 html。</p>
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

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
