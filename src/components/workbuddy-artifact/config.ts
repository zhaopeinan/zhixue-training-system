import type { WorkbuddyArtifactCaseType } from "@contracts/workbuddyArtifacts";

export type WorkbuddyGuideStep = {
  title: string;
  subtitle: string;
  instructions: string[];
  completion: string;
  images?: string[];
  prompt?: string;
  promptLabel?: string;
};

export type WorkbuddyGuideConfig = {
  title: string;
  shortTitle: string;
  badge: string;
  description: string;
  resultNoun: string;
  resultDescription: string;
  material?: { href: string; label: string; note: string };
  steps: WorkbuddyGuideStep[];
  acceptanceItems: string[];
};

const officialPrompts = [
  "请读取当前目录中的“公文格式要求.md”，在此基础上生成一份可复用的公文格式母版。先创建python-docx脚本，再运行脚本生成“公文格式母版.docx”。格式要求：A4 纸张；页边距、标题、正文、一级和二级标题、落款、日期、页码等参数集中写在脚本中；格式参照GB/T 9704-2012的公文排版要求，不确定的参数列出待确认项，不要自行编造标准条文。母版只放格式示例，不填写真实通知内容。脚本和DOCX都保存到当前目录，并在回复中列出实际生成的文件名和未确认的格式参数。",
  "请读取当前目录中的“公文格式母版.docx”和“通知事项清单.md”，根据清单起草一份正式通知，并保存为“通知初稿.docx”。只使用清单中的事实，不补写清单没有的日期、地点、单位、人员、金额或承诺。信息不完整处写“待确认”，不要猜测。保留母版的页面设置、字体、字号、段落、落款和日期结构。正文应包含：标题、主送对象、通知背景、具体事项、时间地点或办理要求、联系人、落款和日期。完成后返回生成文件名、待确认项和事实字段清单。",
  "请处理“通知初稿.docx”的文字表达，输出“通知去痕稿.docx”。只调整句子表达，不改动事实、数字、日期、责任单位、动作要求和段落顺序。删掉空泛的开场、重复的总结、没有依据的拔高和不符合正式通知语气的口语。请输出修改前后对照；如果某处修改可能改变原意，保留原句并标记“待人工确认”。不要增加政策依据、承诺、判断或结论。",
];

const onboardingPrompt1 = "请读取当前任务中已经添加的“新人培训资料库”和“新人信息表.md”，为这位新员工生成分阶段学习路线。请从培训资料库中的岗位技能清单、部门流程和工具手册提取岗位相关内容，不要要求我另外提供岗位模板，也不要编造资料中没有的公司流程。请分为三个阶段：第一周、第二周、首月。第一周安排公司制度、信息安全、办公环境、团队流程和岗位基本认识；第二周安排岗位基础练习、工具操作、项目协作和一次可检查的练习；首月安排一项范围明确的实际工作、一次复盘和下一阶段改进计划。每项任务写清：阶段、任务名称、学习目标、资料来源文件名、完成标准、预计用时、负责人和检查点。资料中没有依据的内容标“待确认”，不要猜测。先输出学习路线供我检查，不要创建培训任务清单。";
const onboardingPrompt2 = "请把刚才已经确认的学习路线转成可执行的培训清单。每项包含：阶段、任务名称、学习资料、计划日期、完成标准、负责人、状态、反馈和复盘问题，并保留对应的资料来源文件名。制度、安全和合规类任务增加“已阅读”和“已确认”字段，但不要把 AI 生成的状态当成正式培训签署。请另外列出未完成任务、逾期任务和待主管确认任务。只使用当前任务中已经添加的资料和新人信息，不要新增没有来源的课程或公司流程。请将学习路线和培训清单整理为可编辑的 DOCX 或 XLSX 文件并保存到当前目录。";

const posterPrompt1 = "请读取当前任务中的“招聘岗位资料.md”和“品牌与视觉要求.md”，为这次招聘生成3套海报设计方向。岗位资料中的公司名称、职位名称、薪资、工作地点、投递邮箱和岗位要求必须原样使用，不得自行补写福利、地点、联系方式、转正承诺或其他招聘事实。每套方案请说明：主标题、信息层级、配色方向、字体方向、插图方向和适合的发布场景。海报要适合手机阅读，先保证招聘信息清楚，再考虑视觉效果。不要直接定稿，只输出3套可选择的方向。";
const posterPrompt2 = "请根据【方案编号】这套方向生成一张完整的、可继续编辑的招聘海报。请读取“招聘岗位资料.md”和“品牌与视觉要求.md”，岗位名称、公司名称、薪资、工作地点和投递邮箱必须原样使用，不得自行增加福利、地点、联系方式、转正承诺或其他招聘事实。请把岗位名称作为主标题，把薪资、工作地点和投递方式放在手机端容易看到的位置；使用品牌资料中的配色和视觉方向；删除资料中没有来源的文字；保持版式清楚，四周保留安全边距。请直接生成最终海报画布，并返回可继续编辑的预览。完成后列出实际使用的事实字段和视觉修改项。";

