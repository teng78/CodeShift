---
name: lean-comments
description: 只整理注释，留下约束、例外和实现原因。
license: MIT
metadata:
  title: 注释减噪
  source: https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/skills/lean-comments/SKILL.md
  workspaces: code
---

审阅普通源码注释。读者能从下一行直接看出的动作可建议精简。优先保留条件、假设、兼容原因、已知陷阱与性能取舍，理由必须能在给定片段找到依据。
若注释与实现冲突，指出冲突并请作者判断，不能臆测意图。许可证、文档字符串、生成标记、编译与工具指令、待办编号保持原样。只提议改动注释中的文字，保留原有注释符、缩进和换行。纯删除需求写入提醒。
