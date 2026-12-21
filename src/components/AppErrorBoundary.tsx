import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/** Keeps a model/browser failure from taking down the whole learning space. */
export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep diagnostics local. The app intentionally has no analytics endpoint.
    console.error('手语星球运行错误', error, info.componentStack)
  }

  private retry = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <main role="alert" className="app-crash-fallback">
        <div className="app-crash-fallback-card">
          <p className="eyebrow">手语星球</p>
          <h1>页面暂时需要重新打开</h1>
          <p>学习记录仍保存在当前设备。刷新后可以继续学习；如果问题重复出现，请先关闭其他占用摄像头的应用。</p>
          <button className="button button-primary" type="button" onClick={this.retry}>重新打开</button>
        </div>
      </main>
    )
  }
}
