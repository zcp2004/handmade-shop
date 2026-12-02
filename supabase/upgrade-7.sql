-- ============================================================
-- 升级脚本 v7：下单自动扣减库存 / 订单取消自动回补
--
-- 背景：云端数据库此前没有库存联动，客户下单后库存数字不变，
--       卖光了页面仍显示有货，可能超卖。
-- 本脚本：
--   ① 新订单插入 → 自动扣减对应商品库存
--   ② 订单被取消（手动或超时自动）→ 自动把库存加回去
--   ③ 已取消订单恢复为有效状态 → 重新扣减
--
-- ⚠️ 只影响本脚本执行之后**新产生**的订单。
--    旧的测试订单请在后台用「🗑 删除订单」删掉，
--    不要点「取消」——那会给库存多加回去。
--
-- 用法：Supabase 控制台 → SQL Editor → 粘贴 → Run
-- 结果应显示：OK：下单自动扣减库存已启用
-- ============================================================

-- 1) 库存联动函数（security definer：游客下单也能扣减库存）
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
  after insert or update of status on public.orders
  for each row
  execute function public.orders_stock_sync();

-- 2) 超时自动取消：库存回补改由上面的触发器统一处理（避免加两次）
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
    update orders set status = 'cancelled' where id = o.id;
    n := n + 1;
  end loop;

  return n;
end;
$$;

grant execute on function cancel_stale_orders() to anon, authenticated;

select 'OK：下单自动扣减库存已启用' as result;
