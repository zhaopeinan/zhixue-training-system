<p align="center">
  <img src="docs/assets/banner-branded.png" alt="知学 ZhiXue — 把每一次培训，变成清晰的学习路径" width="100%" />
</p>

<h1 align="center">知学 · ZhiXue</h1>

<p align="center">
  <strong>把每一次培训，变成清晰的学习路径。</strong><br />
  面向企业、高校与机构内部培训的全栈学习与实训平台。
</p>

<p align="center">
  <a href="https://github.com/zhaopeinan/zhixue-training-system/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/zhaopeinan/zhixue-training-system/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" />
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" />
  <img alt="Hono 4" src="https://img.shields.io/badge/Hono-4-E36002" />
  <img alt="tRPC 11" src="https://img.shields.io/badge/tRPC-11-2596BE" />
  <img alt="Drizzle ORM" src="https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black" />
  <img alt="MySQL 8" src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-ready-5A0FC8" />
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-22C55E" /></a>
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen" />
</p>

<p align="center">
  <a href="#界面预览">界面预览</a> ·
  <a href="#为什么是知学">为什么是知学</a> ·
  <a href="#核心能力">核心能力</a> ·
  <a href="#架构">架构</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#部署">部署</a> ·
  <a href="#项目结构">项目结构</a> ·
  <a href="#安全设计">安全设计</a> ·
  <a href="#路线图">路线图</a>
</p>

---

**知学**把「培训班、PDF 课件、班级网盘、案例实训、成果提交、运营监控」放进一个系统里。
它不是又一个课程播放器，而是一套能承载真实培训运营的工作台：管理员按班次组织内容，学员凭班级密码进入学习，案例任务从阅读、实作、回传到正式提交形成闭环。

系统默认提供 12 种案例类型，内置「职称评聘」结构化长表单，并与 WorkBuddy 的深度调研、PPT 制作、讲解视频、会议纪要和 7 类成果任务衔接。所有案例数据、提交记录和文件都保存在自己的数据库与存储中，可完全自托管。

<details>
<summary><strong>English overview</strong></summary>

<br />

**ZhiXue** is a self-hosted training and practice platform for organizations that run real internal training programs. It combines class management, password-protected PDF courseware, a per-class drive, and 12 case-based practice workflows in one deployable Node.js application.

Students unlock a class, read courseware online (with resume support), complete structured or WorkBuddy-based assignments, upload deliverables, and submit them for review. Administrators get class/case management, submission visibility, user administration, and live health monitoring.

Built with React 19, TypeScript, Vite, Hono, tRPC, Drizzle ORM, MySQL, shadcn/ui, and PDF.js. MIT licensed.

</details>

## 界面预览

<p align="center">
  <a href="docs/screenshots/03-student-classes.png"><img src="docs/screenshots/03-student-classes.png" width="49%" alt="学员端：班级进度与继续学习" /></a>
  <a href="docs/screenshots/09-admin-overview.png"><img src="docs/screenshots/09-admin-overview.png" width="49%" alt="管理端：数据概览" /></a>
</p>
<p align="center"><sub>学员端 · 班级进度与继续学习</sub> &nbsp;&nbsp;&nbsp;&nbsp; <sub>管理端 · 班次、案例、用户与提交概览</sub></p>

<p align="center">
  <a href="docs/screenshots/05-pdf-reader.png"><img src="docs/screenshots/05-pdf-reader.png" width="49%" alt="PDF 课件阅读器：页码跳转、缩放与续读" /></a>
  <a href="docs/screenshots/08-workbuddy-guide.png"><img src="docs/screenshots/08-workbuddy-guide.png" width="49%" alt="WorkBuddy 深度调研图文指导" /></a>
</p>
<p align="center"><sub>PDF 课件 · 页码跳转、缩放与续读</sub> &nbsp;&nbsp;&nbsp;&nbsp; <sub>案例实训 · WorkBuddy 图文指导</sub></p>

<p align="center">
  <a href="docs/screenshots/07-title-evaluation-form.png"><img src="docs/screenshots/07-title-evaluation-form.png" width="49%" alt="职称评聘结构化表单" /></a>
  <a href="docs/screenshots/02-class-cases-admin.png"><img src="docs/screenshots/02-class-cases-admin.png" width="49%" alt="班级案例管理" /></a>
</p>
<p align="center"><sub>内置实训 · 9 部分结构化表单与自动保存</sub> &nbsp;&nbsp;&nbsp;&nbsp; <sub>管理员 · 班级案例与提交管理</sub></p>

