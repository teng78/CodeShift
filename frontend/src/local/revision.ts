import type { Change, Options } from '../lab/style'
import type { Variant, Versions } from './types'
import { restore } from './shield'
import { methodAction, scholarship, workflow, type Rule } from './phrasing'
import { arrangements, experiment, narrative } from './contexts'
import { additions, exposition, paperOrder, parallelPredicates } from './exposition'

type Edit = (reason: string, rules: readonly Rule[]) => void

// Only accept a short noun phrase in the object position, and a known action
// at the end of a clause. A modal, negative, or conditional prefix stays put.
const operations: Rule[] = [
  [/(?<=^|[。；！？：，,\s]|本文|本节|本章|本研究|本次研究|本实验|本次实验|笔者|研究者|研究团队|课题组|小组|我们|我|作者|首先|其次|然后|最后|随后|接着|先|再|还|进一步|分别|依次|主要|须|需要|所用方法|调查法|研究法|模拟法|实验法|抽样法|变量法|评估法|比较法|观察法|访谈法|分析法|文献法|二乘法|回归法|回归模型|效应模型|方程模型|预测模型|评价模型|统计模型|问卷调查|实地走访|示波器|万用表|传感器|分析仪|计算机|MATLAB|Python|Excel|Origin)对(?!照|比|应|称|象|于|立|策)((?:(?!进行|开展|采取|如果|是否|通过|采用|利用|针对|以及|之后|以前|完成|包括|存在|没有|不能|可能|未能)[\p{Script=Han}A-Za-z0-9·、-]){2,28}?)进行(了?)(?:(详细|系统|初步|进一步|深入|全面|重点|具体|简要|定量|定性|逐一|综合|对比)的?)?(分析|研究|调查|观察|讨论|探讨|阐述|整理|梳理|归纳|总结|统计|描述|比较|对比|划分|分类|汇总|评估|评价|检验|验证|考察|测量|测定|记录|测试|计算|处理|检测|采集|校准|标定|拟合|模拟|仿真|绘制|设计|优化|改进|检查|调试|采样|说明|介绍|解读|论证|访谈|走访|采访|核对|复核|编码|筛选|整合|排序|推导|预测|估计|估算)(?=[，。,；：！？\s\uE001]|$)/gu, '$3$4$2$1'],
  [/(本文|本研究|本次研究|本节|本章|我们|我|作者|笔者)将对([\p{Script=Han}A-Za-z0-9]{2,22})进行(分析|讨论|说明|介绍|梳理|探讨|对比|比较|验证)(?=[，。；]|$)/gu, '$1将$3$2'],
  [/(?:通过|经过)对((?:(?!进行|能否|是否|存在|由于)[\p{Script=Han}A-Za-z0-9、·]){2,26})(?:的|进行)(分析|比较|对比|观察|统计|梳理|考察|整理|研究|测量|检验)(?:可以|可)(?:明显地?|清晰地?|清楚地?)?(?:发现|看出|看到)[，,]/gu, '$2$1后可见，'],
  [/(^|[。！？；，]\s*|本文|本研究|本章|我们|我)在([\p{Script=Han}A-Za-z0-9]{2,18})的基础(?:之)?上[，,]/gu, '$1基于$2，'],
  [/((?:^|[。；！？])\s*(?:本文|本章|本节|我们|本研究|本实验|我)?)首先(?=(?:用|采用|将|把|对|从|以|说明|介绍|分析|研究|总结|测量|记录|观察|梳理|检查|讨论|采集|连接|计算|设置|调节|选取|收集)[^。；！？]{2,60}[，,](?:然后|再|其次|随后|接着))/gu, '$1先'],
  [/(^|[。；！？]\s*)((?:本文|本章|本节|我们|本研究|本实验|我)?先[^。；！？]{2,60})[，,]然后(?=用|采用|将|把|对|从|以|说明|介绍|分析|研究|总结|测量|记录|观察|梳理|检查|讨论|采集|连接|计算|设置|调节|选取|收集|比较|测试|归纳|校准|标定|调试)/gu, '$1$2，再'],
]

