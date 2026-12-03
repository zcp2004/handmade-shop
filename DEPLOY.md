# 部署指南 · 15 分钟把商店发布给客户

全程免费，无需信用卡。共三步：**① 建数据库 → ② 连接数据库 → ③ 发布网站**。

---

## 第一步：创建 Supabase 免费数据库（约 5 分钟）

1. 打开 <https://supabase.com>，点 **Start your project**，用 GitHub 账号授权登录（无需额外注册）。
2. 点 **New project**，填写：
   - **Name**：`handmade-shop`（随便起）
   - **Database Password**：点 _Generate a password_ 生成并**保存到记事本**（以后一般用不到，但别丢）
   - **Region**：选 `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)`（国内访问较快）
   - 免费套餐（Free）即可，点 **Create new project**，等待约 2 分钟。
3. 左侧菜单 **SQL Editor** → **New query** → 把本仓库 `supabase/schema.sql` 的全部内容粘贴进去 → 点 **Run**。
   - 看到 `Success. No rows returned` 即成功（已建表、开权限、并插入示例商品与评价）。
   - **之前已经建过库的老项目**：在 SQL Editor 里依次执行 `supabase/upgrade-reviews.sql`、`supabase/upgrade-2.sql`、`supabase/upgrade-3.sql` 和 `supabase/upgrade-4.sql`（加相册、评价表、收款码设置、评价晒图、**商品上下架开关**、**超时订单自动取消**），不用重跑 schema.sql。
   - **按报错提示执行**：报 `permission denied for table ...` → 跑 `upgrade-5.sql`；报 `row-level security policy` → 跑 `upgrade-6.sql`；想让**下单自动扣减库存** → 跑 `upgrade-7.sql`；**后台保存快递单号报 column does not exist** → 跑 `upgrade-8.sql`。
4. **店主登录账号（二选一）**：
   - **方式 A · 店主自己注册（推荐）**：先跳到下面「第五步：店主自助注册」配好，之后店主打开 `/admin` 用邀请码自行注册，你什么都不用做。
   - **方式 B · 你替他建号**：左侧 **Authentication** → **Users** → **Add user** → **Create user** → 填店主邮箱 + 强密码（12 位以上）→ 保持 _Auto Confirm User_ 勾选 → 把邮箱密码告诉店主。
5. 拿到数据库地址和密钥：**Project Settings** → **API**（或 Overview 右侧的连接信息）：
   - **Project URL**（形如 `https://xxxx.supabase.co`）
   - **anon public** key（一长串字符）
   - 记下这两个值。

---

## 第二步：连接数据库（2 分钟）

在项目目录里复制配置模板并填写：

```bat
copy .env.example .env
```

用记事本打开 `.env`：

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=你的anon_public_key
```

> `anon` 密钥本来就是公开给前端用的，配合数据库权限策略是安全的，**不要**把 `service_role` 密钥写进这里。

验证：

```bash
npm run dev
```

打开 <http://localhost:5173>，首页不再显示"本地演示模式"提示条，商品来自云端；<http://localhost:5173/admin> 用第四步创建的邮箱密码登录，能看到订单与商品管理。

### 上传你的收款码（必做，否则客户无法下单）

后台 → **收款设置**：

1. 上传**微信收款码**（微信 → 我 → 服务 → 收付款 → 保存收款码）
2. 上传**支付宝收款码**（支付宝 → 收付款 → 我的收款码 → 保存图片）
3. 填写收款码说明（例如"扫码后请输入订单金额，付款留言写订单号"）→ **保存设置**

客户下单时会显示这两个收款码，扫码付款、勾选"我已付款"后订单才提交成功；你在**订单管理**里看到订单后，去微信/支付宝账单核对款项，再把订单标为「已核对收款」。

---

## 第三步：发布网站（约 5 分钟，二选一）

### 方案 A：GitHub Pages（推荐，和代码仓库一体）

1. 把本目录推到你的 GitHub 仓库（若还不熟悉 git，可在 GitHub 网页新建仓库后，用 GitHub Desktop 上传）。
2. 仓库页面 → **Settings** → **Pages** → **Source** 选 `GitHub Actions`。
3. 仓库 → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **New repository variable**，添加两个变量：
   - `VITE_SUPABASE_URL` = 你的 Project URL
   - `VITE_SUPABASE_ANON_KEY` = 你的 anon key
4. 推送代码后，仓库 **Actions** 标签里会自动构建部署（约 1-2 分钟）。
5. 完成后访问：`https://<你的用户名>.github.io/<仓库名>/`

