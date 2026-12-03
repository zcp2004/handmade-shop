# 从零上手 · 手把手指南

> **目标**：网站上线 → 手机能下单 → 你手机微信**实时收到新订单提醒** → 手机电脑随时登录后台。
> **总耗时约 30~40 分钟**，全程免费，不需要信用卡，不需要懂代码。
> **每完成一大步，回到这里打勾** ✅，中途卡住就回到对应章节看"卡住了怎么办"。

---

## 📍 当前进度（自动更新）

| 步骤                      | 状态                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 第 0 步 账号              | ✅ GitHub + Supabase（Server酱第 7 步再注册）                                                                       |
| 第 1 步 数据库            | ✅ 建好，8 件示例商品已入库                                                                                         |
| 第 2 步 店主账号          | ✅ 已用邀请码注册并登录后台                                                                                         |
| 第 3 步 填数据库地址      | ✅                                                                                                                  |
| 第 4 步 本地试跑          | ✅                                                                                                                  |
| 第 5 步 发布上线          | ✅ **网站已上线：<https://zcp2004.github.io/handmade-shop/>**                                                       |
| 第 6 步 上传收款码        | ✅ 微信 + 支付宝收款码已上传并验证                                                                                  |
| 第 7 步 微信推送          | ✅ Server酱接入，新订单 5 秒进微信                                                                                  |
| 第 8 步 手机电脑登录      | ✅                                                                                                                  |
| 第 9 步 验收              | ✅ 全流程通过（下单→提醒→核对→查单→改价生效）                                                                       |
| 第 10 步 物流功能         | ✅ 已跑 `upgrade-8.sql`，填单号→发货→客户查件全流程通过                                                             |
| 第 11 步 数据库升级 9     | ✅ 已跑 `upgrade-9.sql`（评价回复 / 常见问题 / 商品多规格）                                                         |
| 第 12 步 优化轮 2/3/4/5/6 | ✅ 数据看板、店主回复、FAQ 后台可编辑、商品多规格、无障碍+SEO 全部上线并验收通过（Lighthouse 无障碍 100 / SEO 100） |
| 第 13 步 数据库升级 10    | ✅ 已跑 `upgrade-10.sql`（删订单回补库存 + 测试少的 2 件已补回）                                                    |
| 第 14 步 换店主微信提醒   | ⏳ **最后做**（见下方第 14 步；做完前你的微信继续收提醒，店主无需操作）                                             |

---

## 第 0 步：准备 3 个免费账号（约 5 分钟）

| 账号         | 用途                         | 在哪注册                                              |
| ------------ | ---------------------------- | ----------------------------------------------------- |
| **GitHub**   | 存代码 + 免费托管网站        | <https://github.com> （你可能已有）                   |
| **Supabase** | 免费数据库（商品/订单/评价） | <https://supabase.com> 用 GitHub 账号直接授权登录即可 |
| **Server酱** | 把新订单推到你微信           | <https://sct.ftqq.com> 微信扫码登录                   |

> 想要更大的微信推送额度，把 Server酱换成 **PushPlus**：<https://www.pushplus.plus> 微信扫码，后面步骤里二选一即可。

### 账号归属：谁用什么（可以和店主不是同一个人）

| 层                                  | 用谁的信息                           | 店主/客户是否需要知道     |
| ----------------------------------- | ------------------------------------ | ------------------------- |
| ① GitHub + Supabase（建站、存数据） | **建站的人**（你）                   | ❌ 完全不需要，纯技术账号 |
| ② `/admin` 后台邮箱密码             | **店主**（第 2 步自己注册 / 你建号） | ✅ 店主只记这一个         |
| ③ 微信推送 Server酱扫码的微信       | **收新订单的人**                     | ❌ 谁收单就用谁的微信扫   |
| ④ 收款码、店名、联系方式            | **店主**（后台里随时改）             | 客户可见，本来就该公开    |

> 想给店主和你自己各开一个后台号：Supabase → Authentication → Users 里可以添加多个用户，都能登 `/admin`。
> 以后要交接：GitHub 仓库 Settings → Transfer、Supabase 项目在 Organization 设置里转让，各 1 分钟。

✅ **已完成**：GitHub + Supabase 账号（Server酱留到第 7 步注册）

---

## 第 1 步：创建 Supabase 数据库（约 5 分钟）

1. 打开 <https://supabase.com> → **Sign in** → 用 GitHub 授权登录。
2. 点 **New Project**（新建项目），填写：
   - **Name**：`handmade-shop`（随便起）
   - **Database Password**：点 _Generate a password_ 自动生成 → **复制存进记事本**（以后一般用不到，但别丢）
   - **Region**：选 `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)`（国内访问较快）
   - 套餐选 **Free**（免费）→ 点 **Create new project**