const resumePrompt = "你是互联网公司的招聘分析助理。读取上面提供文件夹目录内的全部 DOCX（应为 100 个），按同一份岗位说明完成初筛、评分和推荐排序。【边界】本任务仅用于初筛辅助，不是录用决定。判断只基于简历中的教育、实习、项目、工具和到岗信息；不得依据姓名、性别、年龄、照片、籍贯等与岗位无关的信息评价候选人，不得补写简历中不存在的内容。【输入预检】开始评分前统计实际读取数量；若不是 100 份，停止评分，只报告输入问题。每个文件只生成一条候选人记录，以来源文件名为唯一标识，不得静默遗漏。【岗位要求】产品经理实习生：协助用户调研、竞品分析、需求整理；到岗时间、日期、职责等信息不完整时不猜测，标记“需要人工复核”。【评分】总分＝教育得分＋经验得分＋产品能力得分。教育：A（20分）、B（14分）、C（8分），不比较学校名气。经验：Ⅰ（35分）、Ⅱ（28分）、Ⅲ（18分）、Ⅳ（8分），日期不完整或矛盾时不自行补齐。产品能力：★★★（45分）、★★☆（30分）、★☆☆（15分），工具名称不能单独作为高评级依据。综合推荐：80—100分强烈推荐；60—79分推荐；40—59分备选；低于40分暂不考虑。硬规则优先于分数：产品能力★☆☆时最高只能备选；影响判断的信息缺失时最高只能备选并标记“需要人工复核”；每条总分必须能由三个分项得分复算，不得为凑比例调整。【输出】先在回复中给出处理摘要（实际读取数、成功数、失败数、需要人工复核人数），再生成三个交付文件：“产品经理实习生简历筛选报告.html”“产品经理实习生简历筛选结果.xlsx”“classified.json”。Excel包含统计汇总、候选人清单和优先面试名单；JSON包含run_summary和candidates，字段与Excel一致，缺失信息用空值。【自检】Excel和JSON各恰好100条记录且来源文件名唯一；各项评级人数分别合计为100；每人总分等于三个分项之和；每个评级至少有一条可回原文核对的证据。自检通过后回复处理完成摘要，不要在对话中粘贴100行清单。";

const portfolioPrompt = "请读取当前文件夹中的「内容清单-模拟数据.md」，按其中内容做一个产品经理个人作品集网站。要求：单文件index.html，双击就能打开；HTML/CSS/JS写在一起，不要装Node，不要用React/Vue等框架。页面要有固定导航（首页、作品集、关于我、联系）；首页用清单里的定位语、简介、能力标签；项目用projects数组渲染2～3个卡片，点开可看详情（背景、问题、角色、行动、成果、复盘）；关于我用时间线和理念；联系区展示清单中的联系方式，表单只做界面，不要假装已发送。内容直接用清单里的文字，不要再留方括号占位，也不要编造清单里没有的履历。风格干净好读，桌面和手机（约375宽）都能看。文件顶部用注释写明以后怎么改内容。做完后保存为当前目录的index.html，并用CloudStudio静态部署。回复里同时给我：本地路径和公开分享链接。链接失败就说实话，别虚构。";

const visualInstallPrompt = "帮我安装 visual-explainer-skill，项目地址是 https://github.com/nicobailon/visual-explainer 。先说明它是做什么的，检查来源是否可靠、运行环境是否具备，再完成安装。装好后用一个很简单的小例子试跑一次，确认能正常生成信息图。";
const visualCreatePrompt = "用 visual-explainer-skill，把“新用户从注册到首次下单要经过哪些步骤”做成一张信息图。先提炼关键步骤、决策点和异常分支，再选择适合阅读的流程结构。图中文字简洁清楚，步骤顺序明确，导出高清 PNG 到当前目录。";

