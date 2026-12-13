import React from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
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

  it('keeps an unknown state visible when status fields are missing', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValueOnce({ id: 'target-9', sellerNick: '同行乙', status: 'active', items: [], timeline: [], reviews: [], events: [], runs: [] })
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    expect(await screen.findByText('状态未知')).toBeTruthy()
    expect(screen.queryByText('账号状态正常')).toBeNull()
    expect(screen.getByLabelText('账号处置状态记录')).toBeTruthy()
  })

  it('uses seller totals for public item, timeline, and review metrics', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValueOnce({
      id: 'target-9', sellerNick: '同行乙', status: 'active',
      activeItemCount: '12',
      profile: { itemCount: '245', dynamicCount: '1234', rateCount: '45' },
      items: [{ itemId: 'item-1', title: '平台总数商品', wantCount: 7 }],
      timeline: Array.from({ length: 100 }, (_, index) => ({ eventKey: `event-${index}` })),
      reviews: Array.from({ length: 100 }, (_, index) => ({ id: `review-${index}` })), events: [], runs: [],
    })
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    expect(await screen.findByText('245')).toBeTruthy()
    const metrics = screen.getByLabelText('公开数据数量')
    expect(within(metrics).getByText('1234')).toBeTruthy()
    expect(within(metrics).getByText('45')).toBeTruthy()
    expect(within(metrics).getByText('公开宝贝')).toBeTruthy()
    expect(within(metrics).getByText('公开动态')).toBeTruthy()
    expect(within(metrics).getByText('公开评价')).toBeTruthy()
    expect(within(metrics).queryByText('已采集动态')).toBeNull()
    expect(within(metrics).queryByText('已采集评价')).toBeNull()
  })

  it('prefers profile itemCount over a different target activeItemCount', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValueOnce({
      id: 'target-9', sellerNick: '同行乙', status: 'active', activeItemCount: '12',
      profile: { itemCount: '245' }, items: [], timeline: [], reviews: [], events: [], runs: [],
    })
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    const metrics = await screen.findByLabelText('公开数据数量')
    expect(within(metrics).getByText('245')).toBeTruthy()
    expect(within(metrics).queryByText('12')).toBeNull()
  })

  it('labels list counts as collected when seller totals are unavailable', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValueOnce({
      id: 'target-9', sellerNick: '同行乙', status: 'active',
      items: [{ itemId: 'item-1' }, { itemId: 'item-2' }],
      timeline: Array.from({ length: 100 }, (_, index) => ({ eventKey: `event-${index}` })),
      reviews: Array.from({ length: 100 }, (_, index) => ({ id: `review-${index}` })), events: [], runs: [],
    })
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    const metrics = await screen.findByLabelText('公开数据数量')
    expect(within(metrics).getByText('已采集宝贝')).toBeTruthy()
    expect(within(metrics).getByText('已采集动态')).toBeTruthy()
    expect(within(metrics).getByText('已采集评价')).toBeTruthy()
    expect(within(metrics).getByText('2')).toBeTruthy()
    expect(within(metrics).getAllByText('100')).toHaveLength(2)
  })

  it('shows want count when present and hides it when missing', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValueOnce({
      id: 'target-9', sellerNick: '同行乙', status: 'active',
      items: [{ itemId: 'item-1', title: '有想要数', wantCount: 7 }, { itemId: 'item-2', title: '无想要数' }],
      timeline: [], reviews: [], events: [], runs: [],
    })
    render(<MemoryRouter initialEntries={['/peer-monitor/targets/target-9']}><Routes><Route path="/peer-monitor/targets/:targetId" element={<PeerMonitorTargetDetailPage />} /></Routes></MemoryRouter>)

    expect(await screen.findByText('有想要数')).toBeTruthy()
    expect(screen.getByText('想要 7')).toBeTruthy()
    expect(screen.getByText('无想要数')).toBeTruthy()
    expect(screen.queryByText('想要')).toBeNull()
  })
})
