# 邱天承（Mark Qiu）

> 邱天承是一名产品工程师，把产品从最初的想法一路做到有人在用：Make Me a Movie、顺路 Shunlu、CocktailSteps 和 Ten Thousand Suns。

我是邱天承，一名产品工程师。我把产品从最初的想法，一路做到有人在用。

- [中文网页](https://markqiu.me/zh/)
- [英文文字版](https://markqiu.me/index.md)
- [邮箱](mailto:mark24680617@gmail.com)
- [LinkedIn](https://www.linkedin.com/in/mark-q-4a1901237/)
- [GitHub](https://github.com/mark24680617)

## 产品

### Make Me a Movie

已上线。一个把文字描述变成完整短片的对话智能体。

一个以对话为核心的视频与音乐 AI 智能体。做片子就该像和 ChatGPT 或 Claude 聊天一样，所以它直接在这两者里面就能用：连接一次，在对话里开口，一段文字描述就变成一部完整的短片——剧本、配音、配乐、成片剪辑——先报价，扣费绝不超过你批准的额度。网站上还有一个用你自己的歌做 MV 的对话智能体，目前在内测。背后是一套智能体编排系统，把一部片子从剧本、选角一路做到成片；还有一个带回退路由的 LLM 网关：某个模型写剧本失败时，自动换到另一家的模型。每个镜头都留下一张凭据，任何人无需登录即可核对。前身为 VeriStudio。

- 黑客松获奖
- 技术栈：Python、FastAPI、Next.js、MCP、Backblaze B2
- 链接：[在线应用](https://makemeamovie.app/)、[Devpost](https://devpost.com/software/veristudio)

### Shunlu 顺路

2026 年 11 月上架 App Store，支持中文和英文。

免费的同路拼车信息板，给本来就要走同一段路的人用。车主发布自己本来就要开的行程，覆盖加州以及往返邻近各州；想同行的人发布要去的地方，也可以几个人合拼一辆 Uber。双方都同意后才交换联系方式，系统只保存模糊位置。已上架 App Store，支持中文和英文。

- 技术栈：Expo、Cloudflare Workers、Supabase
- 标签：iOS 应用
- 链接：[shunlu.app](https://shunlu.app/)

### CocktailSteps

已上线。为 OpenAI Build Week 开发。

拍下你的酒柜，就能得到真正做得出来的鸡尾酒，每一步倒酒都配有短视频演示。视觉模型给出的建议必须先经确认才会进入推荐，而排序、用量和分量计算都保留在确定性的 TypeScript 中，模型不可能编造配方。为 OpenAI Build Week 开发，现已上线。

- 技术栈：Next.js、OpenAI、Supabase、Vercel
- 链接：[cocktailsteps.com](https://cocktailsteps.com/)、[Devpost](https://devpost.com/software/cocktailsteps)

### Ten Thousand Suns

开放参观。曾在联合国展出。

一座沉浸式 3D 虚拟展厅，将 2,000 年前的汉代拓片与自闭症青年艺术家的当代回应并置。22 件作品可通过导览路线或自由漫游逐一观看——曾在联合国展出。

- 技术栈：WebGL
- 标签：展览、3D 展厅、交互
- 链接：[进入展览](https://luqlabs.com/ten_thousand_suns/)

## 工作过的地方

### LUQ LABS

2026 年至今

创始人。产品从头到尾由我负责：架构、开发，直到上架 App Store。

- 为鲁迅文化基金会交付 Lu Xun & Han Pictorial Art——一个双语 WebGL 展览，七个展厅重建了鲁迅拟定二十三年却从未付印的汉画像石图录
- 开发并上线 CitizenReady AI——由 AI 驱动的入籍考试备考工具，包含模拟面试、SM-2 间隔重复和 9 种语言支持
- 开发 Rental Note，一款供房东与租客记录付款、租约与维修的移动应用
- 将 顺路 Shunlu 上架 App Store——免费的中英双语加州同路拼车信息板，Expo 客户端搭配 Cloudflare Workers 与 Supabase 后端
- 负责端到端的产品生命周期：架构、开发、App Store 上架，以及通过 StoreKit 和 S2S 接入应用内购买
- 标签：移动应用、AI 智能体、Expo、StoreKit、S2S、Three.js、WebGL
- 链接：[luqlabs.com](https://luqlabs.com)

### 凤凰卫视美洲台

2026 年至今，兼职

IT 专员，负责 IT、主控室和业务方面的工作。

- 负责美洲台的 IT
- 负责主控室（MCR），也就是监看频道播出信号的地方
- 同时承担业务方面的工作

### 哔哩哔哩

2024 年 6 月至 8 月

后端开发实习生，在上海。用缓存把慢查询减少了 80%，还为运营团队搭建了数据可视化平台。

- 为运营团队搭建内部数据可视化平台，用 Hive 展示来自 MySQL 的数据
- 通过接入泰山缓存，将慢查询减少 80%
- 使用 Kratos 框架，将本地开发环境与 GitLab、TAPD 和 Goland 打通
- 将后端服务部署到 UAT 与预发环境，保证数据一致性
- 标签：Go、MySQL、Redis、Hive、Kratos

### 南橙县社区学院区

2022 年 4 月至 2023 年 6 月

学生设计团队的项目专员，参与学区学生门户的改版设计。

- 参与学区学生门户 Mysite 的改版设计
- 开展用户研究和反馈会议，找出学生使用流程中的痛点
- 以线框图和原型设计参与 MAP Lite 3.0 版本更新

## 还做过

### CitizenReady AI

已上架 App Store

由 AI 驱动的入籍考试备考工具，包含模拟面试、SM-2 间隔重复、9 种语言支持，以及 128 道官方题目的完整题库。

- 标签：AI/ML、9 种语言、SM-2

### Rental Note

已上架 App Store

面向房东与租客的租务记录，简单可靠——付款、租约与维修都集中在一处。

- 标签：移动端、财务、记录

### Find a Job

为黑客松开发

开源的求职申请智能体，每个回答都由它从你简历里读出的事实写成。把关的是 TypeScript 而不是模型：草稿若引用了档案中不存在的事实，或给一个并未原样出现在它自己答案里的短语加了下划线，就会被驳回——只有一轮修正，随后是一条指明哪里出错的拒绝。没有引用的文字以普通样式呈现，不为任何说法担保。为 All Things Agentic 黑客松开发。之后在线应用又加入了对话智能体 Jo：它和你一起起草、修改，引用要过同样的检查，你接受之前什么都不会改。

- 标签：Next.js、TypeScript、Claude、Gemini、Cloud Run
- 链接：[在线应用](https://find-a-job-572064776552.us-west1.run.app/)、[GitHub](https://github.com/mark24680617/find_a_job)

### LineCanary

为黑客松开发

为商用电话线路和替它们接听的语音智能体做的合成式可用性监控：一通按计划拨出的测试电话走完来电者的完整流程，拿回的结构化结果逐条比对运维人员写下的预期，再与这项检查自己的历史做差分——于是被悄悄改动过的语音菜单会以一条点出名字的回归浮现。一项检查 26 小时没有动静就显示为过期，而不是正常。为 CALL-E 黑客松开发，并已合并进 CALL-E 自己的技能登记库。

- 标签：TypeScript、Node.js、CALL-E
- 链接：[样例状态页](https://linecanary-production.up.railway.app/status/dental-ivr)、[CALL-E 登记库](https://github.com/CALLE-AI/awesome-phone-call-agents/tree/main/apps/typescript/linecanary)、[GitHub](https://github.com/mark24680617/linecanary)

### Lu Xun & Han Pictorial Art

客户项目

为鲁迅文化基金会制作的双语 WebGL 展览。七个展厅依照鲁迅用二十三年拟定、却从未付印的汉画像石图录编排——他未曾填满的部分，以只刻有标题的石碑呈现。19 件图录作品串联在一条由滚动驱动的相机路径上，带 AI 配音的导览解说和运行时中英字幕。

- 标签：Three.js、WebGL、双语
- 链接：[进入展览](https://luqlabs.com/luxun_hanhua/)

### LicenseLink

项目

面向音乐剧的版权授权平台，配有 AI 助手，简化版权管理和合同流程。

- 标签：TypeScript、Docker、AI 助手

### WFC — WorkFlow_Customize

在 GitHub 上

本地优先的 CLI 与桌面工具，用于管理 Claude Code 配置——扫描项目设置、保存并应用预设、获取 AI 诊断，全部内容都保留在你自己的机器上。

- 标签：TypeScript、Bun、Tauri
- 链接：[查看仓库](https://github.com/mark24680617/wfc)

### Cue

内测中

用你自己的歌做 MV 的对话智能体。目前只放一张测试卡。

## 学校

### 加州大学尔湾分校

2025

信息学本科。

信息学理学学士 · GPA：3.7

### 哈佛商学院 Foundry

创始人项目

从早期想法走向正式启动。

哈佛商学院面向创始人的 AI 原生项目，帮助一个创业项目从早期想法走向正式启动。

### 惠蒂尔基督教高中

2020

学术十项全能奖牌，学生会成员。

在橙县学术十项全能竞赛中获得经济学铜牌。面向全校发表竞选演讲后当选学生会成员。

## 户外

旅行的时候，我拍风景。20+ 个目的地。不播出的时候，我弹木吉他。

- [摄影相册](https://markqiu.me/gallery.html)