3. 等待约 2 分钟（状态变绿即可）。
4. 左侧菜单 **SQL Editor** → 点 **New query**：
   - 用记事本/VS Code 打开本仓库的 `supabase/schema.sql`，**全选复制**（Ctrl+A → Ctrl+C）
   - 粘贴进 SQL Editor → 点右下 **Run**
   - 看到 `Success. No rows returned` 即成功（表已建好、示例商品和评价已插入）
5. 记下两个值：左侧 **Project Settings** → **API**：
   - **Project URL**（形如 `https://abcdefgh.supabase.co`）
   - **anon public** key（一长串字符）
   - 都存进记事本。

**卡住了怎么办**

- 页面英文看不懂？浏览器右键 → 翻译成中文。
- Run 报红字？把红字发给我；多半是粘贴不完整，重新复制整个文件再试。
- 已经建过库的老项目：不要重跑 schema.sql，改跑 `supabase/upgrade-reviews.sql` → `upgrade-2.sql` → `upgrade-3.sql` → `upgrade-4.sql`。

✅ **已完成**：数据库建好、schema.sql + 升级脚本执行成功、URL 和 key 已填入配置

---

## 第 2 步：给店主开登录账号（二选一，约 5 分钟）

### 方式 A · 店主自己注册（推荐）

你只配一次，之后店主打开 `/admin` 用邀请码 10 秒完成注册：

1. **编一个邀请码**：随手一串（例如 `shouzuo-2026`），存记事本，待会儿发给店主。
2. **存密钥**：Supabase 左侧 **Edge Functions** → **Manage secrets** → **Add new secret**，加两条：
   - `REGISTER_INVITE_CODE` = 你的邀请码
   - `SERVICE_ROLE_KEY` = **Project Settings** → **API** → 复制 `service_role` key（`sb_secret_` 开头）
3. **建函数**：**Edge Functions** → **Create a new function** → 名称 `admin-register` → 把 `supabase/functions/admin-register/index.ts` 全文粘进去 → **Deploy**。
4. 把 `网址/admin` + 邀请码发给店主，他自己注册登录，你不用再管。

### 方式 B · 你替他建号

Supabase 左侧 **Authentication** → **Users** → **Add user** → 填**店主的邮箱** + 12 位以上密码 → 保持 **Auto Confirm User** 勾选 → Create user，把邮箱密码发给店主。

✅ **已完成**：邀请码注册配置完毕（函数已部署），账号已注册并登录后台

---

## 第 3 步：把数据库地址填进项目（2 分钟）

在项目文件夹里复制配置模板：

```bat
cd /d D:\手工
copy .env.example .env
```

用记事本打开 `.env`，替换成你第 1 步记下的两个值：

```
VITE_SUPABASE_URL=https://abcdefgh.supabase.co
VITE_SUPABASE_ANON_KEY=你的anon_public_key
```

> `anon` 密钥本来就是给浏览器公开用的，配合数据库权限是安全的；**不要**把 `service_role` 密钥写进来。

✅ **已完成**：本地 `.env` 与线上仓库变量均已填写

---

## 第 4 步：本地试跑一次（3 分钟）

```bash
npm install     # 第一次需要，装依赖（约 1-2 分钟）
npm run dev
```

浏览器打开 <http://localhost:5173>：

- 顶部**没有**"本地演示模式"黄条 = 已连上云端 ✅
- 打开 <http://localhost:5173/admin> 用第 2 步的邮箱密码登录，能看到商品和订单管理 ✅

> 以后要看演示效果，在后台点「退出」，删掉 `.env` 里的两行就回到演示模式。

✅ **已完成**：本地连通、后台能登录

---

## 第 5 步：发布到 GitHub（约 10 分钟）

1. 打开 <https://github.com> → 右上 **＋** → **New repository**：
   - 仓库名：`handmade-shop`（记下，网址要用）
   - 选 **Public**（Pages 免费版要求公开）
   - 勾选 _Add a README file_ → **Create repository**
2. **上传代码**（二选一）：
   - **方式 A · GitHub Desktop（推荐，点鼠标就行）**：安装 <https://desktop.github.com> → File → Add Local Repository → 选 `D:\手工` → 左上 **Publish repository** → 选刚建的仓库 → Push。
   - **方式 B · 让我来**：告诉我你的 GitHub 用户名和仓库地址，我在这里帮你执行 git 命令（会让你在弹窗里登录一次）。
