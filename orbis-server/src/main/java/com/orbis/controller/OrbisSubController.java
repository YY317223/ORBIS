package com.orbis.controller;

import com.orbis.service.OrbisSubService;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** 订阅接口（对齐原 /api/subscribe、/api/unsubscribe、/api/subscriptions） */
@RestController
public class OrbisSubController {

    @Autowired private OrbisSubService subs;

    @PostMapping("/api/subscribe")
    public Map<String, Object> subscribe(@RequestBody(required = false) Map<String, Object> body) {
        body = body == null ? Map.of() : body;
        Object codes = body.get("codes");
        List<String> list = new java.util.ArrayList<>();
        if (codes instanceof List) {
            for (Object o : (List<?>) codes) {
                list.add(String.valueOf(o));
            }
        }
        return subs.subscribe(String.valueOf(body.get("email") == null ? "" : body.get("email")), list);
    }

    /** GET 版退订：带 token，返回 HTML 提示（原版返回页面） */
    @GetMapping(value = "/api/unsubscribe", produces = "text/html;charset=UTF-8")
    public String unsubscribeHtml(@RequestParam(required = false) String token,
                                  @RequestParam(required = false, defaultValue = "") String fmt) {
        if (token == null || token.trim().isEmpty()) {
            return page("链接不完整", "这个退订链接少了凭证，换一封邮件点一次试试。", "#c9773f");
        }
        int n = subs.unsubscribe(token, null);
        if ("json".equals(fmt)) {
            return "{\"ok\":" + (n > 0) + "}";
        }
        return n > 0
                ? page("已退订", "不会再收到数据提醒了。想重新订阅，回页面留一次邮箱就行。", "#3f8f5a")
                : page("已经退订过了", "这个链接对应的订阅已不存在，不用再操作。", "#8b98a8");
    }

    /** POST 版退订：按邮箱删除，返回 JSON */
    @PostMapping("/api/unsubscribe")
    public Map<String, Object> unsubscribePost(@RequestBody(required = false) Map<String, Object> body) {
        body = body == null ? Map.of() : body;
        int n = subs.unsubscribe(null, String.valueOf(body.get("email") == null ? "" : body.get("email")));
        return OrbisUtil.ok("deleted", n > 0);
    }

    @GetMapping("/api/subscriptions")
    public Map<String, Object> subscriptions() {
        return OrbisUtil.ok("rows", subs.rows(200));
    }

    private String page(String title, String msg, String tone) {
        return "<!doctype html><html lang='zh'><meta charset='utf-8'>"
                + "<title>" + title + " · ORBIS</title>"
                + "<body style='font-family:system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:#f4f7fb;color:#152238'>"
                + "<div style='max-width:440px;padding:40px;background:#fff;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.08)'>"
                + "<h2 style='color:" + tone + "'>" + title + "</h2>"
                + "<p style='line-height:1.8;color:#5d6b7d'>" + msg + "</p>"
                + "<a href='/' style='color:#2c5f96'>返回 ORBIS →</a></div></body></html>";
    }
}