const methods: Rule[] = [
  [methodAction(/(?:通过|采用|利用)(问卷调查|实地调研|实地调查|实地走访|走访|面对面访谈|深度访谈|半结构化访谈|访谈|现场观察|查阅文献|查阅资料|个案分析|线上调查|线上问卷|随机抽样)的(?:方式|形式|方法)[，,]?/u, '对|分析|调查|收集|获取|了解|研究|记录|比较|梳理|考察|整理|发放'), '通过$1'],
  [methodAction(/(采用|利用|运用|使用)(问卷调查法|问卷调查|文献研究法|文献分析法|文献综述法|文献法|访谈法|访谈|深度访谈法|案例分析法|个案研究法|内容分析法|对比分析法|比较研究法|实地调查法|观察法|统计分析法|回归分析法|回归模型|线性回归模型|最小二乘法|随机抽样法|控制变量法|实验法|数值模拟法|定量分析法|定性分析法)[，,]?(?:来)?/u, '对|分析|研究|收集|调查|比较|讨论|考察|统计|估计|检验|验证|测量|探讨|评估|梳理|观察|了解|描述'), '用$2'],
  [methodAction(/(?:利用|采用|使用)(数字万用表|万用表|示波器|双踪示波器|数字示波器|信号发生器|电压表|电流表|温度传感器|游标卡尺|螺旋测微器|秒表|频谱分析仪|分析仪|传感器)[，,]?(?:来)?/u, '对|观察|测量|记录|调节|检测|读取|获得|采集|计算|测试'), '用$1'],
  [/(本次研究|本研究|本文|本章|本节)以([\p{Script=Han}A-Za-z0-9]{2,22})为研究对象[，,](?=用|采用|通过|结合|分析|研究|考察|从|基于)/gu, '$1选取$2作为研究对象，'],
]

const academic: Rule[] = [
  [/(本研究|本次研究|本文|本章|本节)的(主要)?目的(?:是|在于)(?:为了)?(?=分析|探讨|考察|研究|比较|说明|阐明|调查|总结|介绍|揭示|评估|检验|验证|梳理|讨论|描述|了解)/gu, '$1$2旨在'],
  [/(本研究|本次研究|本文|本章|本节)主要旨在/gu, '$1主要'],
  [/(?:从|由)(图|表|式)([ \d.一二三四五六七八九十（）()~-]{1,16})(?:当?中)?(?:可|可以)(?:清楚|清晰|明显|直观)?地?(?:看出|看到|发现|观察到)[，,]/gu, '由$1$2可见，'],
  [/(?:从|由)(上述数据|调查结果|研究结果|统计结果|分析结果|回归结果|访谈记录|对比结果|实验数据|图中|表中|上表|上图)(?:当?中)?(?:可|可以)(?:清楚|清晰|明显|直观)?地?(?:看出|看到|发现|观察到)[，,]/gu, '由$1可见，'],
  [/(在)?被调查的(学生|居民|教师|企业|用户|家庭|大学生|人员)(?:当|之)?中[，,]/gu, '受访$2中，'],
  [/(?<=可能会|可能|会|能够|将会|将|直接|间接|因素|数量|变化|差异|方式|环境|水平|质量|条件|可以)对([\p{Script=Han}A-Za-z0-9]{2,20})产生(了?)影响(?=[。；，\uE001]|$)/gu, '影响$2$1'],
  [/(研究结果|调查结果|统计结果|分析结果|回归结果|研究数据)(?:清晰地|清楚地|直观地)(显示|表明|反映)/gu, '$1$2'],
  [/(研究|调查|分析|实验|统计)(?:所)?得到的(数据|结果|样本|结论)(?=显示|表明|反映|可以|可用于)/gu, '$1$2'],
  [/(本文|本研究|本章|本节)(?:所)?要解决的(主要|核心)?问题(?:在于|是)[：:]?(?=如何|怎样|为什么|哪些|何种|是否)/gu, '$1要解决的$2问题是'],
  [/(本研究|本文|本章|本节)的(?:研究)?内容(主要)?包括(?:如下|以下)([二三四五六两\d]+)(?:个)?方面[：:]/gu, '$1$2包括$3个方面：'],
  [/(随着[^，。；！？]{2,20}的)(?:日益不断|不断地)(发展|增加|提高|完善)/gu, '$1不断$2'],
  [/(呈现出|呈现)(逐渐|缓慢|明显|持续|线性|快速|总体)?(增长|减少|下降|上升|增加|降低|升高|增大|减小)的趋势/gu, '呈$2$3趋势'],
  [/(从[^，。；！？]{1,16}的角度)(?:出发来看|来进行分析|来看)[，,]/gu, '$1看，'],
]

