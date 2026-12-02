-- ============================================================
-- 升级脚本 v4：超时未核对收款的订单自动取消 + 回补库存
-- （全新项目直接执行 schema.sql 即可，无需本脚本）
-- 用法：Supabase 控制台 → SQL Editor → 粘贴执行
--
-- 规则：订单状态为「待核对付款」，且下单时间超过
--       settings.auto_cancel_hours 小时（0 = 不启用）→ 自动标为已取消，
--       并把对应商品库存加回去。可在后台「收款设置」里调整小时数。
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
  it    jsonb;
  n     integer := 0;
begin
  -- 读取后台设置（没有该行或为 0 表示不启用）
  select coalesce(s.value ->> 'auto_cancel_hours', '0')::integer
    into hours
    from settings s
   where s.id = 'main';

  if hours is null or hours <= 0 then
    return 0;
  end if;

  for o in
    select id, items
      from orders
     where status = 'pending'
       and created_at < now() - make_interval(hours => hours)
  loop
    -- 逐件回补库存（用文本比较避免脏数据导致整段报错）
    for it in select * from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
      update products
         set stock = greatest(0, coalesce(stock, 0) + coalesce((it ->> 'quantity')::integer, 0))
       where id::text = it ->> 'product_id';
    end loop;

    update orders set status = 'cancelled' where id = o.id;
    n := n + 1;
  end loop;

  return n;
end;
$$;

grant execute on function cancel_stale_orders() to anon, authenticated;

-- 定时任务：每 30 分钟自动执行一次（打开后台时也会兜底触发一次）
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  null; -- 扩展不可用时忽略，靠打开后台时兜底
end $$;

do $$
begin
  perform cron.schedule(
    'cancel-stale-orders',
    '*/30 * * * *',
    'select cancel_stale_orders()'
  );
exception when others then
  null; -- 已存在同名任务等情况忽略
end $$;

-- 想关掉定时任务时执行：select cron.unschedule('cancel-stale-orders');
