import { Check, Eye, ShieldCheck } from 'lucide-react'
import Modal from './Modal'
import { useAccessibility } from '../context/accessibility-context'
import type { DemoSpeed, InterfaceScale, MotionPreference } from '../types/accessibility'

const SCALE_OPTIONS: { value: InterfaceScale; label: string }[] = [
  { value: 'standard', label: '标准' },
  { value: 'large', label: '放大 112%' },
  { value: 'largest', label: '放大 125%' },
]

const SPEED_OPTIONS: { value: DemoSpeed; label: string }[] = [
  { value: 0.75, label: '慢速 0.75×' },
  { value: 1, label: '标准 1×' },
  { value: 1.5, label: '快速 1.5×' },
]

export default function AccessibilitySettings({ onClose }: { onClose: () => void }) {
  const { preferences, updatePreferences, allowsAnimation, systemReducedMotion } = useAccessibility()
  const motionOptions: { value: MotionPreference; label: string; description: string }[] = [
    { value: 'system', label: '跟随系统', description: systemReducedMotion ? '当前系统已开启减少动画' : '使用设备的默认动画设置' },
    { value: 'reduce', label: '减少动画', description: '关闭连续示范与自动轮播，可手动分步' },
    { value: 'full', label: '允许示范动画', description: '主动播放时显示手形动画和自动分步' },
  ]

  return (
    <Modal title="学习偏好与可访问性" onClose={onClose} className="accessibility-settings-modal">
      <div className="accessibility-settings">
        <p className="settings-intro"><Eye size={18} />调整阅读和示范方式，让学习更适合自己的节奏。</p>
        <fieldset className="settings-fieldset">
          <legend>界面大小</legend>
          <p className="settings-help">放大界面内容和操作区域，窄屏会自动调整布局。</p>
          <div className="repeat-options">
            {SCALE_OPTIONS.map((option) => <label key={option.value} className={preferences.interfaceScale === option.value ? 'selected' : ''}><input type="radio" name="interface-scale" value={option.value} checked={preferences.interfaceScale === option.value} onChange={() => updatePreferences({ interfaceScale: option.value })} />{option.label}</label>)}
          </div>
        </fieldset>
        <div className="settings-toggle-row">
          <div><Eye size={20} /><span><strong>增强对比度</strong><small>加深正文、辅助文字与边框，减少视觉干扰</small></span></div>
          <button type="button" role="switch" aria-checked={preferences.contrast === 'high'} aria-label="增强对比度" className={`switch-control ${preferences.contrast === 'high' ? 'is-on' : ''}`} onClick={() => updatePreferences({ contrast: preferences.contrast === 'high' ? 'standard' : 'high' })}><span /></button>
        </div>
        <fieldset className="settings-fieldset">
          <legend>动画效果</legend>
          <p className="settings-help">无论选择哪种方式，都可以手动查看每一个步骤。</p>
          <div className="difficulty-options">
            {motionOptions.map((option) => (
              <label key={option.value} className={`difficulty-option ${preferences.motion === option.value ? 'selected' : ''}`}>
                <input type="radio" name="motion-preference" value={option.value} checked={preferences.motion === option.value} onChange={() => updatePreferences({ motion: option.value })} />
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
                <i>{preferences.motion === option.value && <Check size={15} />}</i>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-fieldset">
          <legend>示范速度</legend>
          <p className="settings-help">同时调整手形动画和自动分步的播放速度。</p>
          <div className="repeat-options">
            {SPEED_OPTIONS.map((option) => <label key={option.value} className={preferences.demoSpeed === option.value ? 'selected' : ''}><input type="radio" name="demo-speed" value={option.value} checked={preferences.demoSpeed === option.value} onChange={() => updatePreferences({ demoSpeed: option.value })} />{option.label}</label>)}
          </div>
        </fieldset>
        {!allowsAnimation && <p className="settings-camera-note">当前已减少动画。课程示范可手动逐步查看，AI 分析不受影响。</p>}
        <div className="settings-privacy"><ShieldCheck size={16} />偏好仅保存在当前浏览器，不包含学习影像。</div>
        <button className="button button-primary button-full" onClick={onClose}>完成设置</button>
      </div>
    </Modal>
  )
}
