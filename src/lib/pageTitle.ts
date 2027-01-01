import { getLesson, LESSONS } from '../data/lessons.ts'

const names: Readonly<Record<string,string>> = {
  '/':'学习首页',
  '/lessons':'手语课堂',
  '/review':'复习计划',
  '/progress':'学习记录',
}

export function resolvePageTitle(pathname: string, search = ''): string {
  let label = Object.hasOwn(names,pathname) ? names[pathname] : '手语星球'
  if(pathname.startsWith('/lesson/')){
    const lesson = getLesson(pathname.slice('/lesson/'.length))
    label = lesson ? `${lesson.title} · 课程详情` : '课程详情'
  } else if(pathname === '/practice'){
    const lesson = getLesson(new URLSearchParams(search).get('lesson') ?? 'hello') ?? LESSONS[0]
    label = `${lesson.title} · AI 练习室`
  }
  return label === '手语星球' ? label : `${label} · 手语星球`
}
