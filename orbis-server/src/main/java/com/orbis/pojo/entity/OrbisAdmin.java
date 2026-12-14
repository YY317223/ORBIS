package com.orbis.pojo.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;

/** 管理员账号，对应 orbis_admin */
@Data
@TableName("orbis_admin")
public class OrbisAdmin implements Serializable {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String username;
    @TableField("pass_hash")
    private String passHash;
}
