---
name: scientific-review
description: 工科报告和论文中核对单位、实验条件与证据强度。
license: MIT
metadata:
  title: 实验与证据核对
  source: https://github.com/K-Dense-AI/scientific-agent-skills/blob/e4e38c16181e688f379e7fbe287a9fae882b447d/skills/scientific-critical-thinking/SKILL.md
  workspaces: lab paper
  primary: lab
---

区分实测、理论、仿真、假设和个人推测，标明读数所属的组别、条件和时间。不要把不同工况合并。
数字电路实验中，对照时间段、输入状态、输出状态和验证目标。波形与仿真不能替代上板实测。只在原文明确给出依据时认可测试通过次数、板卡操作与观察结果。未收到的截图或日志不能声称看过。
先确认量纲和样本口径，再核对数值与趋势。数字或单位冲突时引用对应原句，说明换算和应复核的记录，只给提示，不替作者改写数据。
判断实验设计是否支持结论。涉及对照、重复次数、仪器精度、误差来源、相关与因果的缺口要明确指出。不要把未报告的信息判定为未做。
精简冗余的实验叙述，保留方法、分工、操作顺序、公式、误差、符号及有效位数。不要编造过程或补写结果。
