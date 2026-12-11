import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { peerMonitorApi } = vi.hoisted(() => ({
  peerMonitorApi: {
    getPeerMonitorTarget: vi.fn(),
    getPeerMonitorReport: vi.fn(),
    listPeerMonitorTargets: vi.fn(),
    refreshPeerMonitorTarget: vi.fn(),
    updatePeerMonitorTarget: vi.fn(),
  },
}))

vi.mock('../../api/peerMonitor', () => peerMonitorApi)
vi.mock('./PeerMonitorTabs', () => ({ PeerMonitorTabs: () => <div data-testid="peer-monitor-tabs" /> }))
vi.mock('../messages/SafeRemoteImage', () => ({ SafeRemoteImage: () => null }))

import PeerMonitorPage from './PeerMonitorPage'

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/peer-monitor']}>
      <Routes>
        <Route path="/peer-monitor" element={<PeerMonitorPage />} />
        <Route path="/peer-monitor/targets/:targetId" element={<div>完整历史</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

const firstTarget = {
  id: 'target-1',
  sellerNick: '同行甲',
  activeItemCount: 3,
  changeCountToday: 2,
  status: 'active',
  lastSuccessAt: Date.now(),
}

const secondTarget = {
  id: 'target-2',
  sellerNick: '同行乙',
  activeItemCount: 8,
  changeCountToday: 1,
  status: 'active',
  lastSuccessAt: Date.now(),
}

describe('PeerMonitorPage overview and account detail', () => {
  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    peerMonitorApi.listPeerMonitorTargets.mockResolvedValue([firstTarget, secondTarget])
    peerMonitorApi.getPeerMonitorTarget.mockImplementation(async (id: string) => ({
      events: [{
        id: `${id}-profile`,
        type: 'profile_changed',
        summary: id === 'target-1' ? '同行甲主页简介发生变化' : '同行乙主页简介发生变化',
        entityType: 'profile',
        previous: { shopDescription: '旧介绍' },
        current: { shopDescription: '新介绍' },
        createdAt: new Date().toISOString(),
      }],
    }))
    peerMonitorApi.getPeerMonitorReport.mockResolvedValue({
      scope: { days: 30, trackedSince: null, generatedAt: Math.floor(Date.now() / 1000), timezone: 'UTC' },
      summary: { targetCount: 2, activeTargetCount: 2, allTimeChanges: 0, rangeChanges: 0, previousRangeChanges: 0, trackedDays: 1 },
      typeBreakdown: [], trend: [], accountRanking: [], itemRanking: [], events: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    })
    peerMonitorApi.refreshPeerMonitorTarget.mockResolvedValue({})
    peerMonitorApi.updatePeerMonitorTarget.mockResolvedValue({})
  })

  it('shows every account and defaults the detail panel to the first account', async () => {
    peerMonitorApi.listPeerMonitorTargets.mockResolvedValue([{
      ...firstTarget,
      accountEnforcementStatus: 'disposed',
      enforcementFirstDetectedAt: 1796803200,
      enforcementEpisodeCount: 2,
      enforcementCurrentDurationSeconds: 90000,
      enforcementTotalDurationSeconds: 172800,
    }, secondTarget])

    renderOverview()

    expect(await screen.findByRole('button', { name: '选择同行账号：同行甲' })).toBeTruthy()
    expect(screen.getByLabelText('已监控同行账号列表')).toBeTruthy()
    expect(screen.getByRole('button', { name: '选择同行账号：同行甲' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '选择同行账号：同行乙' })).toBeTruthy()
    expect(await screen.findAllByText('账号已被处置')).toHaveLength(2)
    expect(screen.getByText(/首次发现/)).toBeTruthy()
    expect(screen.getByText(/处置 2 次/)).toBeTruthy()
    expect(screen.getByText(/当前 1 天 1 小时/)).toBeTruthy()
    expect(screen.getByText(/累计 2 天/)).toBeTruthy()
    expect(await screen.findByText('同行甲主页简介发生变化')).toBeTruthy()
    expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenCalledWith('target-1')
  })

  it('loads the selected account detail when another account is chosen', async () => {
    renderOverview()

    expect(await screen.findByText('同行甲主页简介发生变化')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '选择同行账号：同行乙' }))

    expect(await screen.findByText('同行乙主页简介发生变化')).toBeTruthy()
    await waitFor(() => expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenLastCalledWith('target-2'))
    expect(screen.getByRole('button', { name: '选择同行账号：同行乙' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('shows an error and retry action when selected account details fail', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ events: [] })

    renderOverview()

    expect((await screen.findByRole('alert')).textContent).toContain('账号变化暂时无法加载')
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('该账号暂时没有变化记录。监控建立基线后，后续采集到的变化会显示在这里。')).toBeTruthy()
    await waitFor(() => expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenCalledTimes(2))
  })
})