<p align="center">
  <a href="docs/screenshots/17-review-dialog.png"><img src="docs/screenshots/17-review-dialog.png" width="49%" alt="管理员复核通过与退回弹窗" /></a>
  <a href="docs/screenshots/18-review-feedback.png"><img src="docs/screenshots/18-review-feedback.png" width="49%" alt="学员端退回意见与重新提交" /></a>
</p>
<p align="center"><sub>管理员 · 复核通过/退回与意见</sub> &nbsp;&nbsp;&nbsp;&nbsp; <sub>学员 · 退回意见与重新提交</sub></p>

<details>
<summary>更多界面截图</summary>

<br />

<p align="center">
  <a href="docs/screenshots/01-login.png"><img src="docs/screenshots/01-login.png" width="49%" alt="登录页" /></a>
  <a href="docs/screenshots/04-student-class-materials.png"><img src="docs/screenshots/04-student-class-materials.png" width="49%" alt="学员端课件列表与续读入口" /></a>
</p>
<p align="center">
  <a href="docs/screenshots/06-student-cases.png"><img src="docs/screenshots/06-student-cases.png" width="49%" alt="学员端案例列表" /></a>
  <a href="docs/screenshots/10-admin-monitoring.png"><img src="docs/screenshots/10-admin-monitoring.png" width="49%" alt="系统监控" /></a>
</p>
<p align="center">
  <a href="docs/screenshots/11-admin-submissions.png"><img src="docs/screenshots/11-admin-submissions.png" width="100%" alt="管理员学员提交筛选、搜索与 CSV 导出" /></a>
</p>
<p align="center"><sub>管理员 · 学员提交状态筛选、姓名/账号/手机号搜索与 CSV 导出</sub></p>
<p align="center">
  <a href="docs/screenshots/12-submit-confirm.png"><img src="docs/screenshots/12-submit-confirm.png" width="70%" alt="正式提交确认弹窗" /></a>
</p>
<p align="center"><sub>正式提交 · 文件摘要、锁定提示与二次确认</sub></p>
<p align="center">
  <a href="docs/screenshots/13-class-members.png"><img src="docs/screenshots/13-class-members.png" width="100%" alt="班级成员与访问管理" /></a>
</p>
<p align="center"><sub>管理员 · 班级成员、最后进入时间、案例记录与单独撤销访问</sub></p>
<p align="center">
  <a href="docs/screenshots/14-material-order.png"><img src="docs/screenshots/14-material-order.png" width="100%" alt="课件搜索与排序" /></a>
</p>
<p align="center"><sub>管理员 · 课件搜索、上移/下移排序与增删改</sub></p>
<p align="center">
  <a href="docs/screenshots/15-new-content.png"><img src="docs/screenshots/15-new-content.png" width="100%" alt="学员端新内容角标" /></a>
</p>
<p align="center"><sub>学员端 · 管理员新增课件后的“新”角标</sub></p>

<p align="center">
  <a href="docs/screenshots/20-cross-device-progress.png"><img src="docs/screenshots/20-cross-device-progress.png" width="49%" alt="跨设备续读" /></a>
  <a href="docs/screenshots/21-material-completed.png"><img src="docs/screenshots/21-material-completed.png" width="49%" alt="课件已读完状态" /></a>
</p>
<p align="center"><sub>学员端 · 跨设备续读与已读完状态</sub></p>

<p align="center">
  <a href="docs/screenshots/22-upload-progress.png"><img src="docs/screenshots/22-upload-progress.png" width="70%" alt="大文件上传进度与取消" /></a>
</p>
<p align="center"><sub>班级网盘 · 大文件上传进度、取消与失败重试</sub></p>

<p align="center">
  <a href="docs/screenshots/23-offline.png"><img src="docs/screenshots/23-offline.png" width="70%" alt="PWA 离线兜底页" /></a>
</p>
<p align="center"><sub>PWA · 断网时的品牌化离线兜底页</sub></p>

<p align="center">
  <a href="docs/screenshots/24-case-deadline.png"><img src="docs/screenshots/24-case-deadline.png" width="49%" alt="案例临期提示" /></a>
  <a href="docs/screenshots/25-deadline-banner.png"><img src="docs/screenshots/25-deadline-banner.png" width="49%" alt="案例详情截止时间提示" /></a>
</p>
<p align="center"><sub>案例截止日期 · 临期角标与详情页提醒</sub></p>