const archifyInstallPrompt = "帮我安装 Archify，项目地址是 https://github.com/tt-a1i/archify 。先确认它的来源可靠、运行环境可用，再完成安装。装好后用一个简单系统的描述试跑一次，确认能生成可以缩放、搜索、追踪路径的交互式架构图。";
const customPrompts = [
  "请先读取当前已安装的Archify Skill说明，确认它的输入、输出、交互能力和保存方式。以它为基础创建一个适合PPT配图的个人版本，命名为“PPT架构图制作”，保留原有绘图方法和必要依赖，并加入以下完整工作流程。输入是本次指定的产品说明、业务流程或接口资料，以及汇报对象和要讲清楚的重点。先从材料中提取明确出现的角色、模块、输入输出和关系，保留对应原文；检查连线方向、名称和关系是否清楚；材料充分时，按汇报重点安排主次，把3至8个核心模块放在主视图，详细解释放进可点击节点，然后使用Archify生成交互式架构图。交付一张适合放进16:9 PPT的架构图、简短的模块与连线来源清单，以及文件位置或打开方式。资料足够时直接完成全部步骤；关键关系缺失或冲突时，列出具体问题并等待补充。不要自行增加材料没有提到的数据库、消息队列、接口、权限或内部实现。结果另存，不覆盖源文件。请创建并保存这个个人版本，完成后展示Skill名称和工作说明。",
  "请运行“PPT架构图制作”，读取我加入任务的“试运行素材01-订单系统流程说明.md”。面向业务和管理团队，讲清订单从提交到结果反馈的主要路径。按Skill规定完成材料整理、关系检查和Archify绘图，不添加文件未说明的模块与连线。返回架构图文件或打开方式、模块数量和需要确认的关系。",
  "请从零创建并保存一个名为“工作汇报PPT”的Skill，供经常做内部工作汇报的人使用。它接收本次任务给出的汇报对象、目的、时长、页数和原始材料，直接生成可编辑的PPTX文件。每次调用完成以下流程：先阅读全部指定材料，区分已完成结果、存在问题、下一步计划和希望听众作出的决定；根据汇报目的整理核心结论和页面顺序；为每页写一个有材料依据的标题，控制为一个主要观点；根据内容选用图表、时间线、对比或简洁文字版式；遇到需要解释流程、模块或流转关系的页面时，提取该页原文、图示目的和所需节点，调用已创建的“PPT架构图制作”Skill生成图；取得适合幻灯片的清晰静态图后嵌入对应页面，再生成16:9的PPTX，并在备注中写简短讲稿；最后检查页数、数字一致性、标题层级和文字是否超出页面，返回实际文件及页面预览。默认使用清晰的商务版式，正文和标题保持可编辑，数据图表优先使用可编辑图表或形状；流程图可作为清晰图片嵌入，调整字号、比例和留白以适配页面，节点和箭头标签不能裁切。Archify的交互图需转换为可显示的静态图，可使用实际支持的导出方式或清晰截图；不要只把网页链接放进PPT。流程图必须实际嵌入PPTX，不能仅作为附件交付；指标保留单位和时间范围，计算得到的比例注明计算依据。素材没写的业绩、原因、客户反馈或效果不补造；计划和申请不得写成已完成结果。材料足够时直接做完，不停在大纲。缺少影响核心结论的信息时集中提问；普通细节缺失可标“待补充”。使用当前环境可用的PPT制作能力，生成前检查能否实际输出PPTX；如果无法生成，说明缺少的能力，不把文字提纲当作PPT交付。创建时确认“PPT架构图制作”Skill可被当前任务调用，并将上述按需绘图步骤写入说明；图示生成或转为静态图失败时，说明阻塞原因，不把缺少流程图的文件称为完整交付。不改动源材料，输出另存。现在创建并保存Skill，说明可用状态和调用方式，不执行具体汇报任务。",
  "请调用“工作汇报PPT”，读取我加入任务的“试运行素材02-客服知识库试点复盘.md”，直接生成用于向客服主管进行5分钟汇报的6页、16:9可编辑PPTX。按照素材中的页面安排制作，结果页用可编辑图表呈现查询处理结果。第3页必须调用“PPT架构图制作”Skill，根据文件里的处理流程生成图，保留“有可用答案”和“无可用答案”两条处理路径，以及复盘、修订、发布后回到查询的关系。用实际支持的导出方式或清晰截图把图嵌入该页，页面内要能直接看见完整流程，不能只有链接或图示占位。页面标题和正文保持可编辑，流程图可使用清晰图片。请一次完成材料整理、绘图、排版和文件生成，交付带流程图的完整PPTX、页面预览及备注讲稿，并说明流程图所在页码和保存位置。不要把计划写成已完成结果，或把资源申请写成已经批准。",
  "请创建一个“工作汇报策划专家”，帮助经常制作PPT的人把工作材料组织成重点清楚、便于讨论和决定的汇报。输入包括听众、汇报场合、时长、希望推动的事项和原始材料。先判断听众需要了解什么、需要作出什么决定；再提炼一条核心结论，区分材料事实、推断、计划和申请；为结论选择直接相关的证据，解释结果与问题之间的关系；按“结论与目的、关键证据、问题与选择、下一步行动、需要支持”的思路安排讲述顺序，按任务需要调整，不机械套页数。输出汇报主旨、推荐开场、逐页表达方案和收尾请求。逐页方案写清页面标题、主要观点、支撑材料、建议图示和备注讲稿要点；同时列出关键数字的来源以及缺少的证据。材料充分时直接完成方案，必要信息缺失时集中提问。不得补造业绩、原因或效果，不把计划和申请写成已经实现的结果。方案应能直接交给“工作汇报PPT”Skill制作。请创建专家并展示它的工作方法。",
];

function image(slug: string, name: string) {
  return `/images/workbuddy-guides/${slug}/${name}`;
}

