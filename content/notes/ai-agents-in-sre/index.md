---
title: 重构我的 SRE AI 工作流
summary: 从 Memory 里整理 Skill，用 rg 和 Serena 查代码，还有多 Agent 并行、密码管理和手机远程使用的一些体会。
date: 2026-12-13
category: Engineering
tags: [AI Agents, SRE, Tools]
lang: zh
draft: false
---

最近把工作流重新理了一遍，主要针对 SRE 场景。趁着还记得，写一下哪些工具我留了下来，哪些折腾了一圈又换回去了。

## CLI 和多 Agent 并行

BMC、Azure DevOps、Centreon、Kubernetes、Confluence、Azure、AWS，还有平时查 SQL，我现在基本都走 CLI。MCP 目前只留了一个用来搜索的 Exa。

几个 Agent 并行干活以后，我改了一个以前自己用命令行时不太在意的习惯：不再来回切默认环境。

比如用 `oc`，我在 Skill 里要求每次调用都带上 `--context`，涉及命名空间的再带上 `-n`。用 `az` 也一样，查云资源要指定订阅和目标资源，跑 Azure DevOps 命令要指定组织和项目。

这样几个 Agent 可以复用同一份登录配置，谁也不用管别的任务刚才切到了哪个环境。

## Memory 和 Skill

之前用过一阵 mem0 这类“外置大脑”，效果没达到我的预期。兜了一圈，还是觉得 Claude Code 管理 Memory 的方式比较适合我。

偶尔打开一次的项目，Agent 记了什么，我不太在意。每天都要碰的几个项目就不一样了。除了 Spec，我隔段时间还会把 Memory 翻出来看一遍，看看最近又在哪些地方反复写脚本。

数据流追踪就是一类。每次要查的数据不同，沿途要查哪几个系统、从哪里取时间戳、怎么把记录对起来，其实大同小异。这部分跟业务绑得很深，每次都让 Agent 现写一遍，实在没什么必要。

所以我会把这类记录挑出来，和团队一起评估。值得复用的就整理成 Skill，脚本也留下来，跟着项目代码一起提交、一起维护。自动化测试、创建 Problem Investigation 也是这么做的。

我自己用了不止一套 Agent 工具。为了少维护几份重复的东西，我把共用的 Skill 和 Memory 放在 `.agent` 目录里，另外写了一份 Memory Governance，专门约定什么值得记、什么时候更新、哪些过期的内容该删。各个工具再从自己的 `CLAUDE.md`、`AGENTS.md` 等入口引用这份规则。

至于怎么读写 Memory，各家差别还挺大，有的还得外挂模块。我没强求它们用同一套实现。

除了自己写的业务 Skill 和一些 Office Skill，下面这三套是我们试下来觉得不错的。按我的推荐顺序排：

1. [pstack](https://github.com/cursor/plugins/tree/main/harness/pstack)
2. [Matt Pocock 的 Skills](https://github.com/mattpocock/skills)
3. [Ponytail](https://github.com/DietrichGebert/ponytail)

## 代码搜索，还是绕不开 rg

以前常逛技术论坛的，应该还记得 Augment 有一阵子火得离谱。后来用不了了，我最惦记的还是 Augment Search。当时甚至有人单独把搜索服务拎出来，自己搭着用。

为了找个替代品，我花了不少时间试各种增强搜索。大致分三路：按 AST 找代码结构，把代码向量化以后按语义检索，还有一类是借助语言服务查符号定义和引用。

说实话，在我平时查的那些问题上，不少工具连 `rg` 都跑不过，搜出来的结果也未必更准。手里已经有一段报错或者一个配置项的名字，直接搜就完了。

现在日常用得比较多的是 Serena。先说几个我不太满意的地方：大仓库初始化是真的慢，切换语言配置也不够灵活。它自带的 Memory，我到现在也没想好能拿来干什么。

但在 C# 项目里，我很愿意用它。工业软件里 C# 还挺常见，碰到好几个类都有同名方法，用 `rg` 得挨个看上下文。用 Serena 找到定义，再查这个方法的引用，就省事多了。

所以这块挺有点小马过河的意思。换门语言，换个仓库大小，代码更新得勤不勤，是不是 monorepo，结论都可能不一样。反正到现在，我还没找到一个能完全替代当年 Augment Search 的工具。

## 密码放在哪儿，Agent 又能拿到多少

刚开始用 Agent 写东西时，我也用过 `.env`。把文件加到 `.gitignore` 或者本地的 Git exclude 里，再在 `AGENTS.md` 里写一条：不允许读取里面的值，只能由程序通过 dotenv 加载。

后来觉得这里有个挺明显的问题。我给 Agent 的账号明明有权限读这个文件，最后却指望文件旁边的另一份 Markdown 让它别读。

现在我把密码存放和使用分开处理。

个人电脑上，我倾向于用 Windows 凭据管理器搭配 fnox。已经在用 1Password 或 Bitwarden 的，也可以先看看手头的工具能不能满足需求。企业环境下，我用 Azure Key Vault 管理凭据，通过 Microsoft Entra ID 做身份验证。

具体跑任务时，再按需把这次要用的凭据交给相应的进程。这里容易混淆的一点是，进程结束，环境变量跟着消失，并不意味着里面那个 Token 也过期了。长期 Token 还是长期 Token，能读到进程环境的程序也可能看到明文。

所以我给 Agent 单独建账号、分配 Token，日常查询只给读权限。Linux 服务器用 SSH，Windows 用 WinRM，公钥和凭据提前配好。需要提权或者改环境的操作，还是走流水线和审批。

这也省了分发 Skill 时的一桩麻烦。脚本里写的是需要哪项凭据，换台电脑、换个人用，能取到什么由各自的身份和权限决定。

## 在手机上接着用

桌面操作我用 CUA Driver，浏览器自动化用 Ego Lite。手机和电脑之间靠 HAPI Relay 接着聊。

写这个博客时就碰到过一次。人在外面，手机上能看页面预览，能改文案，也能把 GitHub Actions 的流程先搭起来。到了要给 Preview 环境配 Cloudflare Token 这一步，我就先搁下了。

回到电脑前，自己把 Token 填进 GitHub 的 Environment Secrets，再回到原来的对话里说一句“已配置”，接着跑部署。
