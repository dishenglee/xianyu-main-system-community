import { describe, expect, it } from 'vitest'

import { normalizeSessionField } from './sessionState'

describe('normalizeSessionField', () => {
  it('does not expose an evaluation reminder as a peer nickname', () => {
    expect(normalizeSessionField('快给ta一个评价吧～', 'peerNick')).toBe('')
    expect(normalizeSessionField('快给TA一个评价吧～', 'peerNick')).toBe('')
  })
})
