package com.orbis.pojo.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/** 数据变化订阅，对应 orbis_subs */
@Data
@NoArgsConstructor
@AllArgsConstructor
@TableName("orbis_subs")
public class OrbisSub implements Serializable {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String email;
    private String codes;
    private String token;
    private String created;
}
