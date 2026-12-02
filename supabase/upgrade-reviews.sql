-- ============================================================
-- 升级脚本：为已运行的数据库添加「相册」与「评价」功能
-- （全新项目直接执行 schema.sql 即可，无需本脚本）
-- 用法：Supabase 控制台 → SQL Editor → 粘贴执行
-- ============================================================

-- 1) 商品表新增相册字段（图片/视频地址数组）
alter table products add column if not exists gallery jsonb not null default '[]';

-- 2) 评价表
create table if not exists reviews (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 1 and 20),
  rating     integer not null check (rating between 1 and 5),
  content    text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists reviews_product_idx on reviews (product_id, created_at desc);

alter table reviews enable row level security;

-- 3) 评价权限：所有人可读可评，仅店主可删改
drop policy if exists "reviews readable" on reviews;
create policy "reviews readable" on reviews for select
  using (true);

drop policy if exists "reviews insert by anyone" on reviews;
create policy "reviews insert by anyone" on reviews for insert
  to anon, authenticated
  with check (true);

drop policy if exists "reviews update by admin" on reviews;
create policy "reviews update by admin" on reviews for update
  to authenticated
  using (true) with check (true);

drop policy if exists "reviews delete by admin" on reviews;
create policy "reviews delete by admin" on reviews for delete
  to authenticated
  using (true);

-- 完成后即可在管理后台看到「评价管理」标签
