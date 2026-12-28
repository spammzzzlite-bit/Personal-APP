import type { ReactNode } from 'react'

/** A page that has no layout of its own for a narrow window yet. It says so, and what it does know. */
export const Later = ({ title, status, children }: { title: string; status: string; children: ReactNode }) => (
  <div className="s-page headline desk-words s-later">
    <h1 tabIndex={-1}>{title}</h1>
    <p>{status}.</p>
    <p className="s-note">{children}</p>
  </div>
)
