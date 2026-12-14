package com.orbis.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.orbis.pojo.entity.OrbisUser;
import org.apache.ibatis.annotations.Mapper;

/** 用户 Mapper */
@Mapper
public interface OrbisUserMapper extends BaseMapper<OrbisUser> {
}
