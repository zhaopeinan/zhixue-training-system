import { getDb } from "../api/queries/connection";
import { caseTemplates } from "./schema";

// Defaults for the "general case library" shown when an administrator adds a
// case to a class. Existing rows are never overwritten, so local edits survive
// repeated seed runs.
const DEFAULT_TEMPLATES = [
  {
    caseType: "title_evaluation",
    title: "职称评聘综合申报",
    description: "模拟完成职称评聘全流程申报，填写个人履历、教学科研、代表性成果、考核培养和综合总结。建议使用虚构数据。",
  },
  {
    caseType: "deep_research",
    title: "深度调研",
    description: "在 WorkBuddy 中按照实验指导手册完成深度调研，生成 Word 报告后回到培训系统上传并正式提交。",
  },
  {
    caseType: "ppt_generation",
    title: "根据调研报告生成 PPT",
    description: "在 WorkBuddy 中召唤 PPT 制作专家，以案例一的调研报告为参考材料生成 PPT，回到培训系统上传并正式提交。",
  },
  {
    caseType: "video_animation",
    title: "根据调研报告生成讲解动画视频",
    description: "在 WorkBuddy 中使用 video-shotcraft 技能，以案例一的调研报告为参考制作讲解动画视频，回到培训系统上传并正式提交。",
  },
  {
    caseType: "meeting_minutes",
    title: "会议录音转文字稿与结构化纪要",
    description: "在 WorkBuddy 中先将会议录音忠实转写为 Word 文字稿，再只依据文字稿整理议题、观点、结论与待办，人工核对后回到培训系统上传并正式提交 Word 会议纪要。",
  },
  {
    caseType: "official_document",
    title: "正式公文起草",
    description: "在 WorkBuddy 中先制作可复用的公文格式母版，再仅根据通知事项清单起草并修改表达，人工核对事实、版式和发布范围后回传 Word 公文。",
  },
  {
    caseType: "onboarding_plan",
    title: "新员工入职培训计划",
    description: "整理新人培训资料库和新人信息，在 WorkBuddy 中生成第一周、第二周、首月学习路线与可执行培训清单，打包后回传。",
  },
  {
    caseType: "recruitment_poster",
    title: "招聘与活动海报",
    description: "依据招聘岗位资料和品牌视觉要求，在 WorkBuddy 中生成三套设计方向，选定方案定稿并完成手机端验收，回传 PNG 与 JPG 成果包。",
  },
  {
    caseType: "resume_screening",
    title: "批量初筛100份简历",
    description: "使用100份脱敏模拟简历，在 WorkBuddy 中按统一规则完成初筛、评分和复核，回传 HTML 报告、Excel 明细与 JSON 数据成果包。",
  },
  {
    caseType: "portfolio_website",
    title: "零代码搭建个人作品集网站",
    description: "根据完整内容清单在 WorkBuddy 中生成单文件作品集网页，验证本地打开、公开链接和手机适配后，回传网站与发布说明。",
  },
  {
    caseType: "visual_explainer",
    title: "visual-explainer 信息图",
    description: "安装并试跑 visual-explainer-skill，将新用户注册到首次下单的流程制作成结构清晰、适合课件使用的高清信息图。",
  },
  {
    caseType: "custom_skill_expert",
    title: "Skill 与专属专家综合项目",
    description: "改造 Archify 架构图 Skill，创建工作汇报 PPT Skill 并生成6页汇报，最后沉淀工作汇报策划专家，打包回传完整项目成果。",
  },
] satisfies Array<typeof caseTemplates.$inferInsert>;

async function seed() {
  const db = getDb();
  console.log("Seeding database...");

  const existing = await db.select({ caseType: caseTemplates.caseType }).from(caseTemplates);
  const existingTypes = new Set(existing.map((row) => row.caseType));
  const missing = DEFAULT_TEMPLATES.filter((row) => !existingTypes.has(row.caseType));

  if (missing.length) {
    await db.insert(caseTemplates).values(missing);
    console.log(`Inserted ${missing.length} default case template(s).`);
  } else {
    console.log("Default case templates already exist; nothing to do.");
  }

  console.log("Done.");
  process.exit(0); // close MySQL connection pool
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