const personal: Rule[] = [
  [/(在)?与([\p{Script=Han}]{2,18})(?:进行|开展)(深入|反复|多次|充分)?(?:的)?(交流|沟通|讨论|交谈)的过程(?:当)?中/gu, '与$2$3$4时'],
  [/(?:在)?(走访|采访|参观|参观了|调查|整理|参加|讨论|记录|查阅|回顾)([\p{Script=Han}]{2,18})的过程(?:当)?中/gu, '$1$2时'],
  [/(这次|本次|此次)(党课|社会实践|课程|学习|走访|讨论|活动|志愿服务|调研|访谈|阅读|实习|调查)(?:活动)?(?:使|让)(我(?:们)?)对([\p{Script=Han}]{2,18})有了(?:更为|更加|更)深刻的认识/gu, '$1$2让$3更清楚地认识到$4'],
  [/(我(?:们)?)对([\p{Script=Han}]{2,20})有了(?:更加|更为|更)深刻的理解(?=[，。；！？]|$)/gu, '$1更理解$2了'],
  [/在(这次|此次|本次)(实践|走访|访谈|调研|课程|讨论|交流|活动|学习)(?:的)?过程当中/gu, '$1$2中'],
  [/(我们|我)(?:所)?采访的([\p{Script=Han}]{2,8})当中/gu, '$1采访的$2中'],
]
const reading: Rule[] = [
  [/^(我(?:们)?)(读|读完|阅读|重读|翻阅)(\uE000)(书稿|原著|初稿|手稿|译本)?的时候(?=[，,])/gu, '$1$2$3$4时'],
  [/在(第[一二三四五六七八九十\d]+次|再次|重新)阅读(\uE000)(?:这本书|这篇文章|这部作品)?的(?:时候|过程中)/gu, '$1读$2时'],
  [/当我读到([^，。！？；\uE001]{1,16})的时候/gu, '我读到$1时'],
  [/(作者|作家)在(\uE000)这(?:本书|篇文章|部作品)(?:当|之)?中/gu, '$1在$2中'],
  [/书中有一个(?:细节|小细节)(?:让我|令我)印象(?:特别|非常|十分)深刻[，：]/gu, '书中有个细节让我印象很深，'],
]
// Reorganize only complete, affirmative sentences. Keep citations attached to
// their clauses, and never turn a premise, contrast or hedge into a finding.
const joinedSteps = /(^|[。！？]\s*)(本文|本章|本节|本研究|我们|我|作者|本实验)(?:先|首先)((?:分析|调查|记录|说明|介绍|归纳|梳理|测量|比较|总结|整理|收集|考察|描述|选取|检查|观察|计算|确定|测定|绘制)[\p{Script=Han}、]{2,32})。\2(随后|接着|然后|再|最后|其次)((?:分析|研究|记录|说明|调查|讨论|介绍|归纳|梳理|测量|比较|总结|整理|收集|考察|描述|检查|观察|计算|确定|测定|绘制)[\p{Script=Han}、]{2,32})(?=。|$)/gu
const restructure: Rule[] = [
  [/(^|[。！？]\s*)(本文|本研究|本章|本次研究|我们|研究团队)用([\p{Script=Han}]{2,12}(?:法|模型))(分析|调查|比较|考察|评估|研究|统计|检验|测量|探讨|验证|估计)了([\p{Script=Han}、]{2,28})(?=。|$)/gu, '$1$4$5时，$2采用了$3'],
  [/(^|[。！？]\s*)(本文|本研究|本次研究|本章|本节|本实验|本次实验|我们)((?:用|采用|通过|分析|观察|测量|调查|统计|比较|计算|整理|选取|对比|考察|基于|将|记录|测试|收集|检验)[^。；！？\uE000\uE001]{10,140})[，,]((?:研究结果|统计结果|结果|分析结果|调查结果|实验结果|测量结果|数据)(?:表明|显示|反映)[，,])/gu, '$1$2$3。$4'],
  [/(^|[。！？]\s*)(本文|本研究|本次研究|本章|本节|本实验|本次实验|我们|小组)(?:是)?为了((?:了解|研究|考察|分析|调查|比较|探讨|观察|记录|测量|检验|评估|验证)[\p{Script=Han}、]{2,28})[，,](?=采用|开展|组织|记录|分析|通过|用|对|选取|设计|收集|设置|选用|测量|进行了)/gu, '$1为$3，$2'],
  [/(^|[。！？]\s*)(本文|本研究|本次研究|本章|本节)选取([\p{Script=Han}、]{2,24})作为研究对象，(?=用|采用|分析|比较|考察|调查|基于|通过|从|研究|结合)/gu, '$1以$3为研究对象，$2'],
  [/(^|[。！？]\s*)在([\p{Script=Han}]{2,18})的过程中，(我(?:们)?)(?=发现|认识到|注意到|看到|听到|意识到|观察到)/gu, '$1$3在$2时'],
  [/(^|[。！？]\s*)(我(?:们)?)在(这次|本次|此次)(学习|交流|活动|讨论|走访|实践|访谈|调研|社会实践)(?:中|时)(?=发现|看到|注意到|认识到|听到|意识到|观察到)/gu, '$1$3$4中，$2'],
]
const caution = /假如|如果|若|除非|只有|只要|即使|虽然|即便|尽管|由于|因此|从而|否则|但是|然而|并非|也许|可能|或许|不能|不应|并不|没有|未能|尚未|不足以|无法|未必|^\s*为避免/u
const keepScope = /(?:不得|禁止|切勿|严禁|务必|未必|并未|尚未|未能|从未|不宜|不应|不必|不再|不允许|没有|不可|不能|未达到|未发现|未采用|不采用|未使用|不使用|无需|无须|如果|除非|前提是|仅当|只有|即使|否则|^\s*若)/u
const markers = (s: string) => s.match(/[\uE000\uE001]|[A-Za-z0-9]+|[+%±≤≥=℃Ω°]|[不未无否没仅]|至少|至多|超过|也许|或许|可能|似乎|大约|大致|我将|我认为|我们|我(?!们)/gu)?.join('|')

