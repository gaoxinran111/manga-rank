-- ============================================================
--  漫剧榜单系统 数据库 Schema
--  目标：腾讯云 TDSQL-C (MySQL 8.0 兼容)
--  字符集统一 utf8mb4，全部 InnoDB
-- ============================================================

CREATE DATABASE IF NOT EXISTS manga_rank
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE manga_rank;

-- ------------------------------------------------------------
-- 1. 作品主表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS works (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    source_id        VARCHAR(64)  NOT NULL          COMMENT '来源平台内部 ID',
    source_platform  VARCHAR(20)  NOT NULL DEFAULT 'hongguo',
    title            VARCHAR(255) NOT NULL,
    cover_url        TEXT,
    category         ENUM('ai','2d','3d') NOT NULL DEFAULT '2d',
    episode_count    INT          NOT NULL DEFAULT 0,
    update_status    VARCHAR(20)  NOT NULL DEFAULT '连载中',
    first_on_list    DATE         NULL              COMMENT '首次上榜日期',
    last_on_list     DATE         NULL              COMMENT '最近一次上榜日期',
    consecutive_days INT          NOT NULL DEFAULT 0 COMMENT '当前连续在榜天数',
    total_days       INT          NOT NULL DEFAULT 0 COMMENT '历史累计在榜天数',
    current_rank     INT          NULL              COMMENT '当前总榜排名，未上榜为 NULL',
    current_score    DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_source (source_platform, source_id),
    INDEX idx_category (category),
    INDEX idx_rank (current_rank),
    INDEX idx_score (current_score DESC)
) ENGINE=InnoDB COMMENT='作品主表';

-- ------------------------------------------------------------
-- 2. 标签表 + 关联表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tags (
    id   INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    UNIQUE KEY uk_name (name)
) ENGINE=InnoDB COMMENT='标签字典';

CREATE TABLE IF NOT EXISTS work_tags (
    work_id INT NOT NULL,
    tag_id  INT NOT NULL,
    PRIMARY KEY (work_id, tag_id),
    INDEX idx_tag (tag_id),
    CONSTRAINT fk_wt_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE,
    CONSTRAINT fk_wt_tag  FOREIGN KEY (tag_id)  REFERENCES tags(id)  ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='作品-标签关联';

-- ------------------------------------------------------------
-- 3. 每日数据快照（趋势分析的核心）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_snapshots (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    work_id       INT  NOT NULL,
    snapshot_date DATE NOT NULL,
    rank_position INT  NULL,
    score         DECIMAL(10,2) NOT NULL DEFAULT 0,
    play_count    BIGINT NOT NULL DEFAULT 0,
    like_count    BIGINT NOT NULL DEFAULT 0,
    play_delta    BIGINT NOT NULL DEFAULT 0 COMMENT '相对前一天的播放增量',
    like_delta    BIGINT NOT NULL DEFAULT 0 COMMENT '相对前一天的点赞增量',
    UNIQUE KEY uk_work_date (work_id, snapshot_date),
    INDEX idx_date (snapshot_date),
    INDEX idx_date_rank (snapshot_date, rank_position),
    CONSTRAINT fk_ds_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='每日快照';

-- ------------------------------------------------------------
-- 4. 榜单历史（每日生成的全量榜单，含分类榜与总榜）
--    category='all' 表示总榜；ai/2d/3d 为分类榜
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rank_history (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    rank_date     DATE NOT NULL,
    category      ENUM('all','ai','2d','3d') NOT NULL,
    rank_position INT  NOT NULL,
    work_id       INT  NOT NULL,
    score         DECIMAL(10,2) NOT NULL DEFAULT 0,
    UNIQUE KEY uk_date_cat_rank (rank_date, category, rank_position),
    INDEX idx_date_cat (rank_date, category),
    INDEX idx_work (work_id),
    CONSTRAINT fk_rh_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='榜单历史快照';

-- ------------------------------------------------------------
-- 5. 爬取日志（运维可观测性）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS crawl_logs (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    run_date    DATE NOT NULL,
    platform    VARCHAR(20) NOT NULL,
    status      ENUM('success','partial','failed') NOT NULL,
    item_count  INT NOT NULL DEFAULT 0,
    duration_ms INT NOT NULL DEFAULT 0,
    message     TEXT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_run_date (run_date)
) ENGINE=InnoDB COMMENT='每日爬取记录';

-- ------------------------------------------------------------
-- 6. 本地后台关注列表（无登录 MVP 版）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_follows (
    work_id    INT NOT NULL PRIMARY KEY,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_follow_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='后台关注作品';

-- ------------------------------------------------------------
-- 7. 用户账号表（含子管理员和普通用户，总管理员由 .env 配置）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admins (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('admin','user') NOT NULL DEFAULT 'user' COMMENT 'admin=子管理员, user=普通用户',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='用户账号（含子管理员和普通用户）';

-- ------------------------------------------------------------
-- 8. 邀请码表（总管理员生成，用于注册）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invite_codes (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    code          VARCHAR(32)  NOT NULL UNIQUE,
    used_by       VARCHAR(100) NULL     COMMENT '使用者邮箱，NULL表示未使用',
    used_at       TIMESTAMP    NULL     COMMENT '使用时间',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code (code),
    INDEX idx_used (used_by)
) ENGINE=InnoDB COMMENT='邀请码';

-- ------------------------------------------------------------
-- 9. 版权内容（书本/资源管理）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS copyright_books (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(255) NOT NULL          COMMENT '书名/资源标题',
    author        VARCHAR(100) NULL              COMMENT '作者',
    description   TEXT         NULL              COMMENT '简介描述',
    cover_url     TEXT         NULL              COMMENT '封面图片URL',
    price         DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '价格（0=免费）',
    category      VARCHAR(50)  NOT NULL DEFAULT '通用' COMMENT '分类',
    file_url      TEXT         NULL              COMMENT '资源链接/下载地址',
    status        ENUM('active','inactive') NOT NULL DEFAULT 'active' COMMENT '上架状态',
    created_by    VARCHAR(100) NULL              COMMENT '上传管理员',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_category (category)
) ENGINE=InnoDB COMMENT='版权内容资源';

-- ------------------------------------------------------------
-- 10. 全站通知公告
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notices (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(100) NOT NULL          COMMENT '公告标题',
    content       TEXT         NOT NULL          COMMENT '公告内容',
    type          ENUM('info','warning','success','error') NOT NULL DEFAULT 'info' COMMENT '公告类型',
    active        TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '1=启用 0=禁用',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_active (active)
) ENGINE=InnoDB COMMENT='全站通知公告';

-- ------------------------------------------------------------
-- 11. 素材/文案（管理员发布，指定用户可见）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS materials (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    content       TEXT         NULL              COMMENT '文案内容',
    image_url     TEXT         NULL              COMMENT '图片URL',
    created_by    VARCHAR(100) NULL              COMMENT '发布者',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='素材文案';
