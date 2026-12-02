-- ============================================================
-- 升级脚本 v6：重建全部数据库策略（幂等，不动你的商品/订单数据）
--
-- 适用症状：下单报错
--   new row violates row-level security policy for table "orders"
--
-- 脚本末尾会用「游客身份」自动下一单自检，成功即策略生效，
-- 然后自动删掉自检订单，不留垃圾数据。
-- 用法：Supabase 控制台 → SQL Editor → 粘贴 → Run
-- ============================================================

-- 1) 确保四张表开启行级安全
alter table public.products enable row level security;
alter table public.orders    enable row level security;
alter table public.reviews   enable row level security;
alter table public.settings  enable row level security;

-- 2) 权限（与策略配套，重复执行无副作用）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;

-- 3) 商品：所有人可读，仅店主可写
drop policy if exists "products readable" on public.products;
create policy "products readable" on public.products for select
  using (true);
drop policy if exists "products writable by admin" on public.products;
create policy "products writable by admin" on public.products for all
  to authenticated
  using (true) with check (true);

-- 4) 订单：游客只能插入「待核对付款」状态；查看/修改/删除仅限店主
drop policy if exists "orders insert by anyone" on public.orders;
create policy "orders insert by anyone" on public.orders for insert
  to anon, authenticated
  with check (status = 'pending');
drop policy if exists "orders read by admin" on public.orders;
create policy "orders read by admin" on public.orders for select
  to authenticated
  using (true);
drop policy if exists "orders update by admin" on public.orders;
create policy "orders update by admin" on public.orders for update
  to authenticated
  using (true) with check (true);
drop policy if exists "orders delete by admin" on public.orders;
create policy "orders delete by admin" on public.orders for delete
  to authenticated
  using (true);

-- 5) 评价：所有人可读可发，仅店主可改可删
drop policy if exists "reviews readable" on public.reviews;
create policy "reviews readable" on public.reviews for select
  using (true);
drop policy if exists "reviews insert by anyone" on public.reviews;
create policy "reviews insert by anyone" on public.reviews for insert
  to anon, authenticated
  with check (true);
drop policy if exists "reviews update by admin" on public.reviews;
create policy "reviews update by admin" on public.reviews for update
  to authenticated
  using (true) with check (true);
drop policy if exists "reviews delete by admin" on public.reviews;
create policy "reviews delete by admin" on public.reviews for delete
  to authenticated
  using (true);

-- 6) 设置（收款码）：所有人可读，仅店主可写
drop policy if exists "settings readable" on public.settings;
create policy "settings readable" on public.settings for select
  using (true);
drop policy if exists "settings writable by admin" on public.settings;
create policy "settings writable by admin" on public.settings for all
  to authenticated
  using (true) with check (true);

-- 7) 图片存储桶策略
drop policy if exists "product images readable" on storage.objects;
create policy "product images readable" on storage.objects for select
  using (bucket_id = 'product-images');
drop policy if exists "product images upload by admin" on storage.objects;
create policy "product images upload by admin" on storage.objects for all
  to authenticated
  using (bucket_id = 'product-images') with check (bucket_id = 'product-images');
drop policy if exists "review media readable" on storage.objects;
create policy "review media readable" on storage.objects for select
  using (bucket_id = 'review-media');
drop policy if exists "review media upload" on storage.objects;
create policy "review media upload" on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'review-media');

-- 8) 自检：切到游客身份下一笔测试单（成功 = 游客能下单）
set role anon;
insert into public.orders (order_no, customer_name, phone, wechat, address, note, items, total, pay_method, pay_note, status)
values ('RLS-SELFTEST', '策略自检', '00000000000', '', '自检地址', '脚本自检，可忽略',
        '[{"product_id":"selftest","name":"自检","price":0,"quantity":1}]'::jsonb,
        0, 'wechat', '', 'pending');
reset role;

-- 9) 清掉自检订单（管理员身份，不受策略限制）
delete from public.orders where order_no = 'RLS-SELFTEST';

select 'OK：策略已重建，游客下单自检通过' as result;
