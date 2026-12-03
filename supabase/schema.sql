-- ============================================================
-- 手作工坊 · Supabase 数据库初始化脚本
-- 使用方法：Supabase 控制台 → SQL Editor → New query → 粘贴本文件 → Run
-- 幂等：可重复执行（使用 if not exists / on conflict）
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- 商品表 ----------
create table if not exists products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null default '',
  price       numeric(10,2) not null check (price >= 0),
  stock       integer not null default 0 check (stock >= 0),
  description text not null default '',
  image       text not null default '',
  gallery     jsonb not null default '[]',
  active      boolean not null default true,
  featured    boolean not null default false,
  sort        integer not null default 0,
  -- 多规格：[{"name":"米白","price":168}]，空数组 = 单一价格
  variants    jsonb not null default '[]',
  created_at  timestamptz not null default now()
);

-- ---------- 商品评价表 ----------
create table if not exists reviews (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 1 and 20),
  rating     integer not null check (rating between 1 and 5),
  content    text not null check (char_length(content) between 1 and 1000),
  media      jsonb not null default '[]',
  reply      text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists reviews_product_idx on reviews (product_id, created_at desc);

-- ---------- 常见问题（店主在后台增删改，前台 FAQ 页读取） ----------
create table if not exists faqs (
  id         uuid primary key default gen_random_uuid(),
  question   text not null check (char_length(question) between 1 and 200),
  answer     text not null check (char_length(answer) between 1 and 2000),
  sort       integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists faqs_sort_idx on faqs (sort, created_at);

-- ---------- 店铺设置（收款码等，单行表） ----------
create table if not exists settings (
  id    text primary key,
  value jsonb not null default '{}'::jsonb
);

-- ---------- 订单表 ----------
create table if not exists orders (
  id            uuid primary key default gen_random_uuid(),
  order_no      text not null unique,
  customer_name text not null,
  phone         text not null check (phone ~ '^1[3-9][0-9]{9}$'), -- 大陆手机号 11 位（下单前已归一化）
  wechat        text not null default '',
  address       text not null,
  note          text not null default '',
  items         jsonb not null,
  total         numeric(10,2) not null,
  pay_method    text not null default '' check (pay_method in ('', 'wechat', 'alipay')),
  pay_note      text not null default '',
  -- 物流信息（发货时由店主填写，客户凭订单号+手机号可查）
  tracking_co   text not null default '',
  tracking_no   text not null default '',
  status        text not null default 'pending'
                check (status in ('pending','confirmed','shipped','done','cancelled')),
  created_at    timestamptz not null default now()
);

create index if not exists orders_created_at_idx on orders (created_at desc);
create index if not exists orders_status_idx on orders (status);

-- ---------- 行级安全（RLS） ----------
alter table products enable row level security;
alter table orders enable row level security;
alter table reviews enable row level security;
alter table settings enable row level security;
alter table faqs enable row level security;

-- ---------- 访问权限：RLS 管"能操作哪些行"，这里管"有没有资格访问表" ----------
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
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;

-- 商品：所有人可读，仅登录用户（店主）可写
drop policy if exists "products readable" on products;
create policy "products readable" on products for select
  using (true);

drop policy if exists "products writable by admin" on products;
create policy "products writable by admin" on products for all
  to authenticated
  using (true) with check (true);

-- 订单：游客只能插入（且只能插入“待确认”状态），列表与修改仅限店主
drop policy if exists "orders insert by anyone" on orders;
create policy "orders insert by anyone" on orders for insert
  to anon, authenticated
  with check (status = 'pending');

drop policy if exists "orders read by admin" on orders;
create policy "orders read by admin" on orders for select
  to authenticated
  using (true);

drop policy if exists "orders update by admin" on orders;
create policy "orders update by admin" on orders for update
  to authenticated
  using (true) with check (true);

drop policy if exists "orders delete by admin" on orders;
create policy "orders delete by admin" on orders for delete
  to authenticated
  using (true);

-- 评价：所有人可读、可发表（星级 1-5，内容 1-1000 字由表约束保证），仅店主可删除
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

-- 设置（收款码等）：所有人可读，仅店主可写
drop policy if exists "settings readable" on settings;
create policy "settings readable" on settings for select
  using (true);

drop policy if exists "settings writable by admin" on settings;
create policy "settings writable by admin" on settings for all
  to authenticated
  using (true) with check (true);

-- 常见问题：所有人可读，仅店主可写
drop policy if exists "faqs readable" on faqs;
create policy "faqs readable" on faqs for select
  using (true);

drop policy if exists "faqs writable by admin" on faqs;
create policy "faqs writable by admin" on faqs for all
  to authenticated
  using (true) with check (true);

-- ---------- 客户自助查单函数（订单号 + 手机号 才能查到） ----------
create or replace function lookup_order(p_order_no text, p_phone text)
returns setof orders
language sql
stable
security definer
set search_path = public
as $$
  select *
  from orders
  where upper(order_no) = upper(p_order_no)
    and phone = p_phone
  limit 1;
$$;

grant execute on function lookup_order(text, text) to anon, authenticated;

-- ---------- 图片存储桶 ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product images readable" on storage.objects;
create policy "product images readable" on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "product images upload by admin" on storage.objects;
create policy "product images upload by admin" on storage.objects for all
  to authenticated
  using (bucket_id = 'product-images') with check (bucket_id = 'product-images');

-- ---------- 评价晒图/晒视频存储桶 ----------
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

-- ---------- 示例商品（可自行修改或删除） ----------
insert into products (name, category, price, stock, description, image, gallery, featured, sort) values
('手工编织草编包','编织',168,12,'天然拉菲草手工编织，内衬棉布，容量可放 A4 物品。夏日出街、海边度假皆宜，每只纹路略有不同。','products/weaving-bag.svg','["products/weaving-bag-d1.svg","products/weaving-bag-d2.svg"]',true,1),
('粗陶手作茶杯','陶瓷',88,20,'柴烧粗陶，杯壁厚实保温，釉色自然流淌。容量约 180ml，适合茶与咖啡。','products/ceramic-cup.svg','["products/ceramic-cup-d1.svg","products/ceramic-cup-d2.svg"]',true,2),
('原木手工砧板','木作',128,8,'整块银杏木开料打磨，食品级木蜡油养护，纹理细腻不伤刀。附挂绳。','products/wood-board.svg','["products/wood-board-d1.svg","products/wood-board-d2.svg"]',false,3),
('植鞣皮手缝卡包','皮具',98,15,'意大利植鞣革，手工双针马鞍缝，可装 4-6 张卡，使用后逐渐变色形成专属光泽。','products/leather-wallet.svg','["products/leather-wallet-d1.svg","products/leather-wallet-d2.svg"]',true,4),
('大豆蜡香薰蜡烛','香薰',78,25,'天然大豆蜡 + 木质烛芯，约 40 小时燃烧，雪松与佛手柑调。','products/candle.svg','["products/candle-d1.svg","products/candle-d2.svg"]',false,5),
('苏绣真丝团扇','刺绣',258,5,'双面苏绣，真丝扇面配竹制扇柄，一针一线手工完成，附锦盒包装。','products/silk-fan.svg','["products/silk-fan-d1.svg","products/silk-fan-d2.svg"]',true,6),
('银杏叶耳环','饰品',68,30,'黄铜镀 18K 金，手工锤纹叶片，单只约 2.3g，轻盈不压耳。','products/earrings.svg','["products/earrings-d1.svg","products/earrings-d2.svg"]',false,7),
('手织羊毛围巾','针织',198,10,'100% 美利奴羊毛线手织，约 180×28cm，柔软不扎皮肤，可选颜色。','products/scarf.svg','["products/scarf-d1.svg","products/scarf-d2.svg"]',false,8)
on conflict do nothing;

-- ---------- 示例评价（可删除） ----------
insert into reviews (product_id, nickname, rating, content, created_at)
select p.id, v.nickname, v.rating, v.content, v.created_at::timestamptz
from (values
  ('手工编织草编包','海边的小周',5,'草编包比图片还好看，容量很大，装了防晒霜、伞和钱包还有富余。手工编织的纹路很整齐，背去海边玩了一天，朋友都在问链接。','2026-11-20T09:30:00Z'),
  ('粗陶手作茶杯','老茶客',5,'粗陶的手感很扎实，杯壁厚不烫手，泡乌龙茶正合适。釉色每只都不一样，我这只偏灰绿，很喜欢。','2026-11-18T02:45:00Z'),
  ('植鞣皮手缝卡包','通勤族 Leo',5,'皮子是真的植鞣革，缝线是手缝的，边油打磨得很光滑。用了两周已经开始变色，期待养出漂亮的包浆。','2026-11-24T11:05:00Z')
) as v(name, nickname, rating, content, created_at)
join products p on p.name = v.name
where not exists (select 1 from reviews r where r.nickname = v.nickname and r.content = v.content);

insert into faqs (question, answer, sort)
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
where not exists (select 1 from faqs);

-- ============================================================
-- 超时未核对收款的订单自动取消 + 回补库存
--   规则：状态为「待核对付款」且超过 settings.auto_cancel_hours 小时（0=不启用）
--         → 自动标为已取消，并把商品库存加回去
--   可在后台「收款设置」调整小时数；老项目升级见 upgrade-4.sql
-- ============================================================
create or replace function cancel_stale_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  hours integer;
  o     record;
  n     integer := 0;
begin
  select coalesce(s.value ->> 'auto_cancel_hours', '0')::integer
    into hours
    from settings s
   where s.id = 'main';

  if hours is null or hours <= 0 then
    return 0;
  end if;

  for o in
    select id
      from orders
     where status = 'pending'
       and created_at < now() - make_interval(hours => hours)
  loop
    -- 状态一变，库存回补由 orders_stock_sync 触发器统一处理（避免加两次）
    update orders set status = 'cancelled' where id = o.id;
    n := n + 1;
  end loop;

  return n;
end;
$$;

grant execute on function cancel_stale_orders() to anon, authenticated;

-- ============================================================
-- 库存联动：下单自动扣减、取消自动回补
--   security definer：游客下单时也能改到商品库存
-- ============================================================
create or replace function public.orders_stock_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  src   jsonb;
  it    jsonb;
  qty   integer;
  delta integer;
begin
  if tg_op = 'INSERT' then
    src := coalesce(new.items, '[]'::jsonb);
    delta := -1;                       -- 下单：扣库存
  elsif tg_op = 'DELETE' then
    if old.status = 'cancelled' then
      return null;                     -- 取消时已回补，删除不再加
    end if;
    src := coalesce(old.items, '[]'::jsonb);
    delta := 1;                        -- 删除未取消的订单：回补库存
  else
    if old.status is not distinct from new.status then
      return new;                     -- 状态没变，不动库存
    end if;
    if new.status = 'cancelled' then
      src := coalesce(old.items, '[]'::jsonb);
      delta := 1;                     -- 取消：回补库存
    elsif old.status = 'cancelled' then
      src := coalesce(new.items, '[]'::jsonb);
      delta := -1;                    -- 撤销取消：重新扣
    else
      return new;                     -- 其它状态流转不影响库存
    end if;
  end if;

  for it in select * from jsonb_array_elements(src) loop
    qty := coalesce((it ->> 'quantity')::integer, 0);
    if qty <= 0 then
      continue;
    end if;
    if delta > 0 then
      update products
         set stock = coalesce(stock, 0) + qty
       where id::text = it ->> 'product_id';
    else
      update products
         set stock = greatest(0, coalesce(stock, 0) - qty)
       where id::text = it ->> 'product_id';
    end if;
  end loop;

  return new;
end;
$$;

grant execute on function public.orders_stock_sync() to anon, authenticated;

drop trigger if exists orders_stock_sync on public.orders;
create trigger orders_stock_sync
  after insert or update of status or delete on public.orders
  for each row
  execute function public.orders_stock_sync();

-- 每 30 分钟自动执行一次（不可用时忽略，打开后台也会兜底触发）
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  null;
end $$;

do $$
begin
  perform cron.schedule('cancel-stale-orders', '*/30 * * * *', 'select cancel_stale_orders()');
exception when others then
  null;
end $$;

-- ============================================================
-- 最后一步：创建店主账号
-- Supabase 控制台 → Authentication → Users → Add user
--   Email:    shop@example.com（换成你的邮箱）
--   Password: 设置一个强密码（至少 12 位）
--   取消勾选 "Auto Confirm User"（或保持勾选以便直接登录）
-- 保存后即可在网站 /admin 用该邮箱密码登录管理后台。
-- ============================================================
