import { Check, FlipHorizontal2, Repeat2, ShieldCheck } from 'lucide-react'
import Modal from '../Modal'
import { PRACTICE_DIFFICULTIES } from '../../types/practice'
import type { PracticeDifficulty, PracticePreferences, RepeatGoal } from '../../types/practice'

interface PracticeSettingsProps {
  preferences: PracticePreferences
  cameraBusy: boolean
  onChange: (patch: Partial<PracticePreferences>) => void
  onClose: () => void
}

const DIFFICULTIES = Object.entries(PRACTICE_DIFFICULTIES) as [PracticeDifficulty, typeof PRACTICE_DIFFICULTIES[PracticeDifficulty]][]
const REPEAT_GOALS: RepeatGoal[] = [1, 3, 5]

export default function PracticeSettings({ preferences, cameraBusy, onChange, onClose }: PracticeSettingsProps) {
  return (
    <Modal title="练习设置" onClose={onClose} className="practice-settings-modal">
      <div className="practice-settings">
        <fieldset className="settings-fieldset" disabled={cameraBusy}>
          <legend>指导强度</legend>
          <p className="settings-help">根据你的节奏，调整 AI 通过标准。</p>
          <div className="difficulty-options">
            {DIFFICULTIES.map(([value, difficulty]) => (
              <label key={value} className={`difficulty-option ${preferences.difficulty === value ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="difficulty"
                  value={value}
                  checked={preferences.difficulty === value}
                  onChange={() => onChange({ difficulty: value })}
                />
                <span><strong>{difficulty.label}</strong><small>{difficulty.description}</small></span>
                <i>{preferences.difficulty === value && <Check size={15} />}</i>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-fieldset" disabled={cameraBusy}>
          <legend><Repeat2 size={16} />每组练习次数</legend>
          <p className="settings-help">重复真实的成功动作，完成自己的小组目标。</p>
          <div className="repeat-options">
            {REPEAT_GOALS.map((goal) => (
              <label key={goal} className={preferences.repeatGoal === goal ? 'selected' : ''}>
                <input
                  type="radio"
                  name="repeat-goal"
                  value={goal}
                  checked={preferences.repeatGoal === goal}
                  onChange={() => onChange({ repeatGoal: goal })}
                />
                {goal} 次
              </label>
            ))}
          </div>
        </fieldset>
        <div className="settings-toggle-row">
          <div><FlipHorizontal2 size={20} /><span><strong>镜像画面</strong><small>像照镜子一样练习，关键点会同步翻转</small></span></div>
          <button
            type="button"
            className={`switch-control ${preferences.mirror ? 'is-on' : ''}`}
            role="switch"
            aria-checked={preferences.mirror}
            aria-label="镜像画面"
            onClick={() => onChange({ mirror: !preferences.mirror })}
          ><span /></button>
        </div>
        <p className="settings-camera-note">{cameraBusy ? '摄像头运行中：镜像可即时切换，难度与组练次数将在停止后开放调整。' : '难度与组练次数从下一次练习开始生效。'}</p>
        <div className="settings-privacy"><ShieldCheck size={16} />设置仅保存在当前浏览器，不包含任何影像。</div>
        <button type="button" className="button button-primary button-full" onClick={onClose}>完成设置</button>
      </div>
    </Modal>
  )
}
