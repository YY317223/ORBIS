package com.orbis.pojo.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;

/** 普通用户，对应 orbis_users */
@Data
@TableName("orbis_users")
public class OrbisUser implements Serializable {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String email;
    @TableField("pass_hash")
    private String passHash;
    private Integer coins;
    private Integer member;
    private String since;
    private String created;
}
