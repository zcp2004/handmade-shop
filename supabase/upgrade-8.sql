-- =====================================================================
-- 升级脚本 8：订单增加物流信息字段（快递公司 + 快递单号）
-- 用法：复制本文件全部内容 → Supabase Dashboard → SQL Editor → Run
-- 期望输出：绿色的 OK：物流字段已添加（tracking_co / tracking_no）
-- =====================================================================

alter table public.orders
  add column if not exists tracking_co text not null default '',
  add column if not exists tracking_no text not null default '';

comment on column public.orders.tracking_co is '快递公司（如 顺丰/中通），发货时店主在后台填写';
comment on column public.orders.tracking_no is '快递单号，客户可在订单查询页复制并查件';

-- 保证已有的订单也能读到（默认空字符串，前端按“未发货”处理）
update public.orders set tracking_co = coalesce(tracking_co, ''),
                         tracking_no = coalesce(tracking_no, '')
where tracking_co is null or tracking_no is null;

select 'OK：物流字段已添加（tracking_co / tracking_no）' as result;
