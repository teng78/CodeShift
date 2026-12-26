import type { Rule } from './phrasing'

// Only remove an additive opener when the sentence retains the same link.
// "同时" can be temporal and "然而" can signal a real contrast.
export const additions: Rule[] = [
  [/^(?:此外|除此之外|另外)[，,]\s*(?=[\p{Script=Han}A-Za-z0-9-]{1,18}?(?:还|也)(?:能够|可以|可为|需要|需|应|有助于|被|为|会|提供|帮助|发现|表明|提出|建议|要求|指出|说明|引入|涉及|包括|认为|显示|观察|采用|开展|具有|有着))/gu, ''],
]

const activity = /使用|利用|采用|阅读|撰写|编写|修改|分析|处理|收集|整理|查阅|设计|选择|检索|完成|编制|填写|编辑|生成|制定|实施|引入|评估|开展|参与|操作|学习|提交/u
const actor = /(?:部分|一些|多数|许多|个别|受访|实验组|对照组)?(?:研究者|研究人员|研究团队|研究生|学生|教师|老师|受访者|使用者|用户|作者|读者|参与者|管理者|工作人员|被试|设计者|开发者|实验人员|调查对象|学习者)们?/u
const task = /(?:(?!是否|能否|如果|应当|可能|之前|之后|以前|以后|的过程|的时候|时的|时应|时需|时可|时会|时要|时所|时就|时，)[\p{Script=Han}A-Za-z0-9-]){1,22}?/u
const object = /(?:(?!进行|开展|是否|能否|如果|但是|通过|可能|因而|或者|采用|利用|应当|以及|导致|得到|需要|包括|预计|假设)[\p{Script=Han}A-Za-z0-9-]){2,36}?/u
const action = /分析|研究|观察|比较|对比|检验|统计|计算|评估|梳理|核对|归纳|考察|讨论|整理|调查|访谈|测量|编码|分类|归类|预处理|考核|筛选|审查|检查|修改|补充|简化|优化|收集|验证|评价|测试/u
const verb = '(' + action.source + ')'
const timeClause = '((?:' + activity.source + ')' + task.source + ')'
const toolName = /(?:(?:(?!可能|尚未|不|未|没有|只有|通过|随着|需要|采用|虽然|如果|使用|借助|发现|已有|当前|目前|可以|认为|希望|应当|已经|依靠|用于|在|有了|实验证明|与|以及|由|对|为|是|将|能否|如何|研究表明)[\p{Script=Han}A-Za-z0-9-]){0,15}(?:模型|工具|方法|技术|系统|软件|算法|平台|设备|方案|服务|机制|策略|框架|程序)|[A-Za-z][A-Za-z0-9-]{1,15})/u
const field = /(?:(?!中的|方面的|是否|如何|之后|可能|需要|进行)[\p{Script=Han}、]){2,16}/u

export const exposition: Rule[] = [
  [new RegExp('在' + timeClause + '的?过程(?:当)?中(?=[，,。；]|可以|能够|应|需要|可能|遇到|面临|提出|提到|出现|发现|保持|通常|往往|常常)', 'gu'), '在$1时'],
  // A time clause can also be nested in an object ("鼓励学生在…时…").
  // In that case leave 在 where it is, so the verb still has a clear object.
  [new RegExp('(^|[，,；：]|^\\d{1,2}[.、]\\s*)(' + actor.source + ')在' + timeClause + '时(?=[，,]|应|需|能|可|面临|发现|遇到|保持|必须|往往|通常|常常|容易|可能|会|注意|选择|要|遵循|提出|使用|存在|有|提交|仍)', 'gu'), '$1$2$3时'],
  [new RegExp('(^|[，,；]|本文|本研究|研究团队|我们)对(?!照|比|象|应)(' + object.source + ')进行(了?)' + verb + '(?:和|与|并)' + verb + '(?=[，,。；]|$)', 'gu'), '$1$4并$5$3$2'],
  [new RegExp('通过对(?!照|比|象|应)(' + object.source + ')进行' + verb + '(?:和|与|并)' + verb + '(?=[，,])', 'gu'), '通过$2并$3$1'],
  [new RegExp('通过对(?!照|比|象|应)(' + object.source + ')进行(系统|深入|全面|定量|定性|综合|初步|详细|逐一)?的?' + verb + '(?=[，,])', 'gu'), '通过$2$3$1'],
  [new RegExp('(^|[，,；])(' + toolName.source + ')在(' + field.source + ')中得到了广泛(?:的)?应用(?=[。；，,]|$)', 'gu'), '$1$2已广泛用于$3'],
  [/(?:受到|获得)了广泛的?关注(?=[。，；,]|$)/gu, '广受关注'],
  [/大量的(?=时间|精力|数据|样本|研究|资料|文献|信息|文本|语料|证据|参考资料|工作|资源|人力)/gu, '大量'],
  [/(本研究|本次研究|本文|本章|本节)的目标是(?=探讨|分析|比较|研究|评估|验证|检验|考察|了解|识别|揭示|说明|解释|探究)/gu, '$1旨在'],
  [/(从而|进而|这|也|并|还|，)使得(?=[\p{Script=Han}A-Za-z])/gu, '$1使'],
  [/(可以|能够|还|也|将|并)对([\p{Script=Han}A-Za-z0-9]{2,16})进行(了?)(简化|补充|修改|筛选|校正|审查|修正|检测|评估|验证|分类|比较|审核)(?=[。；，,]|$)/gu, '$1$4$3$2'],
  [/(有助于|可以|能够|可|还|需要|帮助)([\p{Script=Han}]{0,6})进行(语言|文字|文稿|文本)(润色|修改|校对|编辑)(?=[，,。；]|$)/gu, '$1$2$4$3'],
  [/(尤其是|特别是|例如|比如)[，,]在([\p{Script=Han}]{2,14})(?:这一|这个)方面[，,]/gu, '$1在$2方面，'],
  [/(^|[，；])(这|该|上述|此)(一)?(工具|方法|模型|技术|模式|功能)的使用(可以|能够|有助于)(?=提高|帮助|增加|降低|减少|支持|节约|改善|提升|促进|避免)/gu, '$1使用$2$3$4$5'],
]

