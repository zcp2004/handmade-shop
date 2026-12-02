-- ============================================================
-- 升级脚本 v2：收款码付款 + 评价晒图/晒视频
-- （全新项目直接执行 schema.sql 即可，无需本脚本）
-- 用法：Supabase 控制台 → SQL Editor → 粘贴执行
-- ============================================================

-- 1) 订单表：记录客户扫码付款方式与付款留言
alter table orders add column if not exists pay_method text not null default '';
alter table orders add column if not exists pay_note text not null default '';

-- 2) 评价表：支持附带图片/视频
alter table reviews add column if not exists media jsonb not null default '[]';

-- 3) 店铺设置表（收款码、付款说明、联系方式）
create table if not exists settings (
  id    text primary key,
  value jsonb not null default '{}'::jsonb
);

alter table settings enable row level security;

drop policy if exists "settings readable" on settings;
create policy "settings readable" on settings for select
  using (true);

drop policy if exists "settings writable by admin" on settings;
create policy "settings writable by admin" on settings for all
  to authenticated
  using (true) with check (true);

-- 4) 评价晒图/晒视频存储桶
insert into storage.buckets (id, name, public)
values ('review-media', 'review-media', true)
on conflict (id) do nothing;

drop policy if exists "review media readable" on storage.objects;
create policy "review media readable" on storage.objects for select
  using (bucket_id = 'review-media');

drop policy if exists "review media upload" on storage.objects;
create policy "review media upload" on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'review-media');

-- 完成后：后台会出现「收款设置」标签，可上传微信/支付宝收款码
