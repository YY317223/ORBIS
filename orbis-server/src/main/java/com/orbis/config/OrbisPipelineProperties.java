package com.orbis.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 数据管线配置（application.yml 的 orbis.pipeline.*）。
 *
 * <p>默认全部关闭，避免启动即联网。开启后由 {@code DataPipelineService} 定时抓取、
 * 校验通过才原子写入 {@link #dataDir}，再刷新 {@code JsonData} 缓存。</p>
 */
@Data
@Component
@ConfigurationProperties(prefix = "orbis.pipeline")
public class OrbisPipelineProperties {

    /** 总开关：关闭时定时任务不执行，也不允许手动触发。 */
    private boolean enabled = false;

    /**
     * 数据落盘目录。留空则回退 {@code orbis.data.dir}，再留空则只读 classpath（不落盘）。
     * jar 部署必须指向可写目录，否则抓了也存不下。
     */
    private String dataDir = "";

    /** 定时抓取表达式，默认每周一 03:20（年度数据无需更频繁）。 */
    private String cron = "0 20 3 * * MON";

    /** 单次 HTTP 超时（秒）。 */
    private int timeoutSeconds = 60;

    /** 网络失败重试次数（指数退避）。 */
    private int retries = 2;

    /** 写盘前要求的最小国家数，低于视为数据异常、拒绝覆盖。 */
    private int minCountries = 200;

    /** 各数据源独立开关。 */
    private Map<String, Boolean> sources = new LinkedHashMap<>();

    public boolean isSourceOn(String key) {
        return sources.getOrDefault(key, Boolean.TRUE);
    }

    /** 实际落盘目录：pipeline.dataDir 优先，其次 orbis.data.dir。 */
    public String resolveDataDir(String fallbackDataDir) {
        if (dataDir != null && !dataDir.trim().isEmpty()) {
            return dataDir.trim();
        }
        if (fallbackDataDir != null && !fallbackDataDir.trim().isEmpty()) {
            return fallbackDataDir.trim();
        }
        return "";
    }
}
