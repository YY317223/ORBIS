-- ORBIS 平台数据库表结构（MySQL 8，字符集 utf8mb4）
-- 执行方式：mysql -uroot -p -e "CREATE DATABASE IF NOT EXISTS xh DEFAULT CHARSET utf8mb4"
--          mysql -uroot -p xh < db/schema.sql
-- 管理员账号（admin / orbis2026）由程序启动时自动写入，无需在此插值。

-- 用户表（原 auth.py 的 users）
CREATE TABLE IF NOT EXISTS orbis_users (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(191) NOT NULL UNIQUE COMMENT '登录邮箱（小写）',
  pass_hash  VARCHAR(255) NOT NULL COMMENT 'BCrypt 密码哈希',
  coins      INT NOT NULL DEFAULT 100 COMMENT '虚拟币',
  member     TINYINT NOT NULL DEFAULT 0 COMMENT '是否完整版会员',
  since      VARCHAR(40) DEFAULT NULL COMMENT '成为会员时间',
  created    VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 用户会话表（原 auth.py 的 sessions）
CREATE TABLE IF NOT EXISTS orbis_sessions (
  token      VARCHAR(128) PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  created    VARCHAR(40) NOT NULL,
  expires    VARCHAR(40) NOT NULL,
  INDEX idx_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 订阅表（原 subs.db 的 subs）
CREATE TABLE IF NOT EXISTS orbis_subs (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(191) NOT NULL,
  codes      VARCHAR(1000) NOT NULL DEFAULT '' COMMENT '逗号分隔的国家 ISO3',
  token      VARCHAR(128) NOT NULL COMMENT '退订凭证',
  created    VARCHAR(40) NOT NULL,
  INDEX idx_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 管理后台会话表（原 admin_auth.py 的 admin_sessions）
CREATE TABLE IF NOT EXISTS orbis_admin_sessions (
  token      VARCHAR(128) PRIMARY KEY,
  created    VARCHAR(40) NOT NULL,
  expires    VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 管理后台账号（默认 admin / orbis2026，密码为 BCrypt，由程序启动时插入）
CREATE TABLE IF NOT EXISTS orbis_admin (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  username   VARCHAR(64) NOT NULL UNIQUE,
  pass_hash  VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 按需更新请求记录（原 on_demand 的 requests）
CREATE TABLE IF NOT EXISTS orbis_requests (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  iso3       VARCHAR(8) NOT NULL,
  metrics    VARCHAR(255) DEFAULT NULL,
  status     VARCHAR(32) NOT NULL DEFAULT 'done',
  created    VARCHAR(40) NOT NULL,
  INDEX idx_iso (iso3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