> 这里的构建配置已写在 `.github/workflows/deploy.yml`，无需改动。

### 方案 B：Vercel（可绑自己的域名，国内访问通常更稳）

1. 打开 <https://vercel.com>，用 GitHub 登录。
2. **Add New → Project** → 选择你的仓库 → Framework 选 **Vite** →
   在 **Environment Variables** 添加 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY` → **Deploy**。
3. 一分钟后得到 `https://你的项目.vercel.app` 地址；可在 Settings → Domains 绑定自己的域名（域名需另购，约 60 元/年）。

---

## 第四步（可选）：新订单提醒

### A. 站内提醒（已内置，开箱即用，无需任何配置）

打开 `/admin` 后台会**每 20 秒自动检查一次**新订单，发现新订单时：

- 顶部出现红色横幅 **🔔 有 N 笔新订单**，「订单管理」按钮上带红色数字徽标
- 播放"叮"提示音，并弹出 toast
- 点横幅上的 **开启桌面通知** 后，即使切到别的窗口也会弹系统通知（浏览器需允许通知）
- 订单列表会自动刷新，不用手动刷新页面

> 历史订单不会重复提醒（只在你打开后台期间新增的才算）。演示模式同样有效，可在两个浏览器窗口间测试。

### B. 微信推送（推荐，新订单直接进你微信，约 2 分钟）

