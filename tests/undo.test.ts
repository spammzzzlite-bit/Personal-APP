/** One history for the whole app: what is taken back, where it was, and that it can be done again. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const file = vi.hoisted(() => ({ all: new Map<string, unknown>() }))
vi.mock('../src/data/store', async () => {
  const { wrote } = await import('../src/data/writes')
  const put = (list: string, id: string, x: unknown) => { wrote({ list, was: file.all.get(`${list}/${id}`) ?? null, is: x } as never); if (x) file.all.set(`${list}/${id}`, x); else file.all.delete(`${list}/${id}`) }
  return { save: (list: string, x: { id: string }) => put(list, x.id, x), remove: (list: string, id: string) => put(list, id, null) }
})
import { save, remove } from '../src/data/store'
import { asOne, doAgain, newHistory, nextAgain, nextBack, step, takeBackLast, tellOn, useUndo, type Undoer } from '../src/health/useUndo'

const use = (by: Undoer) => {
  let got: ReturnType<typeof useUndo>
  renderToString(createElement(() => { got = useUndo(by); return null }))
  return got!
}
const chai = { id: 'c', what: 'Chai' } as never
const milk = { id: 'm', text: 'Milk' } as never
const log = (by: Undoer, list: 'spends' | 'todos', x: never, words: string) => use(by).act([step(list, null, x)], words, 'Taken back.')
beforeEach(() => { file.all.clear(); newHistory() })

describe('the last thing', () => {
  it('has no Undo beside a sentence about nothing', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    expect(use('money').undoable).toBe(1)
    tellOn('money', 'There is nothing to do again.', true)
    expect([use('money').said, use('money').undoable]).toEqual(['There is nothing to do again.', 0])
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    expect(use('money').undoable).toBe(2)
  })
  it('is taken back from anywhere, and says what and where', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    log('todos', 'todos', milk, 'Added.')
    expect(takeBackLast()).toEqual({ by: ['todos'], what: 'Milk', where: 'the Calendar' })
    expect([...file.all.keys()]).toEqual(['spends/c'])
    expect(takeBackLast()).toEqual({ by: ['money'], what: 'Chai, ₹20', where: 'Money' })
    expect([file.all.size, takeBackLast()]).toEqual([0, null])
    expect(use('money').said).toBe('Taken back.')
  })
  it('can be done again, and taken back again', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    takeBackLast()
    expect(nextAgain()?.what).toBe('Chai, ₹20')
    expect([doAgain()?.where, file.all.get('spends/c'), doAgain()]).toEqual(['Money', chai, null])
    takeBackLast()
    expect(file.all.size).toBe(0)
  })
  it('something new ends what could be done again', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    takeBackLast()
    log('todos', 'todos', milk, 'Added.')
    expect(nextAgain()).toBeNull()
  })
  it('what was done at once goes back at once, and comes again at once', () => {
    asOne(() => { log('money', 'spends', chai, 'Chai, ₹20, written down.'); log('todos', 'todos', milk, 'Added.') })
    expect(takeBackLast()?.where).toBe('Money and the Calendar')
    expect(file.all.size).toBe(0)
    doAgain()
    expect(file.all.size).toBe(2)
  })
  it('a page that saves by itself can be done again too', () => {
    save('spends', chai)
    use('food').did('Logged.', 'Taken back.', () => remove('spends', 'c'))
    expect(takeBackLast()?.what).toBe('Chai')
    doAgain()
    expect(file.all.get('spends/c')).toBe(chai)
  })
  it('what only another page shows is left alone there', async () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    let q = 1
    use('patterns').did('Slept over 7 h.', 'As it was before.', () => { q = 0 })
    await Promise.resolve()
    expect([nextBack()?.where, nextBack(['patterns'])?.where]).toEqual(['Money', 'Patterns'])
    takeBackLast(['patterns'])
    expect([q, file.all.size]).toEqual([0, 1])
  })
  it('the button beside what a page said takes back just that', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    log('todos', 'todos', milk, 'Added.')
    use('money').undo()
    expect([...file.all.keys()]).toEqual(['todos/m'])
  })
  it('after a restore nothing old is left', () => {
    log('money', 'spends', chai, 'Chai, ₹20, written down.')
    use('money').forget()
    expect(nextBack()).toBeNull()
  })
})
