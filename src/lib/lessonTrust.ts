import type { Lesson } from '../data/lessons.ts'

export interface LessonTrust {
  language: string
  languageStatus: 'documented-context' | 'course-claim-unverified' | 'unlabelled'
  reference: { label: string; url: string; status: string } | null
  reviewStatus: string
}

// This records what the current project can substantiate, not a certification.
// The ASL reference documents the ILY handshape, not the accuracy of our illustration.
export function getLessonTrust(lesson: Lesson): LessonTrust {
  const reviewStatus = '本项目尚未提供母语手语者的审核记录'
  if (lesson.id === 'love') {
    return {
      language: '美式手语（ASL）的 ILY 手形',
      languageStatus: 'documented-context',
      reference: { label: 'Lifeprint · ILY（William Vicars）', url: 'https://www.lifeprint.com/asl101/pages-signs/i/ily.htm', status: '外部资料解释 ILY 的 ASL 来源；并未审核本课程示意图' },
      reviewStatus,
    }
  }
  if (lesson.id === 'thanks') {
    return {
      language: '原课程标注中国手语；具体地区和社群待核验',
      languageStatus: 'course-claim-unverified',
      reference: lesson.reference ? { ...lesson.reference, status: '原课程列出的参考链接；本次未能核验其内容' } : null,
      reviewStatus,
    }
  }
  return {
    language: lesson.category === '基础手形' ? '基础手形练习；不指定手语语言或地区' : '手语语言及地区尚未标注',
    languageStatus: 'unlabelled',
    reference: lesson.reference ? { ...lesson.reference, status: '原课程参考链接；验证状态未标注' } : null,
    reviewStatus,
  }
}
