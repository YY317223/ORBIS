package com.orbis.pipeline;

import java.util.Map;

/**
 * 单一数据源的抓取器。
 *
 * <p>约定：
 * <ul>
 *   <li>{@link #key()} 必须与数据文件顶层 {@code sources} 的键一致，方便溯源</li>
 *   <li>{@link #fetch(Map)} 接收「当前正式数据」，返回「待替换的新数据」；不抓的字段要原样保留</li>
 *   <li>实现内部不写盘、不刷缓存，统一由 {@link DataPipelineService} 校验后落盘</li>
 * </ul>
 */
public interface DataFetcher {

    /** 源标识，与 sources 元数据键一致，如 WDI / FRANKFURTER。 */
    String key();

    /** 目标文件名，如 wb.json。 */
    String targetFile();

    /**
     * 抓取并组装新数据。
     *
     * @param current 当前正式数据（可能为空 Map），用于保留未抓取字段与元信息
     * @return 待写入的新数据；返回 null 表示本次跳过
     * @throws Exception 网络或解析失败，由管线统一处理
     */
    Map<String, Object> fetch(Map<String, Object> current) throws Exception;
}
