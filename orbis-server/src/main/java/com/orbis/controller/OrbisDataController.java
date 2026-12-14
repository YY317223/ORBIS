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

    /**
     * 数据来源元数据（公开只读）：源名、提供方、许可、更新频率、口径。
     * 供前端「数据说明」页展示，也是换源/多源时的溯源依据。
     */
    @GetMapping("/api/data/sources")
    public Map<String, Object> sources() {
        Map<String, Object> wb = data.wb();
        Map<String, Object> fx = data.fx();
        Map<String, Object> trade = data.trade();

        Map<String, Object> merged = new java.util.LinkedHashMap<>();
        collectSources(merged, wb);
        collectSources(merged, fx);
        collectSources(merged, trade);

        return OrbisUtil.ok(
                "schemaVersion", wb.getOrDefault("schemaVersion", 1),
                "sources", merged,
                "indicatorSources", wb.get("indicatorSources"),
                "datasets", java.util.Map.of(
                        "wb", datasetMeta(wb, "countries"),
                        "fx", datasetMeta(fx, "currencies"),
                        "trade", datasetMeta(trade, "countries")));
    }

    @SuppressWarnings("unchecked")
    private void collectSources(Map<String, Object> into, Map<String, Object> doc) {
        Object s = doc.get("sources");
        if (s instanceof Map) {
            for (Map.Entry<String, Object> e : ((Map<String, Object>) s).entrySet()) {
                into.putIfAbsent(e.getKey(), e.getValue());
            }
        }
    }

    private Map<String, Object> datasetMeta(Map<String, Object> doc, String countKey) {
        Map<String, Object> m = new java.util.LinkedHashMap<>();
        Object c = doc.get(countKey);
        m.put("count", c instanceof Map ? ((Map<?, ?>) c).size() : 0);
        m.put("updated", doc.getOrDefault("fetched_at", doc.get("updated")));
        m.put("schemaVersion", doc.getOrDefault("schemaVersion", 1));
        return m;
    }

    private Map<String, Object> notFound() {
        return OrbisUtil.fail("error", "unknown iso");
    }
}
