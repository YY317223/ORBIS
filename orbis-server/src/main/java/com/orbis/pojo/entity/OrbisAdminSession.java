package com.orbis.pojo.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;

/** 管理员会话，对应 orbis_admin_sessions */
@Data
@TableName("orbis_admin_sessions")
public class OrbisAdminSession implements Serializable {
    @TableId
    private String token;
    private String created;
    private String expires;
}
