package com.orbis.util;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * 读取并缓存 resources/data 下的原始数据文件（原 Python 版的 load_doc/load_fx）。
 * 地球指标数据集不动，继续用 JSON —— 这样前端拿到的结构和原来完全一致。
 */
@Slf4j
@Component
public class JsonData {

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, Object> cache = new HashMap<>();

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
            try (InputStream in = new ClassPathResource("data/" + file).getInputStream()) {
                Map<String, Object> doc = mapper.readValue(in, new TypeReference<Map<String, Object>>() {});
                cache.put(file, doc);
                return doc;
            } catch (Exception e) {
                log.error("读取数据文件失败: {}", file, e);
                return Collections.emptyMap();
            }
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