<p align="center">
  <a href="docs/screenshots/26-class-announcement.png"><img src="docs/screenshots/26-class-announcement.png" width="70%" alt="班级公告" /></a>
</p>
<p align="center"><sub>班级公告 · 学员进入班级即可看到管理员通知</sub></p>

<p align="center">
  <a href="docs/screenshots/27-audit-log.png"><img src="docs/screenshots/27-audit-log.png" width="70%" alt="管理端审计日志" /></a>
</p>
<p align="center"><sub>管理端 · 复核、账号安全、访问撤销与公告操作审计</sub></p>

<p align="center">
  <a href="docs/screenshots/30-admin-class-list.png"><img src="docs/screenshots/30-admin-class-list.png" width="70%" alt="班次管理看板" /></a>
</p>
<p align="center"><sub>班次管理 · 每班提交率、复核状态、资源与排序</sub></p>

<p align="center">
  <a href="docs/screenshots/28-class-stats.png"><img src="docs/screenshots/28-class-stats.png" width="85%" alt="班级统计" /></a>
</p>
<p align="center"><sub>管理端 · 单个班级的成员、案例提交率与复核状态</sub></p>

<p align="center">
  <a href="docs/screenshots/31-class-stats-csv.png"><img src="docs/screenshots/31-class-stats-csv.png" width="85%" alt="班级统计 CSV 导出" /></a>
</p>
<p align="center"><sub>管理端 · 班级统计的案例与学员 CSV 导出</sub></p>
<p align="center">
  <a href="docs/screenshots/19-review-approved.png"><img src="docs/screenshots/19-review-approved.png" width="70%" alt="学员端复核通过并锁定" /></a>
</p>
<p align="center"><sub>学员端 · 复核通过后锁定</sub></p>

</details>

## 为什么是知学

多数培训系统只解决「把课件发下去」。知学关注的是培训真正发生的部分：

- **内容有归属**：课件、网盘文件、案例都绑定培训班，不存在散落在聊天群里的资料。
- **学习有路径**：学员从班级密码进入，先读课件，再完成案例，最后正式提交；阅读位置保存在账号中，换设备可续读，读完自动标记。
- **新内容有提示**：管理员新增课件或案例后，学员下次进入班级会看到“新”角标，不用重新翻找。
- **实作有交付**：案例不是勾选完成，而是结构化表单或真实文件成果；提交后锁定，管理员可复核。
- **提交有反馈**：管理员可通过或退回并填写意见，学员看到意见后继续修改，直到通过。
- **上传有反馈**：大文件上传显示百分比并可取消，失败后保留文件可直接重试。
- **截止有提醒**：管理员可为案例设置截止日期，学员会看到临期或已截止提示；过期后仍可补交。
- **公告有入口**：管理员可直接在班级页发布公告，学员进入班级即可在顶部看到最新通知。
- **操作可追溯**：复核、重置密码、停用账号、撤销访问和公告操作写入审计日志，管理员可随时回看。
- **班级有数据**：管理端「班次进度」与「班级对比」展示每个班级的成员、提交率、待复核/已通过/已退回；进入班级可继续看案例与学员明细。
- **离线有兜底**：断网时显示品牌化离线页，网络恢复后重新连接；新版本就绪时可一键刷新。
- **运营有抓手**：管理员能看到班次进度、案例提交率、最近提交和系统健康状态。
- **部署有边界**：单进程即可运行，数据库、存储、账号都在自己的控制范围内。

## 核心能力

| 模块 | 学员 | 管理员 |
| --- | --- | --- |
| 培训班 | 浏览可加入班次，输入班级密码解锁 | 新建/编辑/快速归档/恢复班次；分享班级链接、生成新访问密码并撤销旧访问 |
| 班级公告 | 在班级页顶部查看管理员通知 | 发布、删除班级公告 |
| 班级成员 | — | 查看解锁学员、最后进入时间、案例记录，撤销单个学员访问 |
| PDF 课件 | 在线阅读、搜索、缩放、页码跳转、跨设备续读/已读、下载 | 上传、重命名、删除、排序 |
| 班级网盘 | 按文件夹权限查看、上传、下载、删除自己的文件 | 创建文件夹、配置开放范围、管理全部文件 |
| 案例实训 | 12 种案例类型，结构化表单或成果文件提交，查看截止日期与复核结果 | 创建/排序/归档案例，设置截止日期，复核通过/退回并填写意见 |
| 数据概览 | 查看自己的案例进度与提交状态 | 查看班次/案例/用户/提交率、班次进度与最近提交 |
| 班级统计 | — | 按班级查看成员、案例提交率、待复核/已通过/已退回与学员完成情况，支持搜索、筛选、需要关注名单、逐学员明细、14 天提交/复核趋势、打印报告和案例/学员 CSV 导出 |
| 系统监控 | — | 应用、数据库、存储、内存、磁盘健康检查 |
| 审计日志 | — | 查看最近 100 条关键管理员操作与操作人 |
| 账号安全 | 手机号注册/登录、图形验证码、修改密码 | 用户搜索、停用/启用、重置密码 |

