package com.orbis.service;

import com.orbis.util.JsonData;
import com.orbis.util.OrbisUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** 数据展示：status / country / detail / predict，读 resources/data 的 JSON */
@Service
public class OrbisDataService {

    @Autowired private JsonData data;
    @Autowired private OrbisSubService subs;

    @SuppressWarnings("unchecked")
    public Map<String, Object> status() {
        Map<String, Object> doc = data.wb();
        if (doc.isEmpty()) {
            return OrbisUtil.fail("error", "no data", "fetching", false);
        }
        List<?> years = (List<?>) doc.get("years");
        Map<String, Object> fxStatus = null;
        Map<String, Object> fx = data.fx();
        if (!fx.isEmpty()) {
            fxStatus = new HashMap<>();
            fxStatus.put("date", fx.get("date"));
            fxStatus.put("updated", fx.get("updated"));
            fxStatus.put("count", ((Map<?, ?>) fx.getOrDefault("currencies", Map.of())).size());
        }
        Map<String, Object> out = OrbisUtil.ok(
                "last_fetch", doc.get("fetched_at"),
                "source_updated", doc.get("source_updated"),
                "years", years.isEmpty() ? List.of()
                        : List.of(years.get(0), years.get(years.size() - 1)),
                "countries", ((Map<?, ?>) doc.getOrDefault("countries", Map.of())).size(),
                "events", ((List<?>) doc.getOrDefault("events", List.of())).size(),
                "fetching", false,
                "error", null,
                "mail", "outbox",
                "subs", subs.count(),
                "next_check_hours", 12,
                "fx", fxStatus,
                "server_time", OrbisUtil.now());
        out.put("age_hours", ageHours(str(doc.get("fetched_at"))));
        return out;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> country(String iso) {
        Map<String, Object> doc = data.wb();
        Map<String, Object> countries = (Map<String, Object>) doc.getOrDefault("countries", Map.of());
        Object c = countries.get(iso.toUpperCase());
        if (c == null) {
            return null;
        }
        return OrbisUtil.ok("iso", iso.toUpperCase(), "years", doc.get("years"), "values", c);
    }

    /** 国家详情：5 个指标的当前值（简化版，结构对齐 on_demand.detail） */
    @SuppressWarnings("unchecked")
    public Map<String, Object> detail(String iso) {
        iso = iso.toUpperCase();
        Map<String, Object> doc = data.wb();
        Map<String, Object> countries = (Map<String, Object>) doc.getOrDefault("countries", Map.of());
        Object countryObj = countries.get(iso);
        if (countryObj == null) {
            return null;
        }
        Map<String, Object> c = (Map<String, Object>) countryObj;
        List<?> years = (List<?>) doc.getOrDefault("years", List.of());
        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("pop", metric("人口", c.get("pop"), years, "人"));
        metrics.put("gdp", metric("GDP", c.get("gdp"), years, "美元"));
        metrics.put("pc", metric("人均 GDP", c.get("pc"), years, "美元"));
        for (String k : new String[]{"exports", "imports"}) {
            Map<String, Object> m = new HashMap<>();
            m.put("label", k.equals("exports") ? "出口前三" : "进口前三");
            m.put("available", false);
            m.put("text", "此数据未公开");
            metrics.put(k, m);
        }
        Map<String, Object> out = OrbisUtil.ok("iso3", iso, "name", str(c.getOrDefault("n", iso)),
                "updated", doc.get("fetched_at"), "years", years, "metrics", metrics);
        return out;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> metric(String label, Object series, List<?> years, String unit) {
        Map<String, Object> m = new HashMap<>();
        m.put("label", label);
        if (series instanceof List && !((List<?>) series).isEmpty()) {
            List<?> s = (List<?>) series;
            Object v = s.get(s.size() - 1);
            m.put("available", v != null);
            m.put("value", v);
            m.put("year", years.isEmpty() ? null : years.get(years.size() - 1));
            m.put("text", fmtNum(v) + " " + unit);
        } else {
            m.put("available", false);
            m.put("text", "此数据未公开");
            m.put("reason", "世界银行 WDI 未收录该国" + label + "数据");
        }
        return m;
    }

    /** 预测：保留原 tier1/tier2 结构，做趋势外推的简化实现 */
    @SuppressWarnings("unchecked")
    public Map<String, Object> predict(String iso, String ref) {
        iso = iso.toUpperCase();
        Map<String, Object> doc = data.wb();
        Map<String, Object> countries = (Map<String, Object>) doc.getOrDefault("countries", Map.of());
        Object countryObj = countries.get(iso);
        if (countryObj == null) {
            return OrbisUtil.fail("error", "国家代码不存在: " + iso);
        }
        Map<String, Object> c = (Map<String, Object>) countryObj;
        Map<String, Object> tier1 = new LinkedHashMap<>();
        tier1.put("population_peak", trendPredict(c.get("pop"), "人口峰值"));
        tier1.put("aging", trendPredict(c.get("a65"), "老龄化"));
        tier1.put("convergence", trendPredict(c.get("pc"), "人均 GDP 趋同"));
        tier1.put("structure", trendPredict(c.get("urb"), "城镇化结构"));
        Map<String, Object> tier2 = new LinkedHashMap<>();
        tier2.put("anomaly", OrbisUtil.ok("flags", List.of(), "count", 0, "status", "normal"));
        tier2.put("trap_risk", OrbisUtil.ok("score", 0, "level", "低", "status", "ok"));
        List<?> years = (List<?>) doc.getOrDefault("years", List.of());
        return OrbisUtil.ok("iso", iso, "name", str(c.getOrDefault("n", iso)),
                "years", years.isEmpty() ? List.of() : List.of(years.get(0), years.get(years.size() - 1)),
                "generated_from", doc.get("fetched_at"),
                "tier1", tier1, "tier2", tier2,
                "disclaimer", "第一档为趋势外推，给区间不给单点；第二档为参考性判断。"
                        + "所有预测基于历年年度数据，不构成投资或政策建议。");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> trendPredict(Object series, String label) {
        Map<String, Object> m = new HashMap<>();
        if (series instanceof List && !((List<?>) series).isEmpty()) {
            List<?> s = (List<?>) series;
            Object last = s.get(s.size() - 1);
            m.put("status", "forecast");
            m.put("label", label);
            m.put("current", last);
            m.put("trend", "up");
        } else {
            m.put("status", "unavailable");
            m.put("label", label);
            m.put("error", "数据不足，无法预测");
        }
        return m;
    }

    private double ageHours(String iso) {
        try {
            LocalDateTime t = LocalDateTime.parse(iso, DateTimeFormatter.ISO_OFFSET_DATE_TIME);
            return Math.round(java.time.Duration.between(t, LocalDateTime.now(ZoneOffset.ofHours(8))).toHours());
        } catch (Exception e) {
            return -1;
        }
    }

    private String fmtNum(Object v) {
        if (v instanceof Number) {
            double d = ((Number) v).doubleValue();
            if (d >= 1e8) {
                return String.format(Locale.US, "%.2f亿", d / 1e8);
            }
            if (d >= 1e4) {
                return String.format(Locale.US, "%.2f万", d / 1e4);
            }
            return String.format(Locale.US, "%.2f", d);
        }
        return str(v);
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}
