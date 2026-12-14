package com.orbis.controller;

import com.orbis.service.OrbisDataService;
import com.orbis.util.JsonData;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** 数据展示接口（对齐原 /api/status、/api/wb、/api/fx、/api/country*、/api/predict） */
@RestController
public class OrbisDataController {

    @Autowired private OrbisDataService svc;
    @Autowired private JsonData data;

    @GetMapping("/api/status")
    public Map<String, Object> status() {
        return svc.status();
    }

    @GetMapping("/api/wb")
    public Map<String, Object> wb() {
        Map<String, Object> doc = data.wb();
        return doc.isEmpty() ? OrbisUtil.fail("error", "no data") : doc;
    }

    @GetMapping("/api/fx")
    public Map<String, Object> fx() {
        Map<String, Object> doc = data.fx();
        return doc.isEmpty() ? OrbisUtil.fail("error", "no data") : doc;
    }

    @GetMapping("/api/country")
    public Map<String, Object> country(@RequestParam(defaultValue = "") String iso) {
        Map<String, Object> r = svc.country(iso);
        return r == null ? notFound() : r;
    }

    @GetMapping("/api/country/detail")
    public Map<String, Object> detail(@RequestParam(defaultValue = "") String iso) {
        Map<String, Object> r = svc.detail(iso);
        return r == null ? notFound() : r;
    }

    @GetMapping("/api/country/status")
    public Map<String, Object> countryStatus(@RequestParam(defaultValue = "") String iso) {
        return OrbisUtil.ok("iso", iso.toUpperCase(), "requests", 0, "available", true);
    }

    @GetMapping("/api/predict")
    public Map<String, Object> predict(@RequestParam(defaultValue = "") String iso,
                                       @RequestParam(required = false) String ref) {
        return svc.predict(iso, ref);
    }

    /** 后台手动刷新：清缓存重载（原 /api/refresh） */
    @PostMapping("/api/refresh")
    public Map<String, Object> refresh() {
        data.reloadAll();
        return OrbisUtil.ok("ok", true, "fx_ok", true, "status", svc.status());
    }

    private Map<String, Object> notFound() {
        return OrbisUtil.fail("error", "unknown iso");
    }
}