### 12 种案例类型

| 案例类型 | 学员完成方式 | 交付物 |
| --- | --- | --- |
| 职称评聘 | 系统内 9 部分结构化表单，自动保存、完整度与分节校验 | 表单数据 |
| 深度调研 | 在 WorkBuddy 完成调研 | `.docx` |
| PPT 制作 | 在 WorkBuddy 制作整套演示文稿 | `.pptx` |
| 讲解动画视频 | 在 WorkBuddy 使用 video-shotcraft 生成 | `.mp4` |
| 会议纪要 | 先转写录音，再整理结构化纪要 | `.docx` |
| 正式公文 | 在 WorkBuddy 起草正式公文 | `.docx` |
| 入职培训计划 | 制定新员工培训方案 | `.zip` |
| 招聘海报 | 设计招聘宣传海报 | `.zip` |
| 简历初筛 | 完成简历筛选与评估 | `.zip` |
| 作品集网站 | 搭建个人作品集网站 | `.zip` |
| 信息图 | 制作信息图/视觉解释 | `.png` / `.jpg` / `.zip` |
| Skill 综合项目 | 完成自定义 Skill 综合项目 | `.zip` |

> 深度调研、PPT、视频、会议纪要和 7 类 WorkBuddy 成果任务采用统一的「图文步骤 → 提示词复制 → 上传成果 → 下载复核 → 正式提交」流程。系统只保存学员回传的最终文件，不代替学员生成内容。

## 架构

```mermaid
flowchart TB
  subgraph Client["浏览器 · React 19 SPA / PWA"]
    UI["React Router · shadcn/ui"]
    Query["TanStack Query · tRPC Client"]
    Reader["PDF.js 阅读器"]
  end

  subgraph Server["Node.js · Hono"]
    API["tRPC Router"]
    Auth["Session · Captcha · Rate Limit"]
    Cases["Case Engine · 12 Types"]
    Files["Material & Drive Service"]
    Admin["Admin · Health"]
  end

  DB[("MySQL 8 · Drizzle ORM")]
  Storage[("本地磁盘 / AgentGW OSS")]

  Client -->|"tRPC over HTTP"| Server
  Server --> DB
  Files --> Storage
  Storage -->|"签名下载 URL"| Client
```

### 设计取舍

- **共享契约**：`contracts/` 下的 zod schema 同时约束前端表单、后端入参与数据库 JSON 字段，避免前后端字段漂移。
- **单一可部署单元**：生产环境由 Hono 同时提供 API 与 `dist/public` 静态资源，不需要单独的静态站点或反向代理配置。
- **存储可替换**：`STORAGE_DRIVER=local` 使用本地磁盘；未设置时走 AgentGW OSS。下载通过短时效签名 URL，不暴露永久对象地址。
- **案例引擎**：12 种案例共享案例/提交/权限骨架，差异集中在 `contracts/` 的数据结构和对应表单组件，新增案例类型不需要改数据库表。
- **PWA 有边界**：应用外壳与离线兜底页可缓存；导航采用 NetworkFirst，只缓存页面 HTML，PDF 与授权数据仍走网络，新版本就绪时提示刷新，避免把受权限保护的课件缓存到公共 Service Worker 中。

## 快速开始

### 环境要求

- Node.js 20+（推荐 22 LTS）
- MySQL 8.0+
- 可选：Docker / Docker Compose

### 本地启动

```bash
# 1. 克隆
git clone https://github.com/zhaopeinan/zhixue-training-system.git
cd zhixue-training-system

# 2. 安装依赖
npm ci

# 3. 创建数据库
mysql -u root -p -e "CREATE DATABASE zhixue CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env，至少设置 APP_SECRET、DATABASE_URL、INITIAL_ADMIN_PASSWORD
```

生成一个强随机 `APP_SECRET`：

```bash
openssl rand -hex 32
```

