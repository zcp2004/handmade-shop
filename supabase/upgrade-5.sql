-- ============================================================
-- 升级脚本 v5：补齐表/函数/存储桶权限
-- （全新项目直接执行 schema.sql 即可，本脚本用于已建过库、
--   但报错 "permission denied for table xxx" 的情况）
-- 用法：Supabase 控制台 → SQL Editor → 粘贴执行
--
-- 说明：RLS（行级安全策略）负责"能操作哪些行"，本脚本负责
--       "有没有资格访问这些表"。两者配合才完整，策略在
--       schema.sql 里已经建好，这里只补访问权限。
-- ============================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated;

grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;

-- 存储桶：商品图与评价晒图的上传/读取（行级仍由存储策略控制）
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;

-- 验证（可选）：应返回 8 行商品
-- select id, name, price from products;