export const workbuddyGuides: Record<WorkbuddyArtifactCaseType, WorkbuddyGuideConfig> = {
  official_document: {
    title: "WorkBuddy 正式公文起草图文指导",
    shortTitle: "正式公文起草",
    badge: "最终回传一份 Word 公文",
    description: "先单独制作格式母版，再按事实清单起草，最后只修改表达，避免格式、事实和文字互相干扰。",
    resultNoun: "Word 公文",
    resultDescription: "仅接收最终“通知去痕稿.docx”或同等正式公文，最大 20MB。",
    material: { href: "/downloads/official-document-practice.zip", label: "下载公文练习素材", note: "包含格式要求、通知事项清单和格式母版。" },
    steps: [
      { title: "制作格式母版", subtitle: "新建独立任务，先只处理版式，不写真实通知内容。", instructions: ["下载并解压素材，将“公文格式要求.md”放入当前任务目录。", "复制提示词①并发送，让 WorkBuddy 创建并运行 python-docx 脚本。", "打开生成的“公文格式母版.docx”，检查纸张、标题、正文、落款、日期和页码。", "有未确认参数时逐项回答并重新生成，母版没调好不要进入正文起草。"], completion: "格式脚本与母版 DOCX 均已生成，母版打开后版式符合要求。", images: [image("official-document", "01.png")], prompt: officialPrompts[0], promptLabel: "提示词①：生成格式母版" },
      { title: "按事实清单起草", subtitle: "把事实清单与母版放在同一任务，只使用清单中的信息。", instructions: ["确认“通知事项清单.md”和“公文格式母版.docx”都在当前目录。", "复制提示词②并发送，生成“通知初稿.docx”。", "检查标题、主送对象、背景、具体安排、联系人、落款和日期是否完整。", "清单没有的日期、地点、人员或承诺必须标“待确认”，不能由 AI 补写。"], completion: "通知初稿保留母版结构，全部事实都能追溯到清单。", images: [image("official-document", "02.png")], prompt: officialPrompts[1], promptLabel: "提示词②：起草通知初稿" },
      { title: "单独修改表达", subtitle: "复制初稿，只删除套话和口语，不改变事实与段落关系。", instructions: ["复制提示词③并发送，生成“通知去痕稿.docx”。", "查看修改前后对照，重点检查数字、日期、责任单位和动作要求是否保持不变。", "遇到可能改变原意的句子，保留原句并标记“待人工确认”。", "事实需要修改时先改清单再重新起草，格式问题则回到母版脚本。"], completion: "去痕稿表达简洁正式，事实、数字和结构均未变化。", images: [image("official-document", "03.png")], prompt: officialPrompts[2], promptLabel: "提示词③：去除套话与口语" },
      { title: "三遍核对并回传", subtitle: "最终文件要由人打开并通读，再上传培训系统。", instructions: ["第一遍看事实：时间、地点、人员、金额和截止日期。", "第二遍看版式：标题、正文、落款、日期和页码。", "第三遍看权限：主送、抄送、附件和发布范围。", "上传最终 DOCX，下载复核后正式提交。"], completion: "最终 Word 公文已上传并正式提交。", images: [image("official-document", "02.png")] },
    ],
    acceptanceItems: ["母版与正文分离", "事实全部来自通知清单", "标题与主送对象完整", "时间地点和联系人准确", "落款日期与页码位置正确", "无空泛套话和口语", "待确认项没有擅自补写", "DOCX 可打开且不超过 20MB"],
  },
  onboarding_plan: {
    title: "WorkBuddy 新员工入职培训图文指导",
    shortTitle: "新员工入职培训计划",
    badge: "最终回传一份 ZIP 成果包",
    description: "把制度、岗位技能和工具资料变成第一周、第二周、首月可执行、可跟进的学习路线。",
    resultNoun: "入职培训成果包",
    resultDescription: "ZIP 中应包含学习路线与培训清单（DOCX 或 XLSX），最大 20MB。",
    material: { href: "/downloads/onboarding-plan-practice.zip", label: "下载入职培训素材", note: "包含新人信息表和分类培训资料库。" },
    steps: [
      { title: "建立培训资料库", subtitle: "先分类和确认版本，避免把旧制度与当前资料混在一起。", instructions: ["下载并解压素材，确认新人培训资料库中的制度、岗位技能、部门流程和工具教程均可打开。", "在 WorkBuddy 新建“新人培训资料库”，按四类目录上传资料。", "抽查至少三份文件，确认标题、版本日期和内容可读。", "旧版本移入归档目录，不使用“最终版2”等模糊命名。"], completion: "四类资料已进入资料库，当前版本清楚且可读取。", images: [image("onboarding-plan", "01.png")] },
      { title: "添加新人信息", subtitle: "写清岗位、部门、经验和首月目标，再关联岗位资料。", instructions: ["打开“新人信息表.md”，核对岗位、部门、入职日期、直属负责人、已有经验和首月目标。", "将新人信息表与资料库添加到同一 WorkBuddy 任务。", "确认岗位学习内容来自岗位技能清单、部门流程和工具手册，不凭空补充公司流程。"], completion: "任务中已挂载新人信息表和正确的培训资料库。", images: [image("onboarding-plan", "02.png"), image("onboarding-plan", "03.png")] },
      { title: "生成并确认路线", subtitle: "先生成学习路线供主管检查，不要立即创建培训清单。", instructions: ["复制提示词①并发送，生成第一周、第二周、首月三阶段路线。", "逐项检查学习目标、资料来源、完成标准、预计用时、负责人和检查点。", "核对每天安排是否可完成，负责人和日期没有依据时标“待确认”。", "由主管或导师确认路线后，再进入下一步。"], completion: "三阶段学习路线顺序合理，每项任务都有资料来源和完成标准。", images: [image("onboarding-plan", "04.png"), image("onboarding-plan", "05.png")], prompt: onboardingPrompt1, promptLabel: "提示词①：生成分阶段学习路线" },
      { title: "生成可执行清单", subtitle: "留在同一任务，把确认后的路线转成可勾选、可复盘的清单。", instructions: ["复制提示词②并发送，生成可编辑的 DOCX 或 XLSX 清单。", "确认每项包含计划日期、状态、反馈和复盘问题，并保留资料来源文件名。", "制度、安全和合规任务保留“已阅读”“已确认”字段，AI 状态不作为正式签署。", "检查未完成任务、逾期任务和待主管确认任务是否单独列出。"], completion: "学习路线与培训清单均已保存为可编辑文件。", images: [image("onboarding-plan", "06.png")], prompt: onboardingPrompt2, promptLabel: "提示词②：生成培训清单并保存文件" },
      { title: "打包并回传", subtitle: "把最终学习路线和培训清单一起放入 ZIP，再回到本页提交。", instructions: ["将最终学习路线和培训清单放入一个 ZIP，文件名建议包含岗位和“入职培训计划”。", "打开 ZIP 检查文件齐全且能编辑，不包含旧制度或临时文件。", "上传 ZIP、下载复核并正式提交。"], completion: "入职培训成果 ZIP 已上传并正式提交。", images: [image("onboarding-plan", "06.png")] },
    ],
    acceptanceItems: ["资料按四类整理且版本明确", "路线包含第一周、第二周和首月", "每项任务有资料来源文件名", "完成标准与检查点可执行", "负责人和日期无依据时标待确认", "清单包含状态、反馈和复盘问题", "ZIP 同时包含路线与培训清单", "文件可编辑且 ZIP 不超过 20MB"],
  },
  recruitment_poster: {
    title: "WorkBuddy 招聘海报图文指导",
    shortTitle: "招聘与活动海报",
    badge: "最终回传 PNG＋JPG 的 ZIP",
    description: "先锁定招聘事实和品牌限制，生成三套方向后选一套定稿，最后进行手机端验收。",
    resultNoun: "招聘海报成果包",
    resultDescription: "ZIP 中应包含最终 PNG 和 JPG 两种格式，最大 30MB。",
    material: { href: "/downloads/recruitment-poster-practice.zip", label: "下载招聘海报素材", note: "包含招聘岗位资料与品牌视觉要求。" },
    steps: [
      { title: "添加事实与品牌资料", subtitle: "进入设计创意模式，所有招聘事实只以素材原文为准。", instructions: ["下载并解压素材，在 WorkBuddy 进入设计创意模式或新建设计任务。", "将“招聘岗位资料.md”和“品牌与视觉要求.md”加入同一任务。", "确认公司、岗位、薪资、地点、邮箱和岗位要求均能打开查看。", "不要在聊天中重新编一套薪资、福利或联系方式。"], completion: "两份资料已正确挂载，招聘事实和视觉限制明确。", images: [image("recruitment-poster", "01.png")] },
      { title: "生成三套设计方向", subtitle: "这一步只比较方案，不直接定稿。", instructions: ["复制提示词①并发送，等待三套不同设计方向或预览。", "逐套检查主标题、信息层级、配色、字体、插图和发布场景。", "先确认岗位、薪资、地点和投递方式均出现，再比较视觉效果。", "若只有文字没有可编辑预览，补充要求生成到当前设计画布。"], completion: "三套方案均可选择，招聘关键信息完整且适合手机阅读。", images: [image("recruitment-poster", "02.png")], prompt: posterPrompt1, promptLabel: "提示词①：生成三套设计方向" },
      { title: "选定方案并定稿", subtitle: "明确方案编号，把提示词中的占位替换后再发送。", instructions: ["选定一套信息最清楚、风格最适合招聘场景的方案。", "把提示词②中的【方案编号】替换为实际编号，再复制发送。", "确认生成的是完整可编辑海报，而不是一段设计说明。", "核对关键事实原样保留，四周有安全边距，没有新增招聘承诺。"], completion: "最终海报画布完整、可编辑，事实与品牌要求一致。", images: [image("recruitment-poster", "03.png")], prompt: posterPrompt2, promptLabel: "提示词②：生成最终海报" },
      { title: "手机验收并回传", subtitle: "电脑和手机各检查一次，再导出两种格式。", instructions: ["导出最终 PNG 和 JPG，文件名包含岗位名称和日期。", "电脑上检查边缘、文字和二维码没有裁切。", "手机正常阅读距离下检查岗位、薪资、地点和邮箱是否清晰。", "将 PNG 与 JPG 放入 ZIP，上传复核后正式提交。"], completion: "海报 ZIP 已上传并正式提交，两种图片均可正常打开。", images: [image("recruitment-poster", "04.jpeg")] },
    ],
    acceptanceItems: ["公司岗位薪资地点邮箱与原文一致", "三套方向均经过比较", "最终海报可编辑且版式完整", "手机端关键信息清晰", "四周安全边距且无裁切", "未新增福利或转正承诺", "ZIP 同时包含 PNG 和 JPG", "ZIP 不超过 30MB"],
  },
  resume_screening: {
    title: "WorkBuddy 批量简历初筛图文指导",
    shortTitle: "批量初筛100份简历",
    badge: "最终回传三件套 ZIP",
    description: "用统一评分规则处理100份脱敏简历，先核对数量，再复算分数和回查证据。",
    resultNoun: "简历筛选成果包",
    resultDescription: "ZIP 中应包含 HTML 报告、XLSX 明细和 classified.json，最大 30MB。",
    material: { href: "/downloads/resume-screening-practice.zip", label: "下载100份脱敏简历", note: "包含100份 DOCX 模拟简历，约 3.5MB。" },
    steps: [
      { title: "核对并添加简历", subtitle: "新建独立任务，确保输入恰好100份且文件名不带评价暗示。", instructions: ["下载并解压素材，确认“模拟简历素材”中有100个 DOCX。", "在 WorkBuddy 新建“100份产品经理实习生简历筛选”任务。", "将整个简历文件夹作为同一批输入添加，确认数量为100。", "处理真实简历前必须获得授权并脱敏，不使用姓名、年龄、性别、籍贯等非岗位因素评价。"], completion: "100份简历全部可读、命名唯一并已成功挂载。", images: [image("resume-screening", "01.png"), image("resume-screening", "02.png")] },
      { title: "发送统一评分任务", subtitle: "完整复制核心提示词，让输入预检、评分、输出和自检一次执行。", instructions: ["展开并复制核心提示词，直接粘贴到当前任务。", "发送后确认 WorkBuddy 先统计实际读取数，数量不是100时应停止评分。", "等待其读取全部文件并生成约定的三个交付文件，不要重复发送。", "若很快只返回概括而没有数量检查，核对文件引用后重新执行。"], completion: "任务已完整执行，开始生成 HTML、XLSX 和 JSON 三个文件。", images: [image("resume-screening", "03.png")], prompt: resumePrompt, promptLabel: "核心提示词：评分规则与三件套输出" },
      { title: "检查处理摘要", subtitle: "先看完整性和异常，再看推荐名单。", instructions: ["核对实际读取数、成功数、失败数、重复文件和需要人工复核人数。", "确认三个文件都已保存且能打开。", "检查 Excel 与 JSON 各有100条记录，来源文件名唯一。", "数量不对时回到输入核对，不要直接继续看推荐结果。"], completion: "输入与输出数量均为100，三个成果文件完整。", images: [image("resume-screening", "01.png")] },
      { title: "复核分数与证据", subtitle: "AI 只提供初筛底稿，最终面试决定由人完成。", instructions: ["按“数量→分布→分数→证据”顺序验收。", "抽查每位候选人的总分等于教育、经验、产品能力三项之和。", "回原始简历核对推荐理由，检查硬规则和“需要人工复核”标记是否正确。", "重点阅读高优先级候选人的原始简历，不把 AI 等级直接转成录用或淘汰决定。"], completion: "评分可复算、推荐理由可回原文核对、异常项已标出。", images: [image("resume-screening", "03.png")] },
      { title: "打包并回传", subtitle: "三个文件必须来自同一次运行，保持数据一致。", instructions: ["将 HTML 报告、XLSX 明细和 classified.json 放入同一个 ZIP。", "不要手工只改其中一个文件，发现错误应让 WorkBuddy 修正并重新生成。", "打开 ZIP 核对三个文件后上传，下载复核并正式提交。"], completion: "简历筛选三件套 ZIP 已上传并正式提交。", images: [image("resume-screening", "03.png")] },
    ],
    acceptanceItems: ["输入恰好100份 DOCX", "Excel 与 JSON 各100条唯一记录", "总分能由三个分项复算", "硬规则优先于分数", "推荐理由可回原文核对", "未使用非岗位因素评价", "ZIP 包含 HTML、XLSX 和 JSON", "ZIP 不超过 30MB"],
  },
  portfolio_website: {
    title: "WorkBuddy 作品集网站图文指导",
    shortTitle: "零代码作品集网站",
    badge: "最终回传网站 ZIP",
    description: "先写清内容清单，再生成可双击打开的单文件网页，并验证公开链接与手机适配。",
    resultNoun: "作品集网站成果包",
    resultDescription: "ZIP 中应包含 index.html 和写有公开链接的“发布说明.txt”，最大 20MB。",
    material: { href: "/downloads/portfolio-website-practice.zip", label: "下载作品集内容清单", note: "包含完整的模拟个人经历与项目数据。" },
    steps: [
      { title: "准备内容清单", subtitle: "首页、项目、数据、关于我和联系方式先在清单中写完整。", instructions: ["下载并解压素材，打开“内容清单-模拟数据.md”确认字段完整。", "将 WorkBuddy 工作目录指向清单所在文件夹，生成的 index.html 也会保存在这里。", "使用自己的材料时，每个项目写清背景、问题、角色、行动、成果和复盘。", "不要放入身份证、私人聊天、未公开公司资料或客户敏感信息。"], completion: "内容清单字段完整，工作目录位置正确且无敏感材料。", images: [image("portfolio-website", "01.png")] },
      { title: "生成单文件网页", subtitle: "新建任务并发送完整提示词，网页内容只取自清单。", instructions: ["新建“林一个人作品集网站初版”任务，确认工作目录。", "复制核心提示词并发送，使用自己的清单时同步修改文件名。", "留意 WorkBuddy 是否读取清单、写入 index.html 并尝试 CloudStudio 部署。", "若只在聊天中返回代码，要求把完整网页保存为当前目录 index.html。"], completion: "当前目录已生成完整 index.html，并获得部署结果。", images: [image("portfolio-website", "02.png")], prompt: portfolioPrompt, promptLabel: "核心提示词：生成并部署作品集" },
      { title: "本地与公开链接验收", subtitle: "先双击本地文件，再用无痕窗口访问公开链接。", instructions: ["双击 index.html，检查固定导航、项目卡片、详情、时间线和联系区。", "用无痕窗口打开公开链接，确认与本地效果一致；部署失败时保存真实错误，不使用虚构链接。", "将浏览器宽度缩至约375px，检查手机端文字、卡片和按钮。", "发现内容错误时先改清单再重跑，保持网页与清单一致。"], completion: "本地网页可打开，公开链接已验证，桌面和手机均可阅读。", images: [image("portfolio-website", "03.png"), image("portfolio-website", "04.png")] },
      { title: "打包并回传", subtitle: "同时保留网页文件和真实发布信息，便于管理员复核。", instructions: ["新建“发布说明.txt”，写入公开链接、验证日期；未部署成功时如实记录。", "将 index.html 与发布说明.txt 放入 ZIP，不混入公司敏感源文件。", "打开 ZIP 再检查一次网页，随后上传、下载复核并正式提交。"], completion: "作品集网站 ZIP 已上传并正式提交。", images: [image("portfolio-website", "04.png")] },
    ],
    acceptanceItems: ["网页内容全部来自清单", "单文件 index.html 可双击打开", "导航与项目详情可交互", "桌面与375px手机宽度可读", "表单没有伪装真实发送", "公开链接经过无痕窗口验证", "ZIP 包含网页与发布说明", "ZIP 不超过 20MB"],
  },
  visual_explainer: {
    title: "WorkBuddy 信息图制作图文指导",
    shortTitle: "visual-explainer 信息图",
    badge: "最终回传一张信息图",
    description: "安装并试跑 visual-explainer-skill，把一段流程知识整理成阅读顺序清楚的信息图。",
    resultNoun: "信息图成果",
    resultDescription: "接收 PNG、JPG 或包含高清图片的 ZIP，最大 20MB。",
    steps: [
      { title: "安装并试跑技能", subtitle: "先确认项目来源与运行环境，用小例子验证后再制作正式内容。", instructions: ["复制安装提示词并发送，等待 WorkBuddy 检查来源和依赖。", "确认 visual-explainer-skill 安装成功且当前任务能够识别。", "用一个简单主题试跑，确认能实际生成信息图文件。", "出现依赖错误时先解决小例子的问题，不要直接开始正式任务。"], completion: "技能已安装，小例子能够正常生成信息图。", images: [image("visual-explainer", "01.png")], prompt: visualInstallPrompt, promptLabel: "技能安装与试跑提示词" },
      { title: "制作流程信息图", subtitle: "让技能先提炼步骤和分支，再决定视觉结构。", instructions: ["复制制作提示词并发送，主题为“新用户从注册到首次下单”。", "确认内容包含注册、浏览商品、加入购物车、确认订单、支付和结果反馈。", "检查步骤顺序、决策点和支付失败等异常分支是否清楚。", "不要只把原文塞进方框，应让读者按图的顺序逐步理解。"], completion: "信息图结构合理、步骤完整、阅读顺序明确。", images: [image("visual-explainer", "01.png")], prompt: visualCreatePrompt, promptLabel: "信息图制作提示词" },
      { title: "检查并导出", subtitle: "以实际使用尺寸检查文字与连线，导出高清图片。", instructions: ["打开生成结果，检查标题、关键节点、连线和分支是否准确。", "放大检查文字是否清晰，缩小到课件页面尺寸检查是否仍可读。", "需要修改时指出具体节点或连线，让技能重新生成。", "导出高清 PNG 或 JPG，并保存到当前目录。"], completion: "高清信息图已导出，文字、连线和布局均可正常阅读。", images: [image("visual-explainer", "01.png")] },
      { title: "回传信息图", subtitle: "上传最终图片，下载复核后正式提交。", instructions: ["选择最终 PNG、JPG，或将高清图片打入 ZIP。", "不要上传截图草稿或与主题无关的示例图。", "回到本页上传，下载复核并正式提交。"], completion: "最终信息图已上传并正式提交。", images: [image("visual-explainer", "01.png")] },
    ],
    acceptanceItems: ["技能经过小例子试跑", "主题聚焦注册到首次下单", "关键步骤完整且顺序明确", "决策点和异常分支清楚", "文字与连线在课件尺寸下可读", "导出图片为高清 PNG 或 JPG", "最终文件与练习主题一致", "文件不超过 20MB"],
  },
  custom_skill_expert: {
    title: "WorkBuddy Skill 与专属专家图文指导",
    shortTitle: "Skill 与专属专家综合项目",
    badge: "最终回传综合项目 ZIP",
    description: "依次改造架构图 Skill、创建工作汇报 PPT Skill、试运行，再沉淀工作汇报策划专家。",
    resultNoun: "Skill 综合项目成果包",
    resultDescription: "ZIP 中应包含6页 PPTX、架构图、Skill 工作说明和专家策划方案，最大 50MB。",
    material: { href: "/downloads/custom-skill-expert-practice.zip", label: "下载综合项目素材", note: "包含订单流程和客服知识库试点复盘。" },
    steps: [
      { title: "安装并试跑 Archify", subtitle: "先确认绘图能力可用，再开始个人化改造。", instructions: ["复制 Archify 安装提示词并发送，确认来源、环境和依赖。", "用一个简单系统试跑，检查缩放、搜索和路径追踪。", "下载并解压两份试运行素材，放入当前任务。", "确认后续能读取 Archify 的工作说明和保存方式。"], completion: "Archify 可正常运行，两份素材已进入当前任务。", images: [image("custom-skill-expert", "02.png")], prompt: archifyInstallPrompt, promptLabel: "Archify 安装与试跑提示词" },
      { title: "改造架构图 Skill", subtitle: "保留 Archify 绘图能力，加入材料提取、主次安排和交付规则。", instructions: ["复制提示词①并发送，创建“PPT架构图制作”个人版本。", "确认规则包含3至8个核心模块、16:9配图和来源清单。", "材料充分时应直接出图，关键关系缺失或冲突时才集中提问。", "不得自行增加数据库、消息队列、权限等材料未提及的实现。"], completion: "个人 Skill 已保存，工作说明和调用方式明确。", images: [image("custom-skill-expert", "01.png")], prompt: customPrompts[0], promptLabel: "提示词①：改造 PPT 架构图 Skill" },
      { title: "试运行架构图", subtitle: "用订单流程材料验证模块、连线和最终可读性。", instructions: ["复制提示词②并发送，读取“试运行素材01-订单系统流程说明.md”。", "检查用户端、订单服务、库存服务、支付服务和结果页面是否保留。", "核对订单从提交到结果反馈的方向，不出现无依据节点。", "保存架构图及模块与连线来源清单。"], completion: "架构图可打开，五个核心模块与原文一致，适合16:9页面。", images: [image("custom-skill-expert", "02.png")], prompt: customPrompts[1], promptLabel: "提示词②：试运行架构图 Skill" },
      { title: "创建工作汇报 Skill", subtitle: "从零保存“工作汇报PPT”，把按需调用架构图的规则写入说明。", instructions: ["复制提示词③并发送，本步只创建 Skill，不执行具体汇报。", "确认每页一个重点、标题有材料依据、数字有来源、讲稿放备注。", "确认流程页必须调用“PPT架构图制作”，并将清晰静态图实际嵌入 PPTX。", "检查输出可编辑 PPTX 的能力可用，不能把文字提纲当作成果。"], completion: "工作汇报 Skill 已保存，能调用前一个绘图 Skill。", images: [image("custom-skill-expert", "03.png")], prompt: customPrompts[2], promptLabel: "提示词③：创建工作汇报 PPT Skill" },
      { title: "生成6页汇报", subtitle: "使用客服知识库试点复盘，完成一份带真实流程图的可编辑 PPTX。", instructions: ["复制提示词④并发送，要求6页、16:9、面向客服主管5分钟汇报。", "第3页必须包含有可用答案与无可用答案两条路径，以及复盘、修订、发布后返回查询的关系。", "检查结果页数字、问题页分类、计划与资源申请状态是否与素材一致。", "逐页检查文字不溢出、图表可编辑、流程图清晰且不是链接或占位。"], completion: "6页 PPTX 已生成，第3页流程图完整嵌入，备注讲稿齐全。", images: [image("custom-skill-expert", "04.png"), image("custom-skill-expert", "05.png")], prompt: customPrompts[3], promptLabel: "提示词④：生成6页工作汇报" },
      { title: "沉淀策划专家", subtitle: "把听众、证据、行动和资源请求的组织方法保存为专属专家。", instructions: ["复制提示词⑤并发送，创建“工作汇报策划专家”。", "确认专家能区分事实、推断、计划和申请，输出主旨、开场、逐页方案和收尾请求。", "使用同一试点材料试跑，检查150次解决、4周观察、半天支持和3000元申请等数字均有来源。", "保存专家工作说明和本次策划方案。"], completion: "专属专家已创建，策划方案可直接交给工作汇报 Skill。", images: [image("custom-skill-expert", "06.png")], prompt: customPrompts[4], promptLabel: "提示词⑤：创建工作汇报策划专家" },
      { title: "整理并回传项目", subtitle: "把 Skill、图、PPT 和专家方案整理成一套可复核成果。", instructions: ["ZIP 中放入6页 PPTX、订单架构图、两个 Skill 的工作说明和专家策划方案。", "保留模块与连线来源清单，可附页面预览，不放入无关缓存和依赖目录。", "逐一打开成果检查，上传 ZIP、下载复核并正式提交。"], completion: "Skill 综合项目 ZIP 已上传并正式提交。", images: [image("custom-skill-expert", "05.png"), image("custom-skill-expert", "06.png")] },
    ],
    acceptanceItems: ["Archify 与个人 Skill 均可调用", "架构图包含五个核心模块", "汇报为6页16:9可编辑 PPTX", "第3页实际嵌入完整流程图", "数字与计划申请均有素材依据", "备注讲稿和页面预览齐全", "专家方案与两个 Skill 说明已保存", "ZIP 成果完整且不超过 50MB"],
  },
};