3. **开启 Pages**：仓库页面 → **Settings** → 左侧 **Pages** → **Source** 选 `GitHub Actions` → 保存。
4. **填数据库变量**：**Settings** → **Secrets and variables** → **Actions** → **Variables** 标签 → **New repository variable**，添加两条：
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon key
5. **Actions** 标签 → 等 `Deploy to GitHub Pages` 跑完（绿勾，约 1-2 分钟）。
   - 构建会先跑 `typecheck + format` 质量检查，红了就先别上线，把失败日志发我。
6. 完成后访问：`https://你的用户名.github.io/handmade-shop/`

**卡住了怎么办**

- Actions 报错：点进红叉 → 把日志最后 20 行发我。
- 页面 404：等 1 分钟刷新；还不行检查第 3 步 Pages Source 是否选了 GitHub Actions。

✅ **已完成**：网站公网可访问 **<https://zcp2004.github.io/handmade-shop/>**、`/admin` 能登录、子页面刷新不 404

---

## 第 6 步：上传你的收款码（2 分钟，**必做，否则客户无法下单**）

1. 手机保存两张图：
   - 微信：我 → 服务 → 收付款 → **保存收款码**
   - 支付宝：收付款 → 我的收款码 → 保存
2. 电脑打开 `你的网址/admin` → **收款设置**：
   - 分别点「上传图片」传两张收款码
   - 收款码说明填：`扫码后请输入订单金额，付款留言写订单号`
   - 点 **保存设置**

✅ 收款码已上传

---

## 第 7 步：开通微信推送（5 分钟，新订单直接进微信）

1. **拿密钥**（微信扫码）：
   - 打开 <https://sct.ftqq.com> → 微信扫码登录 → 复制 **SendKey**（`SCT` 开头）
2. **存密钥**：Supabase 左侧 **Edge Functions** → **Manage secrets** → **Add new secret**：
   - Name：`SERVERCHAN_KEY`，Value：刚复制的 SendKey → Save
3. **创建函数**：**Edge Functions** → **Create a new function**：
   - Name：`notify-new-order`
   - 把仓库里 `supabase/functions/notify-new-order/index.ts` **全文复制粘贴**进去 → **Deploy**
4. **接触发器**：左侧 **Database Webhooks** → **Create a new webhook**：
   - Name：`new-order`
   - Table：`orders`，Event type：**INSERT**
   - Type：选 **Supabase Function** → 选 `notify-new-order`
   - 点 **Create webhook**
5. **测试**：手机打开你的店铺 → 随便下一笔单 → **2~5 秒内微信收到**「🔔 新订单 XXXX · ¥xx」

**卡住了怎么办**

- 没收到消息：Edge Functions → `notify-new-order` → **Logs** 看报错，发我。
- 免费额度：Server酱每天数条；单量大就换 PushPlus（密钥名改 `PUSHPLUS_TOKEN`，重新 Deploy 即可）。

✅ 微信收到测试订单提醒

---

## 第 8 步：手机 + 电脑随时登录（2 分钟）

- **电脑**：`你的网址/admin` → 登录一次，之后保持登录。
- **手机**：同一网址登录一次 → 浏览器菜单 → **添加到主屏幕**（桌面出现"手作工坊"图标，点开像 App）。
- 两边看到的订单、商品、评价**完全同步**（因为都在云端数据库里）。

✅ 手机电脑都能登录查看

---

## 第 9 步：全流程验收

- [ ] 手机浏览商品 → 加入购物车 → 填信息 → 扫你自己上传的收款码 → 勾"我已付款" → 提交成功
- [ ] 店主用**邀请码注册**并登录成功（方式 B 则是用你给的账号登录成功）
- [ ] **微信 5 秒内收到新订单提醒**
- [ ] 后台「订单管理」看到新订单（若页面开着还有提示音+红横幅）
- [ ] 去微信账单核对款项 → 点「**已核对收款**」
- [ ] 客户在首页「订单查询」输入订单号+手机号能查到状态变化
- [ ] 商品管理里改个价格/库存，手机刷新立即生效

🎉 全部通过，正式开始接单！

---

## 第 10 步：开启物流功能 ✅ 已完成（1 分钟，跑一次即可）

新版支持「发货时填快递单号 → 客户查单页能看到并一键查件」，需要给订单表加两个字段：

