package com.orbis.pipeline;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orbis.config.OrbisPipelineProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 世界银行 WDI 抓取。
 *
 * <p>只更新「现有国家集合 × 现有年份」的指标值，不新增国家、不改年份范围——
 * 这样前端拿到的结构永远不变，避免上游多出聚合体（WLD/ARB 等）污染地图。
 *
 * <p>注意：10 个指标 × 261 国 × 26 年，逐指标分页拉取，整轮耗时可达数分钟；
 * 默认关闭且只在周定时执行。生产建议加缓存与断点续传，这里保持骨架可读。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WorldBankFetcher implements DataFetcher {

    private static final String API = "https://api.worldbank.org/v2/country/all/indicator/%s"
            + "?format=json&per_page=20000&date=%d:%d&page=%d";

    private final OrbisPipelineProperties props;
    private final ObjectMapper mapper = new ObjectMapper();

    @Override
    public String key() {
        return "WDI";
    }

    @Override
    public String targetFile() {
        return "wb.json";
    }

    @Override
    @SuppressWarnings("unchecked")
    public Map<String, Object> fetch(Map<String, Object> current) throws Exception {
        List<Integer> years = (List<Integer>) current.get("years");
        Map<String, Object> indicators = (Map<String, Object>) current.get("indicators");
        Map<String, Object> countries = (Map<String, Object>) current.get("countries");
        if (years == null || years.isEmpty() || indicators == null || countries == null) {
            throw new IllegalStateException("当前 wb.json 缺少 years/indicators/countries，无法增量更新");
        }
        int y0 = years.get(0), y1 = years.get(years.size() - 1);

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(props.getTimeoutSeconds()))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();

        // 指标 -> ISO3 -> 年份下标 -> 值
        Map<String, Map<String, double[]>> fetched = new LinkedHashMap<>();
        for (String ind : indicators.keySet()) {
            String code = String.valueOf(indicators.get(ind));
            Map<String, Map<Integer, Double>> byCountry = fetchIndicator(client, code, y0, y1);
            Map<String, double[]> rows = new HashMap<>();
            for (String iso : countries.keySet()) {
                Map<Integer, Double> m = byCountry.get(iso);
                double[] arr = new double[years.size()];
                Arrays.fill(arr, Double.NaN);
                if (m != null) {
                    for (int i = 0; i < years.size(); i++) {
                        Double v = m.get(years.get(i));
                        if (v != null) {
                            arr[i] = v;
                        }
                    }
                }
                rows.put(iso, arr);
            }
            fetched.put(ind, rows);
            log.info("WDI 指标 {}（{}）完成，覆盖国家 {}", ind, code, rows.size());
            Thread.sleep(200); // 温和限流，尊重上游配额
        }

        // 拿最新的当前 countries 重建：保留国家元信息，只替换指标数组
        Map<String, Object> newCountries = new LinkedHashMap<>();
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (Map.Entry<String, Object> e : countries.entrySet()) {
            String iso = e.getKey();
            Map<String, Object> c = new LinkedHashMap<>((Map<String, Object>) e.getValue());
            for (String ind : indicators.keySet()) {
                double[] arr = fetched.get(ind).get(iso);
                List<Object> vals = new ArrayList<>(arr.length);
                int ok = 0;
                for (double v : arr) {
                    if (Double.isNaN(v)) {
                        vals.add(null);
                    } else {
                        vals.add(v);
                        ok++;
                    }
                }
                c.put(ind, vals);
                if (ok > 0) {
                    counts.merge(ind, ok, Integer::sum);
                }
            }
            newCountries.put(iso, c);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("schemaVersion", current.getOrDefault("schemaVersion", 2));
        out.put("sources", current.get("sources"));
        out.put("fetched_at", OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        out.put("source_updated", null);          // 上游没有稳定版本号，由 status 侧按 fetched_at 推算
        out.put("years", years);
        out.put("indicators", indicators);
        out.put("indicatorSources", current.get("indicatorSources"));
        out.put("counts", counts);
        out.put("countries", newCountries);
        out.put("events", current.getOrDefault("events", List.of()));
        log.info("WDI 抓取完成：{} 国 × {} 指标", newCountries.size(), indicators.size());
        return out;
    }

    /** 拉单个指标的全部分页，返回 ISO3 -> (年份 -> 值)。 */
    private Map<String, Map<Integer, Double>> fetchIndicator(HttpClient client, String code, int y0, int y1)
            throws Exception {
        Map<String, Map<Integer, Double>> out = new HashMap<>();
        int page = 1, pages = 1;
        while (page <= pages) {
            String url = String.format(API, code, y0, y1, page);
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(props.getTimeoutSeconds()))
                    .header("Accept", "application/json")
                    .GET().build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() != 200) {
                throw new IllegalStateException("WDI " + code + " 返回 HTTP " + resp.statusCode());
            }
            JsonNode root = mapper.readTree(resp.body());
            if (!root.isArray() || root.size() < 2) {
                throw new IllegalStateException("WDI " + code + " 返回结构异常");
            }
            JsonNode meta = root.get(0);
            pages = meta.path("pages").asInt(1);
            for (JsonNode row : root.get(1)) {
                String iso = row.path("countryiso3code").asText("");
                if (iso.isEmpty()) {
                    continue;
                }
                JsonNode v = row.path("value");
                if (v.isNull() || !v.isNumber()) {
                    continue;
                }
                int year = row.path("date").asInt();
                out.computeIfAbsent(iso, k -> new HashMap<>()).put(year, v.asDouble());
            }
            page++;
        }
        return out;
    }
}
