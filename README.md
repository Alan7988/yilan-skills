# Yilan Skills — Yilan OS 开源多 AI 协作技能包

一套面向 **Codex / Claude Code / Antigravity / Cursor** 等 Agent 客户端的开源 Skill 合集，解决「跨 AI 记忆断层」「装了很多 Skill 互相打架」「开工前不知道费不费 Token」三个高频痛点。

---

## 包含的 3 个 Skill

| Skill | 作用 | 核心亮点 |
|---|---|---|
| [`obsidian-memory-import`](skills/obsidian-memory-import/SKILL.md) | **跨 AI 记忆导入 Obsidian** | 把 ChatGPT / Codex / Claude / Gemini 等聊天或导出文件提炼、去重、自动脱敏后增量写入 Obsidian，并维护双链与跨 AI 共享记忆（自带 Python 原子写入助手与单测）。 |
| [`skill-router`](skills/skill-router/SKILL.md) | **中文多 Skill 自动匹配路由** | 解决中文需求与英文 Skill 名对不上、同类 Skill 重叠打架的问题；支持热库 + 冷库（`skills-cold`）按需匹配及自定义正则规则。 |
| [`token-budget`](skills/token-budget/SKILL.md) | **省 Token 总控（预算 + 换模型提示 + 智能续接）** | 0 Token 探测当前模型与上下文体量（支持 Codex / Claude Code / Antigravity）：① 档位不匹配时主动提醒降档/升档；② 自动判断原地继续还是用 ≤15 行短交接卡新开会话（替代费额度的 `/compact`）；③ 按真实计费口径预估消耗。 |

---

## 快速安装

### 方式 1：使用 `skills` CLI 一键安装（推荐）

```bash
npx skills add Alan7988/yilan-skills
```

### 方式 2：克隆仓库 + 一键脚本

```bash
git clone https://github.com/Alan7988/yilan-skills.git
cd yilan-skills
```

- **Windows（PowerShell）**：
  ```powershell
  # 安装到 Codex（默认）
  powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Target codex

  # 安装到 Claude Code / Antigravity / 指定工作区项目
  powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Target claude
  powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Target antigravity
  powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Target project -ProjectDir "D:\你的项目目录"
  ```

- **macOS / Linux**：
  ```bash
  chmod +x install-macos.sh
  ./install-macos.sh codex          # 或 claude / antigravity
  ./install-macos.sh project /path/to/your/workspace
  ```

### 方式 3：手动复制

将 `skills/` 下需要的文件夹直接复制到你的 AI 客户端 Skill 目录即可（例如 `~/.codex/skills/`、`~/.claude/skills/` 或项目内的 `.agents/skills/`）。

---

## 怎么用（对话示例）

安装完成后，在任意新对话中直接用自然语言触发：

- **导入记忆到 Obsidian**
  > 把这次聊天里值得保留的决定和进度导入我的 Obsidian 记忆库。
- **自动匹配最合适的 Skill**
  > 帮我把官网页面重做一下，别太像 AI 模板。（`skill-router` 会按你本机已装 Skill 自动选出最贴合的一个主技能）
- **省 Token、换模型提示与智能续接**
  > 先帮我估一下这个重构任务费不费 Token，现在要不要切模型或用短交接卡开个新会话（别用 `/compact`）？

### 可选进阶配置
- **`skill-router` 自定义别名**：在 `skills/skill-router/scripts/` 下新建 `custom-rules.json`（格式 `{"my-skill": "关键词1|关键词2"}`），即可扩展你自己的中文触发词，且不会被 Git 覆盖。
- **`token-budget` 自定义额度文件**：设置环境变量 `TOKEN_BUDGET_QUOTA_FILE` 指向你自己的额度 JSON，即可在预估时按原口径附注当前余量。

---

## 运行环境要求
- 三个 Skill 的纯 Markdown 规则**无任何依赖**，所有支持 Agent Skills 的客户端均可直接使用；
- 可选本地脚本需要：Node.js 18+（`skill-router`、`token-budget`）、Python 3.9+（`obsidian-memory-import` 的批量写入助手）。

## License
[MIT](LICENSE)
