package com.orbis.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.orbis.pojo.entity.OrbisAdmin;
import org.apache.ibatis.annotations.Mapper;

/** 管理员 Mapper */
@Mapper
public interface OrbisAdminMapper extends BaseMapper<OrbisAdmin> {
}
