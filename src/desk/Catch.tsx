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
    return (
      <div className="broke" role="alert">
        <h2>This page stopped working</h2>
        <p>What you logged is saved, and the other pages still work.</p>
        <p className="broke-why">{broke.message}</p>
        <button type="button" className="act" onClick={() => this.setState({ broke: null })}>Try again</button>
        <button type="button" className="act" onClick={() => window.location.reload()}>Reload the app</button>
      </div>
    )
  }
}
