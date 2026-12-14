package com.orbis.util;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * 读取并缓存原始数据文件（原 Python 版的 load_doc/load_fx）。
 * 地球指标数据集不动，继续用 JSON —— 这样前端拿到的结构和原来完全一致。
 *
 * <p>两处数据来源，外部目录优先：
 * <ol>
 *   <li>{@code orbis.data.dir} 指定的外部目录——数据管线写入此处（jar 内 resources 只读，无法落盘）</li>
 *   <li>回退 classpath:data/——随包发布的基线数据</li>
 * </ol>
 * 未配置外部目录时行为与改造前完全一致。
 */
@Slf4j
@Component
public class JsonData {

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, Object> cache = new HashMap<>();

    /** 外部数据目录；为空或未配置则只读 classpath。 */
    @Value("${orbis.data.dir:}")
    private String externalDir;

    private Map<String, Object> load(String file) {
        Object hit = cache.get(file);
        if (hit != null) {
            return (Map<String, Object>) hit;
        }
        synchronized (this) {
            hit = cache.get(file);
            if (hit != null) {
                return (Map<String, Object>) hit;
            }
            Map<String, Object> doc = readExternal(file);
            if (doc == null) {
                doc = readClasspath(file);
            }
            if (doc == null) {
                return Collections.emptyMap();
            }
            cache.put(file, doc);
            return doc;
        }
    }

    /** 外部目录优先：数据管线抓取校验后写在这里。 */
    private Map<String, Object> readExternal(String file) {
        if (externalDir == null || externalDir.trim().isEmpty()) {
            return null;
        }
        Path p = Paths.get(externalDir.trim(), file);
        if (!Files.isReadable(p)) {
            return null;
        }
        try (InputStream in = Files.newInputStream(p)) {
            Map<String, Object> doc = mapper.readValue(in, new TypeReference<Map<String, Object>>() {});
            log.info("数据来源：外部文件 {}", p.toAbsolutePath());
            return doc;
        } catch (Exception e) {
            log.error("读取外部数据文件失败: {}", p, e);
            return null;
        }
    }

    private Map<String, Object> readClasspath(String file) {
        try (InputStream in = new ClassPathResource("data/" + file).getInputStream()) {
            Map<String, Object> doc = mapper.readValue(in, new TypeReference<Map<String, Object>>() {});
            log.debug("数据来源：classpath data/{}", file);
            return doc;
        } catch (Exception e) {
            log.error("读取数据文件失败: {}", file, e);
            return null;
        }
    }

    /** 世界银行指标数据 wb.json */
    public Map<String, Object> wb() {
        return load("wb.json");
    }

    /** 汇率数据 fx.json */
    public Map<String, Object> fx() {
        return load("fx.json");
    }

    /** 贸易数据 trade.json */
    public Map<String, Object> trade() {
        return load("trade.json");
    }

    /** 刷新缓存（后台数据更新后调用） */
    public void reload(String file) {
        cache.remove(file);
    }

    public void reloadAll() {
        cache.clear();
    }
}
