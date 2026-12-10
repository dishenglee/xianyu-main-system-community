import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { peerMonitorApi } = vi.hoisted(() => ({
  peerMonitorApi: {
    getPeerMonitorTarget: vi.fn(),
    refreshPeerMonitorTarget: vi.fn(),
    updatePeerMonitorTarget: vi.fn(),
  },
}))

vi.mock('../../api/peerMonitor', () => peerMonitorApi)
vi.mock('./PeerMonitorTabs', () => ({ PeerMonitorTabs: () => <div data-testid="peer-monitor-tabs" /> }))
vi.mock('./PeerMonitorPage', () => ({ Avatar: () => <div data-testid="peer-avatar" /> }))
vi.mock('../messages/SafeRemoteImage', () => ({ SafeRemoteImage: () => null }))

import PeerMonitorTargetDetailPage from './PeerMonitorTargetDetailPage'

describe('PeerMonitorTargetDetailPage enforcement history', () => {
  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValue({
      id: 'target-9',
      sellerNick: '同行乙',
      status: 'active',
      accountEnforcementStatus: 'disposed',
      enforcementRawResponse: 'platform response: account unavailable',
      enforcementFirstDetectedAt: 1796803200,
      enforcementRecoveredAt: null,
      enforcementCurrentDurationSeconds: 7200,
      enforcementEpisodeCount: 2,
      enforcementTotalDurationSeconds: 259200,
      enforcementHistory: [
        { firstDetectedAt: 1796716800, recoveredAt: 1796724000, rawResponse: 'first response', durationSeconds: 7200 },
        { firstDetectedAt: 1796803200, recoveredAt: null, rawResponse: 'current response', durationSeconds: 7200 },
      ],
      items: [], timeline: [], reviews: [], events: [], runs: [],
    })
  })

  it('shows raw response and each detection/recovery timestamp', async () => {
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    expect(await screen.findByText('账号已被处置')).toBeTruthy()
    expect(screen.getByText('platform response: account unavailable')).toBeTruthy()
    expect(screen.getByText('first response')).toBeTruthy()
    expect(screen.getByText('current response')).toBeTruthy()
    expect(screen.getAllByText('未记录')).toHaveLength(1)
    expect(screen.getAllByText('发现时间')).toHaveLength(2)
    expect(screen.getAllByText('恢复时间')).toHaveLength(2)
    expect(screen.getByText(/累计处置时长 3 天/)).toBeTruthy()
    expect(screen.getByText(/当前处置时长 2 小时/)).toBeTruthy()
  })
})
