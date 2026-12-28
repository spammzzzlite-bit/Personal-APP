import { Component, type ReactNode } from 'react'

/** When something on a page goes wrong, only that page stops. What you logged is in the file already. */
export class Catch extends Component<{ what: string; children: ReactNode }, { broke: Error | null }> {
  state = { broke: null as Error | null }
  static getDerivedStateFromError(broke: Error) {
    return { broke }
  }
  render() {
    const { broke } = this.state
    if (!broke) return this.props.children
    const all = this.props.what === 'app'
    const words = (
      <div className="broke" role="alert" data-all={all || undefined}>
        <h2>{all ? 'The app stopped' : 'This page stopped'}</h2>
        <p>What you wrote down is saved{all ? '.' : ', and the other pages still work.'} {all ? 'Loading it again usually helps.' : ''}</p>
        <div className="broke-acts">
          {!all && <button type="button" className="act" onClick={() => this.setState({ broke: null })}>Try again</button>}
          <button type="button" className={all ? 'act broke-first' : 'act'} onClick={() => window.location.reload()}>Load the app again</button>
        </div>
        <details>
          <summary>What went wrong</summary>
          <p className="broke-why">{broke.message || broke.name}</p>
        </details>
      </div>
    )
    return all ? <div className="arriving">{words}</div> : words
  }
}
