-- ============================================================
-- 升级脚本 v3：商品上架/下架开关
-- （全新项目直接执行 schema.sql 即可，无需本脚本）
-- 用法：Supabase 控制台 → SQL Editor → 粘贴执行
-- ============================================================

alter table products add column if not exists active boolean not null default true;

-- 完成后：后台商品卡片出现「下架 / 重新上架」按钮
