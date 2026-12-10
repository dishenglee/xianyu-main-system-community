import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { reportApi } = vi.hoisted(() => ({ reportApi: { getPeerMonitorReport: vi.fn() } }))
vi.mock('../../api/peerMonitor', () => ({ getPeerMonitorReport: reportApi.getPeerMonitorReport }))

import { PeerMonitorReport } from './PeerMonitorReport'

function makeReport(overrides: Record<string, unknown> = {}) {
  return {
    scope: { days: 30, trackedSince: Date.parse('2026-01-01T00:00:00Z') / 1000, generatedAt: Date.parse('2026-11-17T00:00:00Z') / 1000, timezone: 'UTC' },
    summary: { targetCount: 4, activeTargetCount: 3, allTimeChanges: 42, rangeChanges: 5, previousRangeChanges: 8, trackedDays: 320 },
    typeBreakdown: [{ type: 'price_changed', count: 12 }],
    trend: [{ period: '2026-11-16', count: 2 }],
    accountRanking: [{ targetId: 1, sellerId: 'seller-1', sellerName: '同行甲', eventCount: 21, lastEventAt: Date.parse('2026-11-16T10:00:00Z') / 1000 }],
    itemRanking: [{ targetId: 1, itemId: 'item-1', title: '相机', eventCount: 7, lastEventAt: Date.parse('2026-11-16T10:00:00Z') / 1000 }],
    events: [{ id: 'event-1', targetId: 1, sellerId: 'seller-1', sellerName: '同行甲', type: 'price_changed', title: '调价', summary: '价格从 20 调整到 18', entityType: 'item', entityId: 'item-1', previous: { price: 20 }, current: { price: 18 }, createdAt: Date.parse('2026-11-16T10:00:00Z') / 1000 }],
    pagination: { page: 1, pageSize: 20, total: 45, totalPages: 3 },
    ...overrides,
  }
}

describe('PeerMonitorReport', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    vi.clearAllMocks()
    reportApi.getPeerMonitorReport.mockResolvedValue(makeReport())
  })

  it('separates all-time totals from the selected range and switches ranges', async () => {
    render(<PeerMonitorReport targets={[{ id: '1', name: '同行甲' }]} />)
    await screen.findByText('价格从 20 调整到 18')

    expect(screen.getByText('42').parentElement?.textContent).toContain('监控以来累计事件')
    expect(screen.getByText('5').parentElement?.textContent).toContain('所选区间事件（30 天）')
    expect(screen.getAllByText(/较前一区间减少 3 条/)).toHaveLength(2)
    expect(screen.getByText(/监控数据自/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '近 90 天' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 90, page: 1, pageSize: 20, targetId: undefined, eventType: undefined }))
    fireEvent.click(screen.getByRole('button', { name: '累计' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 'all', page: 1, pageSize: 20, targetId: undefined, eventType: undefined }))
    expect(screen.getByText('监控以来累计事件')).toBeTruthy()
    expect(screen.queryByText('前一区间事件')).toBeNull()
  })

  it('filters events and uses server pagination', async () => {
    render(<PeerMonitorReport targets={[{ id: '1', name: '同行甲' }]} />)
    await screen.findByText('价格从 20 调整到 18')

    fireEvent.change(screen.getByLabelText('按同行账号筛选事件'), { target: { value: '1' } })
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 1, pageSize: 20, targetId: 1, eventType: undefined }))
    fireEvent.change(screen.getByLabelText('按变化类型筛选事件'), { target: { value: 'price_changed' } })
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 1, pageSize: 20, targetId: 1, eventType: 'price_changed' }))
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    await waitFor(() => expect(reportApi.getPeerMonitorReport).toHaveBeenLastCalledWith({ days: 30, page: 2, pageSize: 20, targetId: 1, eventType: 'price_changed' }))
  })

  it('clears the previous report while the newly selected range loads', async () => {
    let resolveNext: ((report: ReturnType<typeof makeReport>) => void) | undefined
    reportApi.getPeerMonitorReport
      .mockResolvedValueOnce(makeReport())
      .mockImplementationOnce(() => new Promise(resolve => { resolveNext = resolve }))

    render(<PeerMonitorReport targets={[]} />)
    expect(await screen.findByText('价格从 20 调整到 18')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '近 90 天' }))
    expect(screen.queryByText('价格从 20 调整到 18')).toBeNull()
    expect(screen.queryByText('42')).toBeNull()
    expect(screen.getByText(/正在加载累计报告/)).toBeTruthy()

    resolveNext?.(makeReport({ scope: { days: 90, trackedSince: Date.parse('2026-01-01T00:00:00Z') / 1000, generatedAt: Date.now() / 1000, timezone: 'UTC' } }))
    expect(await screen.findByText('价格从 20 调整到 18')).toBeTruthy()
  })

  it('shows empty and error states', async () => {
    reportApi.getPeerMonitorReport.mockResolvedValueOnce(makeReport({ events: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 } }))
    const view = render(<PeerMonitorReport targets={[]} />)
    expect(await screen.findByText('当前筛选条件下没有事件')).toBeTruthy()

    reportApi.getPeerMonitorReport.mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: '近 90 天' }))
    expect((await screen.findByRole('alert')).textContent).toContain('累计报告暂时无法加载')
    view.unmount()
  })
})
