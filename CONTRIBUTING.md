# 贡献指南

感谢你愿意参与知学。这个项目面向真实培训运营场景，欢迎从 Issue、文档、测试、可访问性和功能实现等方向贡献。

## 开始之前

- 提交前请先搜索是否已有相同 Issue 或 PR。
- 较大的功能或架构调整，建议先开 Issue 描述场景、方案与影响范围，再开始实现。
- 不要在 Issue、PR、截图或提交中包含真实学员信息、真实培训材料、`.env`、密钥或内部 URL。

## 本地开发

```bash
npm ci
cp .env.example .env
# 配置 APP_SECRET、DATABASE_URL、INITIAL_ADMIN_PASSWORD
npm run db:migrate
npm run dev
```

需要 Node.js 20+ 与 MySQL 8.0+。`npm test` 不依赖数据库，可在没有 MySQL 的环境中运行。

## 分支与提交

- 从 `main` 创建分支：`feat/...`、`fix/...`、`docs/...`、`refactor/...`。
- 提交信息使用 Conventional Commits，例如：
  - `feat: add class member access management`
  - `fix: keep PDF bookmark when document reloads`
  - `docs: describe docker compose deployment`
- 一个 PR 尽量只解决一个问题，便于审阅与回滚。

## 代码约定

- TypeScript 严格模式，不使用 `any` 逃避类型检查。
- 前后端共享的入参与数据结构放在 `contracts/`，使用 zod 定义并复用。
- 数据库变更必须包含 Drizzle 迁移，不要只修改 `db/schema.ts`。
- UI 优先复用 `src/components/ui/` 与现有模式；新增交互请考虑移动端、键盘操作和 `aria-*`。
- 文件上传、鉴权、班级权限相关变更必须补充服务端校验，不能只做前端校验。
- 不引入与现有技术栈重复的大型依赖，先说明必要性。

## 测试与检查

提交 PR 前请至少运行：

```bash
npx tsc -b
npm test
npm run build
```

如果改动涉及界面，请附上桌面端和移动端截图；涉及权限、上传或提交的改动，请说明手动验证步骤。

## Pull Request 清单

- [ ] 变更范围清晰，标题能说明做了什么
- [ ] 已通过 TypeScript 检查、测试与生产构建
- [ ] 新功能/修复有测试或手动验证说明
- [ ] 未提交 `.env`、密钥、真实学员数据或未脱敏材料
- [ ] UI 变更附截图，涉及可访问性的变更说明键盘/读屏行为
- [ ] 数据库变更包含迁移文件

## 报告问题

- 功能缺陷：使用 Bug Report 模板。
- 功能建议：使用 Feature Request 模板，描述真实培训场景与期望结果。
- 安全问题：不要公开提交 issue，请阅读 [SECURITY.md](SECURITY.md)。

## 行为准则

参与本项目即表示你同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
