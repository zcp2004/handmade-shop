-- ============================================================
-- 升级 10：删除订单时回补库存
--   问题：orders_stock_sync 只挂在 INSERT / UPDATE 上，
--         删除「待核对付款」的测试单或恶意单不会归还库存，
--         库存会越删越少。
--   规则：删除时，只要订单不是「已取消」（取消时已回补过）
--         就把库存加回去；已取消的订单删除时不再重复回补。
--   在 Supabase SQL Editor 里整段执行即可。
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

  return null;
end;
$$;

grant execute on function public.orders_stock_sync() to anon, authenticated;

drop trigger if exists orders_stock_sync on public.orders;
create trigger orders_stock_sync
  after insert or update of status or delete on public.orders
  for each row
  execute function public.orders_stock_sync();

-- 把被吃掉的测试库存补回去（团扇 5 / 耳环 30 / 围巾 10 为初始值）
update products set stock = 30 where name = '银杏叶耳环' and stock = 29;
update products set stock = 10 where name = '手织羊毛围巾' and stock = 9;

select 'OK：升级 10 完成（删除订单回补库存）' as result;
