// Context cues paraphrase existing lesson scenarios, which may contain action hints.
// Guided recall is not an unaided production test; cues do not affect scheduling or scores.
const CONTEXT_CUES: Readonly<Record<string, readonly string[]>> = {
  hello: ['遇到熟悉的朋友，想向对方问候。', '见到新认识的同学，想向对方问候。'],
  good: ['同学完成了一项任务，你想肯定他的努力。', '朋友取得了进步，你想送出鼓励。'],
  palm: ['在练习其他表达前，先熟悉这个基础手形。', '准备做日常示意时，想起本课的基础手形。'],
  fist: ['练习手指的收拢与控制。', '和张掌交替练习，准备学习更复杂的动作。'],
  one: ['想表达有一个物品。', '想表达有一个人。'],
  two: ['想表达有两个物品。', '想表达有两个人。'],
  three: ['练习数量表达，回想本课的手形。', '练习手指协调，回想本课的手形。'],
  love: ['你想向家人表达爱意。', '你想向关心的人表达支持。'],
  thanks: ['别人给了你帮助，你想表达感谢。', '老师耐心指导了你，你想表达感谢。', '朋友送来礼物，你想表达感谢。'],
}

export interface ReviewCue {
  index: number
  total: number
  context: string | null
}

export function getReviewCue(lessonId: string, index: number): ReviewCue {
  const contexts = Object.hasOwn(CONTEXT_CUES, lessonId) ? CONTEXT_CUES[lessonId] : []
  const total = contexts.length + 1
  const normalized = Number.isFinite(index) ? Math.max(0, Math.floor(index)) % total : 0
  return { index: normalized, total, context: normalized === 0 ? null : contexts[normalized - 1] }
}