```bash
# 5. 执行迁移并写入默认通用案例
npm run db:migrate
npm run db:seed

# 6. 启动开发服务器
npm run dev
```

打开 <http://localhost:3000>。

首次访问时系统会使用 `INITIAL_ADMIN_PASSWORD` 创建管理员账号 `admin`。登录后可以：

1. 注册一个学员账号；
2. 新建培训班并设置班级访问密码；
3. 上传 PDF 课件、创建班级网盘文件夹；
4. 从通用案例库添加案例并调整顺序；
5. 用学员账号验证班级密码，开始学习与提交。

### 环境变量

| 变量 | 必需 | 说明 |
| --- | --- | --- |
| `APP_ID` | 是 | 站点标识，用于平台侧请求归因；自托管可填 `zhixue-local` |
| `APP_SECRET` | 是 | 会话与本地存储签名密钥，请使用强随机值 |
| `DATABASE_URL` | 是 | MySQL 连接串，例如 `mysql://user:pass@127.0.0.1:3306/zhixue` |
| `INITIAL_ADMIN_PASSWORD` | 强烈建议（生产必需） | 首次启动创建 `admin` 时使用的密码；生产环境必须设置，开发环境未设置时回退到 `123456` |
| `STORAGE_DRIVER` | 否 | 设为 `local` 使用本地磁盘 |
| `LOCAL_STORAGE_DIR` | 否 | 本地存储目录，默认 `./data/storage` |
| `PORT` | 否 | 服务端口，默认 `3000` |
| `KIMI_AGENTGW_API_KEY` | 否 | 使用 AgentGW OSS 时由平台注入 |
| `KIMI_AGENTGW_BASE_URL` | 否 | 使用 AgentGW OSS 时由平台注入 |
| `KIMI_STORAGE_RESOURCE_ID` | 否 | 使用 AgentGW OSS 时由平台注入 |

### 生产构建

```bash
npm run build
npm start
```

`npm start` 会以 `NODE_ENV=production` 启动 `dist/boot.js`，由同一个 Node 进程提供 API 与前端静态资源。建议在前面放置 HTTPS 反向代理，并持久化 `LOCAL_STORAGE_DIR` 与 MySQL 数据目录。

## 部署

### Docker Compose

仓库提供 `Dockerfile` 与 `docker-compose.yml`，一条命令拉起 MySQL、应用、数据库迁移与本地存储：

```bash
cp .env.docker.example .env.docker
# 编辑 .env.docker：设置 APP_SECRET、INITIAL_ADMIN_PASSWORD、数据库密码

docker compose --env-file .env.docker up --build
```

打开 <http://localhost:3000>。数据保存在 `mysql-data` 与 `storage-data` 两个 Docker volume 中。

### 生产检查清单

- [ ] `APP_SECRET` 使用独立强随机值，且不要提交到版本库
- [ ] `INITIAL_ADMIN_PASSWORD` 已设置为强密码；生产环境缺失时首次请求会拒绝初始化管理员
- [ ] MySQL 使用独立账号，限制远程访问，并配置定期备份
- [ ] 反向代理启用 HTTPS，限制请求体大小与上传类型
- [ ] `LOCAL_STORAGE_DIR` 位于持久化卷上，并纳入备份
- [ ] 定期检查 `/admin/monitoring` 的应用、数据库与存储状态

## 项目结构