1. 用记事本打开 `supabase/upgrade-8.sql`，**全选复制**
2. 打开 <https://supabase.com/dashboard/project/kpnsdzqvmrnfvunlgxne> → 左侧 **SQL Editor** → **New query** → 粘贴 → **Run**
3. 看到绿色的 `OK：物流字段已添加（tracking_co / tracking_no）` 即成功 ✅

之后的用法：

- 后台 → 订单管理 → 展开某笔订单 → 填「快递公司 + 快递单号」→ **保存物流** → 点「📦 标记发货」
- 客户在「订单查询」页就能看到快递信息，还能**一键复制单号 / 跳转查快递**

> 不跑这个脚本也不影响下单和查单，只是后台保存物流时会报错。

---

## 第 13 步：删订单回补库存 ✅ 已完成

删除订单会自动把库存加回去；验收期间少掉的 2 件（耳环 30 / 围巾 10）已补回。

---

## 第 14 步：把新订单提醒换成店主的微信 ⏳ 最后做（店主只需 2 分钟）

**什么时候做**：网站全部验收完、正式交付之后再做。做完之前**你的微信继续收提醒，一切照常**，店主全程不用操作。

**为什么不能现在做**：Server酱的规则是「谁扫码登录，SendKey 就只推给谁的微信」。要让消息进店主微信，必须由店主人扫码——这一步绕不开，但只需一次。

### 届时照做（共 3 小步）

**① 店主扫码拿密钥**（把下面这段直接发给店主）

> 用你的手机微信扫这个网址显示的二维码登录：<https://sct.ftqq.com>
> 登录后页面上复制 `SCT` 开头的一长串 **SendKey**，发给我。
> ⚠️ 必须用你本人的微信扫——扫谁的码，提醒就进谁的微信。

**② 换密钥**（你来操作，2 分钟）

1. 打开 <https://supabase.com/dashboard/project/kpnsdzqvmrnfvunlgxne> → 左侧 **Edge Functions** → **Manage secrets**
2. 找到 `SERVERCHAN_KEY` → 点编辑 → 把值替换成店主刚发的 SendKey → **Save**
3. 旧的 `SCT488693T...` 就此作废，你的微信不再收到新订单提醒（想改回来随时把旧 key 填回去即可）

**③ 测试**（1 分钟）

1. 店铺里随便下一笔测试单（比如团扇 ×1）
2. 问店主手机：几十秒内应收到「🔔 新订单」
3. 收到后到后台 **删掉测试单**（库存会自动回补）
4. 没收到：Edge Functions → `notify-new-order` → **Logs** 看报错，发我

> 店主要做的只有第 ① 步扫码复制，其余都是你操作。店主要是暂时不在身边，这步随时可以推迟，不影响营业。

---

## ⏭ 下一轮待办（下次打开软件时做，可多选）

| #   | 优化点            | 说明                                                                                         | 量级 |
| --- | ----------------- | -------------------------------------------------------------------------------------------- | ---- |
| 1   | 订单导出 CSV      | 后台一键导出全部订单（含物流单号），Excel 直接打开，用于对账/备份/打印                       | 小   |
| 2   | ✅ 销售数据看板   | 已完成：后台「数据看板」标签，近 7 日金额柱状图、热销 TOP5、平均客单价、完成率               | —    |
| 3   | ✅ 商家回复评价   | 已完成：后台「回复」→ 前台显示「店主回复」（`upgrade-9.sql` 已跑）                           | —    |
| 4   | ✅ FAQ 后台可编辑 | 已完成：后台「常见问题」标签，增删改 + 排序 + 恢复内置 8 条（`upgrade-9.sql` 已跑）          | —    |
| 5   | ✅ 商品多规格     | 已完成：商品页选规格、按规格分行下单、订单记录规格名（`upgrade-9.sql` 已跑）                 | —    |
| 6   | ✅ 无障碍 + SEO   | 已完成：色板达 4.5:1、`robots.txt`/`sitemap.xml`/`og:image`，Lighthouse 无障碍 100 / SEO 100 | —    |

> ✅ `upgrade-10.sql` 已跑完。剩下的收尾只有一件：**第 14 步把微信提醒换成店主的**（等全部验收完再做）。

---

## 日常要记住的 3 个网址

| 网址                                          | 用途                       |
| --------------------------------------------- | -------------------------- |
| `https://你的用户名.github.io/handmade-shop/` | 店铺（发给客户）           |
| `...同上.../admin`                            | 你的管理后台               |
| <https://supabase.com>                        | 数据库控制台（一般不用动） |

## 出问题了先做两件事

1. 把**报错截图或红字**发给我。
2. 演示数据想清干净：浏览器控制台执行 `localStorage.clear()` 后刷新。
