package com.orbis.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.orbis.pojo.entity.OrbisAdminSession;
import org.apache.ibatis.annotations.Mapper;

/** 管理员会话 Mapper */
@Mapper
public interface OrbisAdminSessionMapper extends BaseMapper<OrbisAdminSession> {
}
