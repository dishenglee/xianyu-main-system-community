import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { reportApi } = vi.hoisted(() => ({ reportApi: { getPeerMonitorReport: vi.fn() } }))
vi.mock('../../api/peerMonitor', () => ({ getPeerMonitorReport: reportApi.getPeerMonitorReport }))

import { PeerMonitorReport } from './PeerMonitorReport'

function makeReport() {
  return {
    scope: { days: 30 as const, trackedSince: 1_767_225_600, generatedAt: 1_794_859_200, timezone: 'UTC' },
    summary: { targetCount: 2, activeTargetCount: 1, allTimeChanges: 42, rangeChanges: 5, previousRangeChanges: 8, trackedDays: 320 },
    typeBreakdown: [{ type: 'price_changed', count: 12 }],
    trend: [{ period: '2026-11-16', count: 2 }],
    accountRanking: [{ targetId: 1, sellerId: 'seller-1', sellerName: '同行甲', eventCount: 21, lastEventAt: 1_794_859_200 }],
    itemRanking: [{ targetId: 1, itemId: 'item-1', title: '相机', eventCount: 7, lastEventAt: 1_794_859_200 }],
    events: [{ id: 'event-1', targetId: 1, sellerId: 'seller-1', sellerName: '同行甲', type: 'price_changed', title: '调价', summary: '价格从 20 调整到 18', entityType: 'item', entityId: 'item-1', previous: { price: 20 }, current: { price: 18 }, createdAt: 1_794_859_200 }],
    pagination: { page: 1, pageSize: 20, total: 45, totalPages: 3 },
  }
}

describe('PeerMonitorReport', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    vi.clearAllMocks()
    reportApi.getPeerMonitorReport.mockResolvedValue(makeReport())
  })

  it('shows accumulated metrics and requests each selected range', async () => {
    render(<PeerMonitorReport targets={[{ id: '1', name: '同行甲' }]} />)
    await screen.findByText('价格从 20 调整到 18')
    expect(screen.getByText('42').parentElement?.textContent).toContain('监控以来累计事件')
    expect(screen.getByText('5').parentElement?.textContent).toContain('所选区间事件（30 天）')

    fireEvent.click(screen.getByRole('button', { name: '近 90 天' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 90, page: 1, pageSize: 20, targetId: undefined, eventType: undefined }))
    fireEvent.click(screen.getByRole('button', { name: '累计' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 'all', page: 1, pageSize: 20, targetId: undefined, eventType: undefined }))
  })

  it('filters by account and event type and paginates results', async () => {
    render(<PeerMonitorReport targets={[{ id: '1', name: '同行甲' }]} />)
    await screen.findByText('价格从 20 调整到 18')
    fireEvent.change(screen.getByLabelText('按同行账号筛选事件'), { target: { value: '1' } })
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 1, pageSize: 20, targetId: 1, eventType: undefined }))
    fireEvent.change(screen.getByLabelText('按变化类型筛选事件'), { target: { value: 'price_changed' } })
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 1, pageSize: 20, targetId: 1, eventType: 'price_changed' }))
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 2, pageSize: 20, targetId: 1, eventType: 'price_changed' }))
  })

  it('shows an error with a retry action when the report request fails', async () => {
    reportApi.getPeerMonitorReport.mockRejectedValueOnce(new Error('offline'))
    render(<PeerMonitorReport targets={[]} />)
    expect((await screen.findByRole('alert')).textContent).toContain('累计报告暂时无法加载')
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    await screen.findByText('累计变化类型分布')
  })
})
