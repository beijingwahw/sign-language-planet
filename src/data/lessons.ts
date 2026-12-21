import type { HandMotion, HandShape } from '../types/coach'

export type LessonCategory = '日常问候' | '基础手形' | '数字与表达'
export type LessonTheme = 'mint' | 'peach' | 'lavender' | 'sunny'

export interface LessonStep {
  title: string
  description: string
}

export interface LessonMistake {
  wrong: string
  correction: string
}

export interface LessonQuiz {
  question: string
  options: [string, string, string]
  correctIndex: 0 | 1 | 2
  explanation: string
}

export interface Lesson {
  id: string
  title: string
  subtitle: string
  category: LessonCategory
  duration: number
  level: '入门' | '基础'
  shape: HandShape
  shapeLabel: string
  motion?: HandMotion
  theme: LessonTheme
  description: string
  scenario: string
  mistakes: LessonMistake[]
  quiz: LessonQuiz
  reference?: {
    label: string
    url: string
  }
  steps: LessonStep[]
  tip: string
  keywords: string[]
}

export const LESSONS: Lesson[] = [
  {
    id: 'hello',
    title: '你好',
    subtitle: '从一个友好的挥手开始',
    category: '日常问候',
    duration: 3,
    level: '入门',
    shape: 'open',
    shapeLabel: '张开手掌',
    motion: 'wave',
    theme: 'mint',
    description: '用自然、友好的挥手传递问候。保持手掌舒展，再配合微笑和目光交流。',
    scenario: '见到朋友、邻居或新认识的同学时，用自然的挥手表达“你好”。远距离打招呼时，清晰的表情和动作同样重要。',
    mistakes: [
      { wrong: '整个手臂大幅、快速摆动，动作显得急促。', correction: '以手腕为主，左右轻摆两至三次，保持自然节奏。' },
      { wrong: '五指用力后掰，手部僵硬。', correction: '五指自然伸直、微微分开，配合放松的表情和目光。' },
    ],
    quiz: {
      question: '向别人挥手问候时，哪种做法更合适？',
      options: ['五指自然伸直，掌心朝向对方，轻轻挥手', '手臂大幅快速摆动，手指用力绷紧', '只快速摆动手指，不用注意表情和目光'],
      correctIndex: 0,
      explanation: '自然的张掌、适度挥腕和友好的表情共同构成清晰的问候，不需要用力或追求大幅度。',
    },
    steps: [
      { title: '抬起手臂', description: '选择自然的一侧抬手，手掌朝向对方，肩膀保持放松。' },
      { title: '舒展手掌', description: '五指自然伸直并微微分开，不需要用力绷紧手指。' },
      { title: '轻轻挥手', description: '以手腕为主，左右来回挥动两至三次，动作自然轻柔。' },
    ],
    tip: '问候也包含表情与目光。挥手不必过快，让对方看清你的动作。',
    keywords: ['问候', '打招呼', '挥手', 'hi'],
  },
  {
    id: 'good',
    title: '你真棒',
    subtitle: '竖起拇指，送出真诚鼓励',
    category: '日常问候',
    duration: 3,
    level: '入门',
    shape: 'thumbs-up',
    shapeLabel: '竖起大拇指',
    theme: 'peach',
    description: '用竖起大拇指的手形表达赞许与鼓励，是容易上手的日常沟通手势。',
    scenario: '同学完成一项任务、朋友取得进步，或你想肯定对方的努力时，用竖起拇指表达赞许和鼓励。',
    mistakes: [
      { wrong: '拇指竖起时，其余四指也全部伸开。', correction: '其余四指自然握拢，只把拇指清晰地向上伸出。' },
      { wrong: '只关注手形，忽略对方是否理解你的心意。', correction: '面向对方，配合点头和微笑，让鼓励更真诚明确。' },
    ],
    quiz: {
      question: '表达“你真棒”时，正确的手形是什么？',
      options: ['四指自然握拢，拇指向上伸直', '五指全部伸开，掌心向下', '只伸出食指，拇指藏在掌心'],
      correctIndex: 0,
      explanation: '竖起大拇指时，其余四指自然握拢。清晰的手形加上真诚的表情，能更好地传达鼓励。',
    },
    steps: [
      { title: '放松手部', description: '将手放在胸前或身前舒适的位置，掌心朝向自己。' },
      { title: '握拳伸拇指', description: '其余四指自然握拢，拇指伸直并向上竖起。' },
      { title: '配合表情', description: '面向对方，配合点头和微笑，清晰传达你的鼓励。' },
    ],
    tip: '拇指朝上，其余手指不要散开。手形清晰比用力更重要。',
    keywords: ['赞', '表扬', '鼓励', '拇指', '很好'],
  },
  {
    id: 'palm',
    title: '张开手掌',
    subtitle: '认识手语中最常用的手形',
    category: '基础手形',
    duration: 4,
    level: '基础',
    shape: 'open',
    shapeLabel: '五指伸展',
    theme: 'lavender',
    description: '从放松、清晰的张掌手形开始，建立手指控制与空间位置感。',
    scenario: '张掌是许多手语动作的基础，也常用于日常示意。先在胸前练清楚手形，再把它应用到问候和其他表达中。',
    mistakes: [
      { wrong: '手指过度向后掰，手腕和指关节紧绷。', correction: '保持自然伸展，掌心完整露出，手腕放松即可。' },
      { wrong: '手指相互遮挡，掌心没有完全展示出来。', correction: '让五指适度分开，调整掌心方向，使手形清楚可见。' },
    ],
    quiz: {
      question: '练习张开手掌时，哪种状态是正确的？',
      options: ['手指尽量向后掰，越用力越好', '手指全部紧贴，掌心朝向地面', '五指自然伸展，掌心完整露出，手腕放松'],
      correctIndex: 2,
      explanation: '张掌的关键是自然、清晰和放松，不是用力后掰。完整的手掌与清楚的手指更有利于表达。',
    },
    steps: [
      { title: '找到位置', description: '将手抬到胸前，掌心朝前，保持手腕和手臂放松。' },
      { title: '伸展五指', description: '五根手指自然伸直，手指之间留出适度空隙。' },
      { title: '保持稳定', description: '掌心保持朝向镜头，轻轻呼吸，稳定保持两秒。' },
    ],
    tip: '不要过度后掰手指。自然伸直、掌心完整露出即可。',
    keywords: ['手掌', '基础', '停止', '五指'],
  },
  {
    id: 'fist',
    title: '握紧拳头',
    subtitle: '练习手指的收拢与控制',
    category: '基础手形',
    duration: 4,
    level: '基础',
    shape: 'fist',
    shapeLabel: '四指握拢',
    theme: 'sunny',
    description: '通过张掌与握拳的转换，感受手指的伸展和收拢，为更多手形打基础。',
    scenario: '握拳是常见的基础手形。通过张掌与握拳交替练习，可以提升手指控制力，为后续更复杂的动作做准备。',
    mistakes: [
      { wrong: '握得过紧，指关节和手腕感到不适。', correction: '轻轻握拢即可，保持关节舒适，不需要用力挤压。' },
      { wrong: '拇指僵硬地伸直，影响整体手形。', correction: '让拇指自然搭在手指外侧，保持放松和协调。' },
    ],
    quiz: {
      question: '练习握拳时，拇指应该怎样放置？',
      options: ['用力压在指关节上', '自然搭在手指外侧，保持放松', '必须向侧面完全伸直'],
      correctIndex: 1,
      explanation: '握拳不需要紧绷。四指自然收拢、拇指自然搭在外侧，能保持清晰而舒适的手形。',
    },
    steps: [
      { title: '先张开手掌', description: '从舒展的手掌开始，掌心朝向自己或镜头。' },
      { title: '逐指收拢', description: '将食指、中指、无名指和小指自然弯向掌心。' },
      { title: '轻握定型', description: '拇指自然搭在手指外侧，轻握而不紧绷。' },
    ],
    tip: '练习时保持手腕舒适，不要用力压迫指关节。',
    keywords: ['握拳', '拳头', '基础', '收拢'],
  },
  {
    id: 'one',
    title: '数字 1',
    subtitle: '伸出食指，清晰表达数量',
    category: '数字与表达',
    duration: 3,
    level: '入门',
    shape: 'point',
    shapeLabel: '伸出食指',
    theme: 'mint',
    description: '学习常见的数字一手形，用一根伸直的食指清晰表达数量。',
    scenario: '表达一个物品、一个人或一项数量时，可以用本课的数字一手形。实际交流时还要结合语境和对方反馈。',
    mistakes: [
      { wrong: '食指伸直了，但其他手指也随意散开。', correction: '只伸出食指，其余手指自然弯曲并收拢。' },
      { wrong: '手形被拇指或其他手指遮挡。', correction: '调整手部位置，让伸直的食指清楚地展示给对方。' },
    ],
    quiz: {
      question: '本课的数字 1 手形应该怎样做？',
      options: ['拇指和食指同时伸直', '五指自然伸开', '食指伸直，其余手指自然弯曲收拢'],
      correctIndex: 2,
      explanation: '数字一用一根伸直的食指表达。其余手指自然收拢，能让数量表达更清晰。',
    },
    steps: [
      { title: '掌心朝向自己', description: '将手放在身前，手指放松，找到舒适的位置。' },
      { title: '伸出食指', description: '食指伸直，其余手指自然弯曲并收拢。' },
      { title: '清晰展示', description: '保持手形稳定，避免食指被拇指或其他手指遮挡。' },
    ],
    tip: '不同地区的数字手语可能存在差异，请以当地通用手语为准。',
    keywords: ['一', '1', '数字', '食指', '数量'],
  },
  {
    id: 'two',
    title: '数字 2',
    subtitle: '用食指与中指组成双指手形',
    category: '数字与表达',
    duration: 3,
    level: '入门',
    shape: 'victory',
    shapeLabel: '伸出双指',
    theme: 'peach',
    description: '伸出食指和中指，练习常见数字二手形，也让手指更灵活。',
    scenario: '表达两个物品、两个人或第二项内容时，可以使用本课的数字二手形。保持两根手指都清晰可见。',
    mistakes: [
      { wrong: '食指与中指紧紧并拢，难以看清是两根手指。', correction: '让双指自然分开，同时保持其余手指弯曲。' },
      { wrong: '无名指和小指也跟着伸开。', correction: '只伸出食指和中指，其他手指自然收拢。' },
    ],
    quiz: {
      question: '怎样展示数字 2 的手形更清晰？',
      options: ['食指和中指伸直并自然分开，其余手指收拢', '拇指和食指伸直并紧贴', '五指全部伸开，手腕用力后仰'],
      correctIndex: 0,
      explanation: '伸直并适度分开的食指和中指最容易辨认。其余手指自然弯曲，手形就不会混淆。',
    },
    steps: [
      { title: '放松手掌', description: '将手放在胸前，掌心朝向自己或镜头。' },
      { title: '伸出双指', description: '食指和中指伸直并自然分开，其余手指弯曲。' },
      { title: '保持间距', description: '让两根手指都清晰可见，手腕放松并保持稳定。' },
    ],
    tip: '双指不要紧紧并拢，也不要让弯曲的手指挡住伸直的手指。',
    keywords: ['二', '2', '数字', '双指', '胜利'],
  },
  {
    id: 'three',
    title: '数字 3',
    subtitle: '练习三指伸展的协调控制',
    category: '数字与表达',
    duration: 4,
    level: '基础',
    shape: 'three',
    shapeLabel: '伸出三指',
    theme: 'lavender',
    description: '练习食指、中指和无名指共同伸展的常见三指手形，提升手指协调性。',
    scenario: '本课用常见的三指手形练习数量表达和手指协调。不同地区的数字手语可能不同，实际使用时以当地习惯为准。',
    mistakes: [
      { wrong: '把小指也伸出来，变成四指伸展。', correction: '伸出食指、中指和无名指，小指与拇指自然收拢。' },
      { wrong: '为了伸直手指而绷紧手腕。', correction: '保持手腕放松，让三根手指自然、清楚地伸展。' },
    ],
    quiz: {
      question: '本课的数字 3 手形使用哪三根手指？',
      options: ['拇指、食指和中指', '食指、中指和无名指', '中指、无名指和小指'],
      correctIndex: 1,
      explanation: '本课伸直食指、中指和无名指，小指与拇指自然收拢。其他地区的数字表达可能采用不同手形。',
    },
    steps: [
      { title: '准备手形', description: '手掌放松，掌心朝向自己或镜头。' },
      { title: '伸出三指', description: '食指、中指和无名指伸直，小指与拇指自然收拢。' },
      { title: '检查手形', description: '确保三根手指清晰可见，保持舒适并稳定展示。' },
    ],
    tip: '本课采用国际常见三指手形，不代表所有地区的数字手语表达。',
    keywords: ['三', '3', '数字', '三指', '数量'],
  },
  {
    id: 'love',
    title: '我爱你',
    subtitle: '用手形传递温暖与爱意',
    category: '数字与表达',
    duration: 5,
    level: '基础',
    shape: 'love',
    shapeLabel: '拇指、食指与小指伸展',
    theme: 'peach',
    description: '学习广受欢迎的“我爱你”手形，将拇指、食指和小指自然地伸展开。',
    scenario: '向家人、朋友或关心的人表达爱意和支持时，可以使用这个广受欢迎的手形。真诚的表情会让表达更温暖。',
    mistakes: [
      { wrong: '只伸出食指和小指，忘记伸出拇指。', correction: '同时伸出拇指、食指和小指，保持手形完整。' },
      { wrong: '中指和无名指也展开，导致含义不清。', correction: '将中指和无名指自然弯曲收拢，再清晰展示。' },
    ],
    quiz: {
      question: '“我爱你”手形最关键的特征是什么？',
      options: ['只伸出食指和中指', '五指全部伸开，拇指收拢', '拇指、食指和小指伸展，中指和无名指弯曲'],
      correctIndex: 2,
      explanation: '拇指、食指和小指共同伸展是这个手形的重要特征。拇指不能遗漏，中指和无名指则自然弯曲。',
    },
    steps: [
      { title: '掌心朝前', description: '将手抬到身前，掌心朝向对方，保持手腕放松。' },
      { title: '伸出三根手指', description: '拇指、食指和小指伸直，中指与无名指弯曲收拢。' },
      { title: '温暖表达', description: '将手形清晰地展示给对方，配合自然的表情。' },
    ],
    tip: '注意同时伸出拇指；它与仅伸出食指和小指的手形含义不同。',
    keywords: ['爱', '喜欢', '表达', '手形', 'ILY'],
  },
  {
    id: 'thanks',
    title: '谢谢',
    subtitle: '伸出拇指，弯曲两下，表达真诚感谢',
    category: '日常问候',
    duration: 4,
    level: '入门',
    shape: 'thumbs-up',
    shapeLabel: '伸出拇指，弯曲两下',
    motion: 'thumb-bend',
    theme: 'mint',
    description: '一手伸出拇指，弯曲两下，用清晰的动作向他人表达感谢。手形和动作节奏同样重要。',
    scenario: '别人给予帮助、老师耐心指导、朋友送上礼物时，可以用这个动作表达感谢。自然的目光与表情会让礼貌更清楚。',
    mistakes: [
      { wrong: '拇指一直保持伸直，没有弯曲动作。', correction: '伸出拇指后，缓慢弯曲并伸直两次，让动作清晰可辨。' },
      { wrong: '其余四指全部散开，影响手形识别。', correction: '其余四指自然握拢，只伸出拇指进行弯曲。' },
    ],
    quiz: {
      question: '表达“谢谢”时，拇指应该怎样做？',
      options: ['伸出拇指并弯曲两下', '五指全部伸开且不弯曲', '只握拳，不需要伸出拇指'],
      correctIndex: 0,
      explanation: '常见中国手语“谢谢”是一手伸出拇指并弯曲两下。练习时保持其余手指自然握拢，动作从容清晰。',
    },
    reference: {
      label: '中聋网 · 手语日常用语',
      url: 'https://www.cndcm.cn/html/xylm/shouyupeixun/13214_1.html',
    },
    steps: [
      { title: '伸出拇指', description: '其余四指自然握拢，拇指伸直，手放在胸前舒适的位置。' },
      { title: '弯曲并伸直', description: '将拇指缓慢弯曲，再恢复伸直，动作自然，不需要用力。' },
      { title: '完成两次', description: '重复弯曲并伸直两次，配合自然的表情，向他人表达感谢。' },
    ],
    tip: '动作以拇指为主，不必快速摆动整只手。不同地区的手语表达可能存在差异，请结合当地习惯学习。',
    keywords: ['谢谢', '感谢', '感激', '拇指弯曲', '礼貌'],
  },
]

export const CATEGORIES: ('全部课程' | LessonCategory)[] = [
  '全部课程',
  '日常问候',
  '基础手形',
  '数字与表达',
]

export function getLesson(id: string | undefined): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id)
}
