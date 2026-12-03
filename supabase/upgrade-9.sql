-- =====================================================================
-- 升级脚本 9：商家回复评价 + 常见问题表 + 商品多规格
-- 用法：复制本文件全部内容 → Supabase Dashboard → SQL Editor → Run
-- 期望输出：绿色的 OK：升级 9 完成（评价回复 / 常见问题 / 商品多规格）
-- 幂等：可重复执行
-- =====================================================================

-- ---------- 1) 评价表新增「店主回复」 ----------
alter table public.reviews
  add column if not exists reply text not null default '';

comment on column public.reviews.reply is '店主对评价的回复，空字符串 = 未回复';

-- ---------- 2) 常见问题表（店主在后台增删改，前台 FAQ 页读取） ----------
create table if not exists public.faqs (
  id         uuid primary key default gen_random_uuid(),
  question   text not null check (char_length(question) between 1 and 200),
  answer     text not null check (char_length(answer) between 1 and 2000),
  sort       integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists faqs_sort_idx on public.faqs (sort, created_at);

alter table public.faqs enable row level security;

grant select on public.faqs to anon, authenticated;
grant insert, update, delete on public.faqs to authenticated;

drop policy if exists "faqs readable" on public.faqs;
create policy "faqs readable" on public.faqs for select
  using (true);

drop policy if exists "faqs writable by admin" on public.faqs;
create policy "faqs writable by admin" on public.faqs for all
  to authenticated
  using (true) with check (true);

-- 若表是首次创建，把内置的 8 条常见问题灌进去（已存在则跳过）
insert into public.faqs (question, answer, sort)
select * from (values
  ('怎么下单？',
   '挑好商品加入购物车 → 填写收货人、电话、地址 → 用微信/支付宝扫描店铺收款码付款 → 勾选「我已付款」提交订单。全程无需注册账号。', 1),
  ('为什么要先付款才能提交订单？',
   '手作商品多为小批量制作，先付款可以为您锁定库存、避免被占用。店主核对到您的付款后会立即安排发货。', 2),
  ('怎么付款？会付错吗？',
   '下单第二步会显示店铺收款码，可直接长按识别或用另一部手机扫码支付，页面上有「复制金额」按钮可复制应付数字。付款后可在付款留言里填上流水号后四位，方便店主快速核对。', 3),
  ('多久发货？运费怎么算？',
   '店主核对收款后一般当天或次日发出，手工定制件可能需要 3-7 天（商品页与下单备注会说明）。运费与包邮规则以商品页说明为准，有疑问可先在订单备注里问店主。', 4),
  ('可以定制 / 刻字吗？',
   '大部分商品支持定制与刻字，请在「订单备注」里写清要求（文字、尺寸、颜色等），店主会在发货前与您确认细节。', 5),
  ('怎么查询订单进度？',
   '点顶部「订单查询」，输入订单号 + 下单手机号即可；在本机下过单的话，查询页会直接列出您的最近订单，一键查看。', 6),
  ('收到后不满意可以退换吗？',
   '非定制商品在不影响二次销售的情况下支持 7 天无理由退换；定制类、贴身类商品因手工制作无法退换。有问题请先联系店主，我们会负责到底。', 7),
  ('商品图片和实物一样吗？',
   '每件都是手工完成，会有细微差异，这正是手作的特点；图片仅供参考，色差以实物为准。', 8)
) as v(question, answer, sort)
where not exists (select 1 from public.faqs);

-- ---------- 3) 商品表新增「多规格」 ----------
-- variants 结构：[{"name":"米白","price":168}, {"name":"墨绿","price":178}]
-- 空数组 [] = 未启用多规格，走原来的单一价格逻辑
-- 库存仍按商品整体计算（不拆分到单个规格），原有自动扣库存触发器无需改动
alter table public.products
  add column if not exists variants jsonb not null default '[]';

comment on column public.products.variants is '多规格选项数组，空数组=单一价格；price 为该规格的售价';

update public.products
set variants = coalesce(variants, '[]'::jsonb)
where variants is null;

select 'OK：升级 9 完成（评价回复 / 常见问题 / 商品多规格）' as result;
