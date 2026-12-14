package com.orbis.pipeline;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orbis.config.OrbisPipelineProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 汇率抓取：Frankfurter（ECB 参考汇率）。
 *
 * <p>这是当前唯一可以「一次请求拿全量」的源，实现完整可用。
 * 若后续接入 ECB SDW 取历史序列，只需在此扩展而不影响管线。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class FrankfurterFetcher implements DataFetcher {

    private static final String API = "https://api.frankfurter.dev/v1/latest?from=USD";

    private final OrbisPipelineProperties props;
    private final ObjectMapper mapper = new ObjectMapper();

    @Override
    public String key() {
        return "FRANKFURTER";
    }

    @Override
    public String targetFile() {
        return "fx.json";
    }

    @Override
    @SuppressWarnings("unchecked")
    public Map<String, Object> fetch(Map<String, Object> current) throws Exception {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(props.getTimeoutSeconds()))
                .followRedirects(HttpClient.Redirect.NORMAL)   // .app 已 301 到 .dev，跟随兜底
                .build();
        HttpRequest req = HttpRequest.newBuilder(URI.create(API))
                .timeout(Duration.ofSeconds(props.getTimeoutSeconds()))
                .header("Accept", "application/json")
                .GET()
                .build();
        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (resp.statusCode() != 200) {
            throw new IllegalStateException("Frankfurter 返回 HTTP " + resp.statusCode());
        }

        JsonNode root = mapper.readTree(resp.body());
        JsonNode rates = root.path("rates");
        if (!rates.isObject() || rates.size() < 20) {
            throw new IllegalStateException("Frankfurter 币种数异常: " + rates.size());
        }

        // Frankfurter v1 仅覆盖 30 个主要货币，而历史数据集有 140+。
        // 因此做增量合并：抓到的覆盖更新，其余保留原值并标记为历史值，绝不丢币种。
        Map<String, Object> merged = new LinkedHashMap<>();
        Object prevCur = current.get("currencies");
        if (prevCur instanceof Map) {
            for (Map.Entry<?, ?> e : ((Map<?, ?>) prevCur).entrySet()) {
                merged.put(String.valueOf(e.getKey()), e.getValue());
            }
        }
        int before = merged.size();
        merged.put("USD", 1.0);
        Iterator<Map.Entry<String, JsonNode>> it = rates.fields();
        while (it.hasNext()) {
            Map.Entry<String, JsonNode> e = it.next();
            merged.put(e.getKey(), e.getValue().asDouble());
        }
        int freshness = rates.size() + 1;
        int retained = Math.max(0, before - rates.size());

        Map<String, Object> coverage = new LinkedHashMap<>();
        coverage.put("total", merged.size());
        coverage.put("refreshed", freshness);
        coverage.put("retained", retained);
        if (retained > 0) {
            coverage.put("retained_asof", current.get("date"));
            coverage.put("note", "Frankfurter v1 仅覆盖主要货币，其余为历史保留值");
        }

        // 保留原有顶层元信息（sources/schemaVersion），只替换数据体
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("schemaVersion", current.getOrDefault("schemaVersion", 2));
        out.put("sources", current.get("sources"));
        out.put("date", root.path("date").asText());
        out.put("base", "USD");
        out.put("updated", OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        out.put("source", "Frankfurter v1 (ECB reference rates)");
        out.put("unit", "1 USD = X 本币");
        out.put("coverage", coverage);
        out.put("currencies", merged);

        log.info("Frankfurter 抓取完成：刷新 {} 个、保留 {} 个历史值、合计 {} 个，日期 {}",
                freshness, retained, merged.size(), out.get("date"));
        return out;
    }
}
