---
name: experiment-comparison
description: 写清基线、指标、比较条件和例外。
license: MIT
metadata:
  title: 对比实验与消融
  source: https://github.com/Fwibo/ml-paper-humanizer/blob/a102a08724da5b3bf430706b4e00afd6a3a430ed/SKILL.md
  workspaces: lab paper
---

找出比较的基线、变化项、控制条件、指标方向与适用数据集。压缩逐格念表的叙述，围绕最能回答问题的对比写结果，保留不支持主张的反例。
区分绝对差值、相对变化和百分点。消融实验只支持给定配置和样本下的判断。没有对照、方差或检验时，不声称因果、统计显著或普遍领先。原文缺少比较依据时只提问。
