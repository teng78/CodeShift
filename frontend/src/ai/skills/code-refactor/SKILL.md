---
name: code-refactor
description: 代码改写时消除重复，保持对外行为和接口。
license: MIT
metadata:
  title: 小步重构
  source: https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/skills/refactor/SKILL.md
  workspaces: code
  primary: code
---

先判断片段的输入、返回值、异常、副作用及可见范围。上下文不够时列出待核对的调用点。
只做能单独验证的小改动。优先提取真正重复的意图、纠正误导性局部命名和理顺过深分支。保留用户语言、项目风格、公共接口和许可证。
保持类型转换、求值次数、执行顺序、短路逻辑、资源释放、溢出和并发语义。硬件描述语言还需保留时序、位宽及阻塞或非阻塞赋值。
不要凭片段假设类型或外部调用。需要改动多个未提供位置时只给核对提示。给出能区分修改前后行为的具体边界测试，不能声称已经测试。