```text
.
├── api/                    # Hono 入口、tRPC 路由、鉴权、存储与监控
│   ├── auth/               # session、验证码、密码、登录限流
│   ├── lib/                # 存储、日志、请求上下文、环境变量
│   ├── routes/             # PDF 内容流与本地存储内容流
│   └── caseRouter.ts       # 12 类案例的提交、上传、下载与复核
├── contracts/              # 前后端共享的 zod schema 与案例数据契约
├── db/                     # Drizzle schema、关系与迁移
├── src/                    # React 应用
│   ├── pages/              # 登录、班级、案例、PDF 阅读、管理端
│   ├── components/         # 案例表单、网盘、对话框与 shadcn/ui
│   ├── lib/                # 会话、格式化、PDF 进度、日志
│   └── providers/          # tRPC + React Query
├── public/                 # 图标、PDF.js cmaps、教程截图、练习素材
├── tools/title-case-data/  # 职称评聘演示案例的源数据
├── docs/assets/            # README 头图与社交预览图
├── docs/screenshots/       # 产品界面截图
├── 案例数据生成脚本.py      # 生成演示材料目录与下载 zip
├── Dockerfile
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## 安全设计

知学按「内部培训系统也会处理真实账号和学习成果」来设计安全边界：

- **密码**：scrypt 加盐哈希；注册、修改密码、管理员重置统一要求至少 8 位、含大小写字母、数字和特殊字符；
- **会话**：数据库持久化 session，支持 HttpOnly Cookie 与 Bearer token 双通道；过期会话会被机会式清理；
- **登录防护**：4 位图形验证码 + 账号/IP 双维度失败限流；
- **生产初始化**：首次生产请求必须提供 `INITIAL_ADMIN_PASSWORD`，不再回退到默认密码；
- **请求边界**：安全响应头、跨站 `Origin` / `Sec-Fetch-Site` 校验，以及对状态变更接口的按 IP 限流；
- **班级隔离**：班级访问密码独立于登录密码，重置班级密码会撤销该班全部访问授权；
- **文件访问**：课件与成果通过登录态、班级权限和短时效签名 URL 校验；
- **输入校验**：所有 tRPC 入参使用 zod 校验，文件上传检查扩展名、大小与 PDF/ZIP 魔数；
- **日志**：请求 ID 贯穿前后端，敏感字段与 URL token 在落盘前脱敏；管理员复核、账号安全与班级访问等关键操作写入审计日志；
- **前端**：不包含任何服务端密钥，存储密钥只存在于服务端环境变量。

如果发现安全问题，请阅读 [SECURITY.md](SECURITY.md)，通过 GitHub Security Advisory 私下报告，不要公开提交 issue。

## 质量与测试

```bash
npx tsc -b       # 全量 TypeScript 检查
npm run lint     # ESLint（React Hooks / 可访问性相关规则）
npm test         # Vitest：契约、会话回跳、PDF 续读等
npm run build    # 前端 + 服务端生产构建
npm run dev      # Vite + Hono 开发服务器
```

CI 在每次 push / pull request 时执行类型检查、Lint、测试与生产构建，并在真实 MySQL 服务上启动 Docker 镜像，验证迁移、默认案例 seed 和 HTTP 服务。单元测试不依赖 MySQL，可在干净环境中直接运行。

前端额外包含全局 Error Boundary、路由切换滚动复位与主内容聚焦、跳过导航链接，以及支持方向键 / Home / End 的 Tab 导航。数据库连接固定 UTC 会话，避免 MySQL 默认时间与 Node Date 出现时区偏移。

## 路线图

- [x] 培训班、PDF 课件与班级网盘
- [x] 12 类案例与 WorkBuddy 成果回传
- [x] 职称评聘结构化表单（自动保存/完整度/分节校验）
- [x] 登录态过期回跳与 PDF 课件续读
- [x] 管理端概览、监控与提交查看
- [x] 提交列表状态筛选、搜索与 CSV 导出
- [x] 班级成员列表、最后进入时间与单学员访问撤销
- [x] 管理员复核闭环：通过/退回、评语与学员修改
- [x] 大文件上传进度、取消与重试
- [x] PWA 离线兜底与更新提示
- [x] 案例截止日期与临期/逾期提示
- [x] 班级公告
- [x] 管理端关键操作审计日志
- [x] 班级维度统计（成员、案例、提交率、复核状态）
- [ ] 大文件 multipart 直传（替代 base64）
- [ ] PDF 目录、缩略图与全文搜索
- [ ] 站内通知与截止日期推送

路线图会随真实使用反馈调整；欢迎在 Issues 中提出场景与建议。版本记录见 [CHANGELOG.md](CHANGELOG.md)。

## 贡献

欢迎提交 Issue 与 Pull Request。开始之前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

- 使用 Conventional Commits 风格的提交信息；
- 新功能请附带测试或说明验证方式；
- UI 变更请附截图；
- 不要在仓库中提交 `.env`、密钥、真实学员数据或未脱敏的培训材料。

## License

[MIT](LICENSE) © 2026 zhaopeinan

## 致谢

- [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/)
- [Hono](https://hono.dev/) · [tRPC](https://trpc.io/) · [Drizzle ORM](https://orm.drizzle.team/) · [Zod](https://zod.dev/)
- [PDF.js](https://mozilla.github.io/pdf.js/) · [Lucide](https://lucide.dev/)
- WorkBuddy 作为案例实训的外部工作流被集成，本项目不包含 WorkBuddy 本体。

---

<p align="center">
  <sub>把每一次培训，变成清晰的学习路径。</sub>
</p>
