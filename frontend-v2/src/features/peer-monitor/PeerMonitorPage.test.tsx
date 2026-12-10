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

const target = {
  id: 'target-1',
  sellerNick: '同行甲',
  activeItemCount: 3,
  changeCountToday: 2,
  status: 'active',
  lastSuccessAt: Date.now(),
}

describe('PeerMonitorPage today change report', () => {
  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    peerMonitorApi.listPeerMonitorTargets.mockResolvedValue([target])
    peerMonitorApi.getPeerMonitorReport.mockResolvedValue({
      scope: { days: 30, trackedSince: null, generatedAt: Math.floor(Date.now() / 1000), timezone: 'UTC' },
      summary: { targetCount: 1, activeTargetCount: 1, allTimeChanges: 0, rangeChanges: 0, previousRangeChanges: 0, trackedDays: 1 },
      typeBreakdown: [], trend: [], accountRanking: [], itemRanking: [], events: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    })
    peerMonitorApi.refreshPeerMonitorTarget.mockResolvedValue({})
    peerMonitorApi.updatePeerMonitorTarget.mockResolvedValue({})
  })

  it('shows enforcement state and observed duration stats on the account row', async () => {
    peerMonitorApi.listPeerMonitorTargets.mockResolvedValue([{
      ...target,
      accountEnforcementStatus: 'disposed',
      enforcementFirstDetectedAt: 1796803200,
      enforcementEpisodeCount: 2,
      enforcementCurrentDurationSeconds: 90000,
      enforcementTotalDurationSeconds: 172800,
    }])
    renderOverview()

    expect(await screen.findByText('账号已被处置')).toBeTruthy()
    expect(screen.getByText(/首次发现/)).toBeTruthy()
    expect(screen.getByText(/处置 2 次/)).toBeTruthy()
    expect(screen.getByText(/当前 1 天 1 小时/)).toBeTruthy()
    expect(screen.getByText(/累计 2 天/)).toBeTruthy()
  })

  it('loads counted event details lazily and renders readable snapshot changes', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValue({
      events: [
        {
          id: 'today-event',
          type: 'price_changed',
          title: '调整了价格：复古相机',
          summary: '商品价格发生变化',
          entityType: 'item',
          entityId: 'item-88',
          previous: { title: '复古相机', price: 120, status: '在售' },
          current: { title: '复古相机', price: 99, status: '在售' },
          createdAt: new Date().toISOString(),
        },
        {
          id: 'profile-event',
          type: 'profile_changed',
          summary: '主页简介发生变化',
          entityType: 'profile',
          previous: { sellerNick: '同行甲', shopDescription: '旧主页简介', area: '杭州' },
          current: { sellerNick: '同行甲', shopDescription: '专营复古相机', area: '杭州' },
          createdAt: new Date().toISOString(),
        },
        {
          id: 'new-item-event',
          type: 'item_listed',
          summary: '发现新商品',
          entityType: 'item',
          entityId: 'item-new',
          current: { title: '新上架相机', price: 88, status: '在售', createdAt: new Date().toISOString() },
          createdAt: new Date().toISOString(),
        },
        {
          id: 'baseline-event',
          type: 'baseline',
          summary: '初始基线',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'refresh-event',
          type: 'refresh',
          summary: '采集完成',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'old-event',
          type: 'price_changed',
          title: '旧商品',
          summary: '昨天的变化',
          entityType: 'item',
          entityId: 'item-old',
          previous: 20,
          current: 10,
          createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
        },
      ],
    })

    renderOverview()
    await screen.findAllByText('同行甲')
    expect(peerMonitorApi.getPeerMonitorTarget).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /查看今日明细/ }))

    expect(await screen.findByText('商品价格发生变化')).toBeTruthy()
    expect(screen.getByText(/商品：复古相机/)).toBeTruthy()
    expect(screen.queryByText(/商品：调整了价格/)).toBeNull()
    expect(screen.getByText(/ID item-88/)).toBeTruthy()
    expect(screen.getAllByText('价格')).toHaveLength(2)
    expect(screen.getByText('¥120')).toBeTruthy()
    expect(screen.getByText('¥99')).toBeTruthy()
    expect(screen.getByText('专营复古相机')).toBeTruthy()
    expect(screen.getByText('旧主页简介')).toBeTruthy()
    expect(screen.getByText('新上架相机')).toBeTruthy()
    expect(screen.queryByText('初始基线')).toBeNull()
    expect(screen.queryByText('采集完成')).toBeNull()
    expect(screen.queryByText(/\{"title"/)).toBeNull()
    expect(screen.queryByText('昨天的变化')).toBeNull()
    expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenCalledTimes(1)
    expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenCalledWith('target-1')
  })

  it('shows a retry action when the lazy report request fails', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ events: [] })

    renderOverview()
    await screen.findAllByText('同行甲')
    fireEvent.click(screen.getByRole('button', { name: /查看今日明细/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('今日变化报告加载失败')

    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('今日没有可显示的变化明细。')).toBeTruthy()
    await waitFor(() => expect(peerMonitorApi.getPeerMonitorTarget).toHaveBeenCalledTimes(2))
  })

  it('warns when the detail endpoint returns its 100-event limit', async () => {
    peerMonitorApi.getPeerMonitorTarget.mockResolvedValue({
      events: Array.from({ length: 100 }, (_, index) => ({
        id: `baseline-${index}`,
        type: 'baseline',
        createdAt: new Date().toISOString(),
      })),
    })

    renderOverview()
    await screen.findAllByText('同行甲')
    fireEvent.click(screen.getByRole('button', { name: /查看今日明细/ }))

    expect((await screen.findByRole('status')).textContent).toContain('接口最多返回 100 条记录')
    expect(screen.getByText('今日没有可显示的变化明细。')).toBeTruthy()
  })
})