function applyLevel(base: Variant, options: Options, deep: boolean): Variant {
  const reasons = new Set(base.reasons)
  let after = base.after.replace(/[^。！？\n]+[。！？]?/gu, (sentence) => {
    if (sentence.length > 1200 || keepScope.test(sentence) || !/[\u3400-\u9fff]/u.test(sentence)) return sentence
    const indent = sentence.match(/^\s*/u)![0]
    let current = sentence.slice(indent.length)
    const edit: Edit = (reason, rules) => {
      for (const [rule, replacement] of rules) {
        const next = current.replace(rule, replacement)
        if (next === current || !next.trim() || markers(current) !== markers(next)) continue
        current = next
        reasons.add(reason)
      }
    }
    if (deep) {
      if (!caution.test(sentence) && !/[\uE000\uE001]/u.test(sentence)) {
        if (options.paper) {
          edit('调整研究语序', paperOrder)
          const balanced = parallelPredicates(current)
          if (balanced !== current) reasons.add('整理并列结构')
          current = balanced
        }
        edit('调整叙述顺序', arrangements)
        edit('重组句子', restructure)
      }
    } else {
      edit('梳理过程', workflow)
      if (!options.course) edit('实验步骤', experiment)
      if (options.paper) {
        if (options.filler) edit('精简重复衔接', additions)
        edit('梳理论述', exposition)
        edit('研究表述', scholarship)
        edit('研究表述', academic)
      }
      if (options.course && !options.paper) {
        edit('叙述视角', narrative)
        edit('叙述视角', personal)
        if (options.course === 'reading') edit('阅读细节', reading)
      }
      edit('研究方法', methods)
      edit('动作与顺序', operations)
    }
    return indent + current
  })
  if (deep && after.includes('。')) {
    const joined = after.replace(joinedSteps, (whole, prefix: string, subject: string, first: string, then: string, last: string) =>
      (caution.test(whole) || keepScope.test(whole)) ? whole : prefix + subject + '先' + first + '，' + then + last)
    if (joined !== after) reasons.add('合并同主语步骤')
    after = joined
  }
  return { after, reasons: [...reasons] }
}

export function withVersions(change: Change, masked: string, spans: string[], options: Options, glyphs?: Set<string>): Change {
  if (!options.local || !options.concise || change.insight?.kind === 'conflict' || !masked.trim()) return change
  const light = { after: masked, reasons: change.reasons }
  const standard = applyLevel(light, options, false)
  const deep = applyLevel(standard, options, true)
  if (light.after === standard.after && standard.after === deep.after) return change
  const expand = ({ after, reasons }: Variant) => ({ after: restore(after, spans), reasons })
  const versions: Versions = { light: expand(light), standard: expand(standard), deep: expand(deep) }
  const selected = versions[options.local.level]
  if (glyphs) {
    const usable = (version: Variant) => version.after.length <= change.before.length &&
      [...version.after].every(c => /\s/u.test(c) || glyphs.has(c))
    if (usable(selected)) return Object.assign(change, selected)
    if (options.local.level === 'deep' && usable(versions.standard)) Object.assign(change, versions.standard)
    change.notes.push('原 PDF 字形或行宽有限，已保留能安全排入的版本。')
    return change
  }
  return Object.assign(change, selected, { versions })
}
