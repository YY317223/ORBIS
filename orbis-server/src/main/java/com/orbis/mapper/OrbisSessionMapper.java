package com.orbis.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.orbis.pojo.entity.OrbisSession;
import org.apache.ibatis.annotations.Mapper;

/** 用户会话 Mapper */
@Mapper
public interface OrbisSessionMapper extends BaseMapper<OrbisSession> {
}