const subject = '(本文|本章|本节|本次研究|本研究|我们|调查组|实验组|对照组|' + actor.source + ')'
const tool = '(' + toolName.source + ')'
const domain = '(' + field.source + ')'

// Only move complete constituents. Do not pull a subject out of an attributed,
// conditional or quoted statement, or turn a research aim into a finding.
export const paperOrder: Rule[] = [
  [new RegExp('^通过((?:分析|比较|梳理|归纳|调查|评估|整理|查阅|识别|使用|统计|测量|观察|编码|选择|访谈|考察|筛选|构建|文献|案例|实验|问卷|实地)[\\p{Script=Han}、]{2,23})[，,]' + subject + '(可以|能够|可|能|将)?(?=分析|探讨|发现|提出|观察|评估|确认|得出|确定|提取|给出|揭示|识别|比较|判断|提供|讨论|说明|了解|检验|总结|获得|看出|看到|掌握|研究|为)', 'gu'), '$2通过$1，$3'],
  [new RegExp('^在' + timeClause + '时[，,]' + subject + '(?=通常|一般|往往|常常|需要|可以|应当|应|会|能够|发现|注意到|使用|选择|利用|面临)', 'gu'), '$2$1时'],
  [new RegExp('^在' + domain + '(中|方面)[，,]' + tool + '(?=可以|能够|表现|具有|有助于|主要|常|通常|可用|已经|已被|发挥|提供)', 'gu'), '$3在$1$2'],
  [new RegExp('^' + tool + '在' + domain + '中的应用(?=有助于|引起|引发|带来|为|也|既|使|对|能够|可以|会)', 'gu'), '将$1用于$2，'],
  [new RegExp('^随着' + tool + '在' + domain + '中的广泛应用(?=[，,])', 'gu'), '随着$1广泛用于$2'],
  [/^(本研究|本文|研究团队|我们)通过([\p{Script=Han}、]{3,24})[，,]旨在(?=研究|解决|比较|探讨|讨论|评估|分析|揭示|了解|解释|考察|检验|探索)/gu, '$1旨在通过$2'],
]

// 不仅 is a paired conjunction here, never a negative. Require two parallel
// predicates with matching aspect and no qualifications between them.
const pairVerb = /(?:增加|降低|减少|节省|节约|改变|提升|提高|改善|促进|增强|拓展|扩大|保护|提供|解释|说明|涵盖|概括|总结|分析|比较|验证|纠正|改进|优化|简化|缩短|延长|带来|包括|加快|丰富|推动|解决|保留|反映|展示|揭示|支持)了[\p{Script=Han}、]{2,23}/u
const balanced = new RegExp('^([\\p{Script=Han}A-Za-z0-9-]{1,18})不仅(' + pairVerb.source + ')[，,](?:还|也)(' + pairVerb.source + ')(?=。?$)', 'u')
export function parallelPredicates(text: string) {
  if (/[不未无否没仅]|或许|似乎|至少|至多|可能|也许|应当|需要|能够|大约|必须/u.test(text.replace('不仅', ''))) return text
  return text.replace(balanced, '$1既$2，也$3')
}
