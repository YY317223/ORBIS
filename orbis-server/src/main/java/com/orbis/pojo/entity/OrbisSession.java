package com.orbis.pojo.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;

/** 用户登录会话，对应 orbis_sessions */
@Data
@TableName("orbis_sessions")
public class OrbisSession implements Serializable {
    @TableId
    private String token;
    private Long userId;
    private String created;
    private String expires;
}
