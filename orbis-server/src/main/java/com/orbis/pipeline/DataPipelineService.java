package com.orbis.pipeline;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orbis.config.OrbisPipelineProperties;
import com.orbis.util.JsonData;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 数据管线：抓取 → 校验 → 原子落盘 → 刷新缓存。
 *
 * <p>四条硬纪律：
 * <ol>
 *   <li><b>先校验后落盘</b>：结构不完整、规模异常的数据一律拒绝，线上始终保持可用版本</li>
 *   <li><b>原子写</b>：先写 {@code .tmp} 再 ATOMIC_MOVE，杜绝半截文件被读到</li>
 *   <li><b>失败不动原文件</b>：任一源失败只影响该源，其余照常</li>
 *   <li><b>落盘后 reload</b>：清对应缓存，前端下次请求即拿到新数据</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DataPipelineService {

    private final OrbisPipelineProperties props;
    private final JsonData jsonData;
    private final List<DataFetcher> fetchers;
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${orbis.data.dir:}")
    private String fallbackDataDir;

    /** 上次执行摘要，供状态接口展示 */
    private volatile Map<String, Object> lastRun = new LinkedHashMap<>();

    /**
     * 定时入口：默认每周一 03:20。总开关关闭时直接返回。
     */
    @Scheduled(cron = "${orbis.pipeline.cron:0 20 3 * * MON}")
    public void scheduledRun() {
        if (!props.isEnabled()) {
            log.debug("数据管线未启用（orbis.pipeline.enabled=false），跳过定时抓取");
            return;
        }
        run(null, false);
    }

    /**
     * 手动执行一轮抓取（绕过 enabled 开关，但仍需配置可写数据目录）。
     *
     * @param onlyKey 非空则只跑该源
     * @return 执行摘要
     */
    public synchronized Map<String, Object> run(String onlyKey) {
        return run(onlyKey == null || onlyKey.isEmpty() ? null : onlyKey, true);
    }

    private Map<String, Object> run(String onlyKey, boolean manual) {
        String dir = props.resolveDataDir(fallbackDataDir);
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("started_at", OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        summary.put("data_dir", dir.isEmpty() ? "(classpath, 不落盘)" : dir);
        summary.put("manual", manual);

        if (dir.isEmpty()) {
            summary.put("ok", false);
            summary.put("error", "未配置 orbis.data.dir / orbis.pipeline.data-dir，jar 内数据只读，无法落盘");
            lastRun = summary;
            log.warn("数据管线终止：{}", summary.get("error"));
            return summary;
        }
        if (!props.isEnabled() && !manual) {
            summary.put("ok", false);
            summary.put("error", "管线未启用，手动触发请传 manual=true");
            lastRun = summary;
            return summary;
        }

        List<Map<String, Object>> results = new ArrayList<>();
        for (DataFetcher f : fetchers) {
            if (onlyKey != null && !onlyKey.equalsIgnoreCase(f.key())) {
                continue;
            }
            if (!props.isSourceOn(f.key())) {
                results.add(result(f.key(), "skipped", "源已关闭"));
                continue;
            }
            Map<String, Object> r = runOne(f, Paths.get(dir));
            results.add(r);
        }
        summary.put("ok", results.stream().allMatch(x -> "ok".equals(x.get("status")) || "skipped".equals(x.get("status"))));
        summary.put("sources", results);
        summary.put("finished_at", OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        lastRun = summary;
        return summary;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> runOne(DataFetcher f, Path dir) {
        long t0 = System.currentTimeMillis();
        try {
            Map<String, Object> current = loadCurrent(f.targetFile(), dir);
            Map<String, Object> next = f.fetch(current);
            if (next == null) {
                return result(f.key(), "skipped", "抓取器返回 null");
            }
            String bad = validate(f.targetFile(), next, current);
            if (bad != null) {
                log.warn("[{}] 校验未通过，保留原数据：{}", f.key(), bad);
                return result(f.key(), "rejected", bad);
            }
            writeAtomic(dir.resolve(f.targetFile()), next);
            jsonData.reload(f.targetFile());
            Map<String, Object> r = result(f.key(), "ok", null);
            r.put("duration_ms", System.currentTimeMillis() - t0);
            log.info("[{}] 已更新 {}", f.key(), dir.resolve(f.targetFile()).toAbsolutePath());
            return r;
        } catch (Exception e) {
            log.error("[{}] 抓取失败，原数据未动", f.key(), e);
            Map<String, Object> r = result(f.key(), "error", e.getClass().getSimpleName() + ": " + e.getMessage());
            r.put("duration_ms", System.currentTimeMillis() - t0);
            return r;
        }
    }

    /** 读当前正式数据：外部目录优先，没有则从 classpath 基线读。 */
    @SuppressWarnings("unchecked")
    private Map<String, Object> loadCurrent(String file, Path dir) {
        Path p = dir.resolve(file);
        try {
            if (Files.isReadable(p)) {
                return mapper.readValue(Files.readAllBytes(p), Map.class);
            }
            return mapper.readValue(
                    new org.springframework.core.io.ClassPathResource("data/" + file).getInputStream(), Map.class);
        } catch (Exception e) {
            log.warn("读取当前 {} 失败，将按空数据抓取：{}", file, e.getMessage());
            return new LinkedHashMap<>();
        }
    }

    /** 结构校验：不通过返回原因，通过返回 null。 */
    @SuppressWarnings("unchecked")
    private String validate(String file, Map<String, Object> doc, Map<String, Object> current) {
        if (doc.isEmpty()) {
            return "数据为空";
        }
        if (file.equals("wb.json")) {
            Object countries = doc.get("countries");
            Object years = doc.get("years");
            Object indicators = doc.get("indicators");
            if (!(countries instanceof Map) || !(years instanceof List) || !(indicators instanceof Map)) {
                return "缺少 countries/years/indicators";
            }
            int n = ((Map<String, Object>) countries).size();
            if (n < props.getMinCountries()) {
                return "国家数 " + n + " 低于下限 " + props.getMinCountries();
            }
            if (((List<?>) years).size() < 10) {
                return "年份数异常 " + ((List<?>) years).size();
            }
        } else if (file.equals("fx.json")) {
            Object c = doc.get("currencies");
            if (!(c instanceof Map)) {
                return "缺少 currencies";
            }
            int n = ((Map<String, Object>) c).size();
            // 合并模式：上限来自上游覆盖（约 30），下限不得显著少于现有，防止上游缩水导致币种丢失
            Object prev = current.get("currencies");
            int before = prev instanceof Map ? ((Map<?, ?>) prev).size() : 0;
            int floor = Math.max(25, (int) Math.floor(before * 0.9));
            if (n < floor) {
                return "币种数 " + n + " 低于安全下限 " + floor + "（现有 " + before + "）";
            }
            if (doc.get("date") == null) {
                return "缺少 date";
            }
        }
        return null;
    }

    /** 原子写：tmp → ATOMIC_MOVE，避免读端拿到半截文件。 */
    private void writeAtomic(Path target, Map<String, Object> doc) throws Exception {
        Files.createDirectories(target.getParent());
        Path tmp = target.resolveSibling(target.getFileName() + ".tmp");
        byte[] bytes = mapper.writeValueAsString(doc).getBytes(StandardCharsets.UTF_8);
        Files.write(tmp, bytes);
        try {
            Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private Map<String, Object> result(String key, String status, String message) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("source", key);
        r.put("status", status);
        if (message != null) {
            r.put("message", message);
        }
        return r;
    }

    public Map<String, Object> lastRun() {
        return lastRun;
    }
}