不打开网页、不开电脑，手机微信也能收到"🔔 新订单"。用 [Supabase Edge Functions](https://supabase.com/docs/guides/functions)（免费额度每月 50 万次调用）+ 下面二选一的免费推送服务：

| 服务商       | 免费额度（以官网为准） | 怎么拿密钥                                                               |
| ------------ | ---------------------- | ------------------------------------------------------------------------ |
| **Server酱** | 每天数条               | <https://sct.ftqq.com> 微信扫码登录 → 首页复制 **SendKey**（`SCT` 开头） |
| **PushPlus** | 每天上百条             | <https://www.pushplus.plus> 微信扫码登录 → 「一对一」→ 复制 **token**    |

1. **配置密钥**：Supabase 控制台 → **Edge Functions** → **Manage secrets** → **Add new secret**，添加一条：
   - `SERVERCHAN_KEY` = Server酱的 SendKey，**或**
   - `PUSHPLUS_TOKEN` = PushPlus 的 token
2. **创建函数**：**Edge Functions** → **Create a new function** → 名称填 `notify-new-order` → 把仓库里 `supabase/functions/notify-new-order/index.ts` 的**全部内容**粘贴进编辑器 → **Deploy**。
3. **接上触发器**：左侧 **Database Webhooks** → **Create a new webhook**：
   - **Name**：`new-order`
   - **Table**：`orders`，**Event type**：`INSERT`
   - **Type**：选 **Supabase Function** → 选 `notify-new-order`
   - 点 **Create webhook**
4. **测试**：在店铺里随便下一笔单，几十秒内微信应收到「🔔 新订单」，内容含订单号、收货人、地址、商品明细与合计。

> 微信和邮件**可以同时配**，函数会分别尝试两个渠道，一个失败不影响另一个；消息内容一致。
> 免费额度有上限（Server酱每天几条），日常小店里基本够用；也可以随时换另一家，只改密钥即可。

### C. 邮件提醒（可选，免费，约 5 分钟）

使用 [Resend](https://resend.com)（免费额度每月 3000 封）。

1. **注册 Resend**：<https://resend.com> 用 GitHub 或邮箱登录 → 左侧 **API Keys** → **Create API Key** → 复制生成的密钥（`re_` 开头，**只显示一次**）。
2. **配置密钥**：Supabase 控制台 → 左侧 **Edge Functions** → **Manage secrets** → **Add new secret**，添加两条：
   - `RESEND_API_KEY` = 刚才复制的密钥
   - `NOTIFY_EMAIL` = 你想收提醒的邮箱
   - （可选）`SITE_URL` = 你的店铺网址，邮件里"去后台核对收款"会跳这里
3. **创建函数与触发器**（按上一节第 2、3 步操作过就跳过，只需把最新代码重新 **Deploy** 一次）：
4. **测试**：在店铺里随便下一笔单（或在 Table Editor 里往 `orders` 插一行），几十秒内邮箱应收到「🔔 有新订单」邮件。

> **说明**：Resend 未验证自己的域名前，发件人只能用 `onboarding@resend.dev`，且**只能发到你 Resend 账号绑定的那个邮箱**——把 `NOTIFY_EMAIL` 设成同一个邮箱即可。等有了自己的域名再在 Resend 里验证，就能发到任意邮箱。
> 不想配邮件也没关系，**站内提醒已经够用**；两套可以同时开。

---

## 第五步（可选但推荐）：店主自助注册

配好之后，**店主打开 `/admin` → 点「还没有账号？用邀请码注册」→ 填邮箱 + 密码 + 邀请码 → 直接进后台**。建设期的活全是你做，店主只剩"注册登录"这一件事。

1. **生成邀请码**：自己编一串（例如 `shouzuo-2026`），存进记事本——**这就是店主进后台的唯一钥匙，别公开发布**。
2. **配置密钥**：Supabase 控制台 → **Edge Functions** → **Manage secrets** → **Add new secret**，添加两条：
   - `REGISTER_INVITE_CODE` = 刚才编的邀请码
   - `SERVICE_ROLE_KEY` = **Project Settings** → **API** → `service_role` key（`sb_secret_` 开头；只存服务端，不下发浏览器）
3. **创建函数**：**Edge Functions** → **Create a new function** → 名称填 `admin-register` → 把仓库里 `supabase/functions/admin-register/index.ts` 的**全部内容**粘贴进去 → **Deploy**。
4. **交给店主**：把网址 `你的店铺/admin` 和邀请码发给店主 → 店主自己注册并登录。
5. **想收回权限**：换一个 `REGISTER_INVITE_CODE` 重新 Save 即可（已注册的账号不受影响，可在 Authentication → Users 里删除）。

> **不想要注册功能也行**：按第一步方式 B 在后台直接建号，把邮箱密码给店主即可。

---

## 日常使用

| 想做什么                     | 怎么操作                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 客户下单                     | 客户填收货信息 → 扫你的收款码付款 → 勾选已付款 → 订单提交                                                                     |
| **有新订单怎么第一时间知道** | 打开后台即自动提醒（提示音 + 红色徽标 + 桌面通知）；再按「第四步」配一次，还能**发到你手机微信**或邮箱                        |
| 看订单 / 核对款项            | 打开 `你的网址/admin` 登录 → 订单管理 → 展开订单，看付款方式与留言，去微信/支付宝账单核对后点「已核对收款」                   |
| 客户查订单                   | 首页"订单查询"，输入订单号 + 下单手机号                                                                                       |
| 改商品 / 改价格 / 改库存     | `/admin` → 商品管理 → 编辑，保存即生效                                                                                        |
| 上新商品                     | `/admin` → 商品管理 → 添加商品 → 上传封面 → 保存                                                                              |
| **加多张图 / 视频**          | `/admin` → 商品管理 → 编辑 → 「相册」→ 上传图片/视频（可多选），或粘贴网址 → 保存。视频支持 mp4/webm，建议 ≤ 20MB、竖屏或方形 |
| **管理用户评价**             | `/admin` → 评价管理 → 按商品筛选、查看客户晒的图/视频、删除不良评价                                                           |
| **更换收款码**               | `/admin` → 收款设置 → 重新上传微信/支付宝收款码 → 保存                                                                        |
| **改网址标题 / 小图标**      | `/admin` → 收款设置 → 「店铺外观」：改标题文字、上传标签页小图标 → 保存设置（浏览器标签页、导航栏、页脚立即生效）             |
| **改商品分类**               | `/admin` → 商品管理 → 编辑 → 「分类」下拉选择（预设常见分类，也可选「自定义」自己输入）→ 保存                                 |
| **防恶意占库存 / 库存预警**  | `/admin` → 收款设置 → 「订单与库存规则」：超时未付款自动取消（小时，0=关）、低库存红标阈值                                    |
| **手机上像 App 一样打开**    | 手机浏览器打开店铺 → 菜单 → **添加到主屏幕**（iPhone 选「添加到主屏幕」），桌面上就有你的店                                   |
| 换成实拍图                   | 编辑商品时点"上传图片"，或把图片放到 `public/products/` 并在商品里填 `products/文件名.jpg`                                    |

## 常见问题

- **客户提交订单后我怎么第一时间知道？** 四重提醒：**打开后台就自动响**（提示音 + 红色徽标 + 桌面通知，每 20 秒检测一次）；按 [DEPLOY.md](./DEPLOY.md) 「第四步」配一次，还能**发到你手机微信**（Server酱/PushPlus，免费）或**发邮件到你邮箱**（Resend 每月 3000 封额度）。都不配也没关系，每天固定时间打开 `/admin` 也能看到。
- **订单客户没付款会不会占库存？** 下单会扣库存；可在 `/admin` → 收款设置 → 「订单与库存规则」里设置**超时自动取消**（如 24 小时后仍是"待核对付款"就自动取消并把库存加回去），也可以手动把恶意订单标为"已取消"。
- **库存不够卖了会提醒我吗？** 会。同一处设置「低库存预警」件数（默认 3），库存 ≤ 阈值时后台顶部出现橙色横幅，商品卡上也会标红「⚠️ 库存紧张 / 已售罄」。
- **手机上能像 App 一样打开吗？** 能。手机浏览器打开店铺 → 浏览器菜单 → **添加到主屏幕**，桌面出现"手作工坊"图标，点开是全屏无地址栏的界面。
- **想换店名、文案？** 店名（网址标题）在 `/admin` → 收款设置 → 「店铺外观」里改，保存后浏览器标签页、导航栏、页脚立即生效；微信/QQ 分享卡片上的标题在 `index.html` 的 `<title>`（要改的话说一声）。首页文案在 `src/pages/HomePage.tsx`。
- **演示模式的数据要清掉？** 浏览器控制台执行 `localStorage.clear()` 后刷新即可。
- **钱是怎么收的？能自动到账吗？** 用的是你自己的微信/支付宝**收款码**，钱直接进你的账户，平台不经手、无手续费，也无需营业执照。订单里的"付款"只是客户承诺，你需要在微信/支付宝账单里核对款项后再标「已核对收款」（后台订单展开就能看到付款方式和客户留言，方便对账）。
- **客户不付款就下单怎么办？** 付款页面必须勾选"我已扫码付款"才能提交，且订单状态为「待核对付款」；发现未付款订单可直接标「已取消」。
- **能接入微信支付自动到账吗？** 可以，但需要营业执照+商户号，且有手续费。目前的收款码方案是零成本的折中，之后想升级告诉我。
- **商品页那个示例视频（花朵）是哪来的？** 是演示用的公开示例链接，在后台把它从草编包相册里删掉、换成你自己的实拍视频即可。
- **评价可以匿名刷吗？** 评价开放给所有访客（昵称不需注册）。数据库已限制昵称 ≤20 字、评分 1-5 星、内容 1-1000 字，后台可随时删除；若日后出现垃圾评价，可加图形验证码或"仅下单用户可评"，告诉我即可升级。
- **图片/视频存哪里？** 云端模式存 Supabase Storage（免费 1GB）；演示模式图片存在本机浏览器，视频建议直接粘贴网址。
