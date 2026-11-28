import type { HandMotion } from '../types/coach'

export const MOTION_TEXT: Record<HandMotion, {
  hint: string
  action: string
  startTitle: string
  instruction: string
  success: string
}> = {
  wave: {
    hint: '轻轻挥手',
    action: '挥手',
    startTitle: '手形正确，开始挥手',
    instruction: '保持当前手形，左右来回挥动',
    success: '手形和挥手动作都已完成',
  },
  'thumb-bend': {
    hint: '弯曲拇指两次',
    action: '拇指弯曲',
    startTitle: '手形正确，弯曲拇指两下',
    instruction: '保持当前手形，缓慢弯曲并伸直拇指两次',
    success: '手形和拇指弯曲动作都已完成',
  },
}
