import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  orderConsign: vi.fn(),
  orderConsignDummy: vi.fn(),
  remindReceipt: vi.fn(),
}))

vi.mock('../../api/orders', () => api)

import { BatchOrderActions } from './BatchOrderActions'

const pendingSend = {
  _uid: 'uid-1', _nick: '账号一', bizOrderId: 'SEND-1', title: '待发货商品',
  status: 'WAIT_SELLER_SEND', statusText: '等待卖家发货',
}
const pendingReceive = {
  _uid: 'uid-2', _nick: '账号二', bizOrderId: 'RECEIVE-1', title: '待收货商品',
  status: 'WAIT_BUYER_CONFIRM', statusText: '已发货',
}

describe('BatchOrderActions', () => {
  beforeEach(() => {
    api.orderConsign.mockReset().mockResolvedValue({ success: true })
    api.orderConsignDummy.mockReset().mockResolvedValue({ success: true })
    api.remindReceipt.mockReset().mockResolvedValue({ success: true })
  })

  it('keeps shipment and receipt reminder actions limited to matching order statuses', async () => {
    render(<BatchOrderActions orders={[pendingSend, pendingReceive]} onClose={vi.fn()} onComplete={vi.fn()} />)
    expect(screen.getByText('待发货商品')).toBeTruthy()
    expect(screen.queryByText('待收货商品')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /提醒收货/ }))
    expect(screen.getByText('待收货商品')).toBeTruthy()
    expect(screen.queryByText('待发货商品')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '逐单提醒收货' }))

    await waitFor(() => expect(api.remindReceipt).toHaveBeenCalledWith('uid-2', 'RECEIVE-1'))
    expect(api.orderConsign).not.toHaveBeenCalled()
  })

  it('uses a separate tracking number per order and reports partial success', async () => {
    api.orderConsign.mockRejectedValueOnce(new Error('物流服务暂不可用')).mockResolvedValueOnce({ success: true })
    const onComplete = vi.fn()
    const secondOrder = { ...pendingSend, _uid: 'uid-3', bizOrderId: 'SEND-2', title: '第二件商品' }
    render(<BatchOrderActions orders={[pendingSend, secondOrder]} onClose={vi.fn()} onComplete={onComplete} />)
    fireEvent.change(screen.getByLabelText('SEND-1物流单号'), { target: { value: 'TRACK-1' } })
    fireEvent.change(screen.getByLabelText('SEND-2物流单号'), { target: { value: 'TRACK-2' } })
    fireEvent.click(screen.getByRole('button', { name: '逐单发货' }))

    await waitFor(() => expect(api.orderConsign).toHaveBeenCalledTimes(2))
    expect(api.orderConsign).toHaveBeenNthCalledWith(1, 'uid-1', 'SEND-1', expect.any(String), expect.any(String), 'TRACK-1')
    expect(api.orderConsign).toHaveBeenNthCalledWith(2, 'uid-3', 'SEND-2', expect.any(String), expect.any(String), 'TRACK-2')
    expect(onComplete).toHaveBeenCalledWith([secondOrder])
    expect(screen.getByText('物流服务暂不可用')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '重试失败项' }))
    await waitFor(() => expect(api.orderConsign).toHaveBeenCalledTimes(3))
    expect(api.orderConsign).toHaveBeenLastCalledWith('uid-1', 'SEND-1', expect.any(String), expect.any(String), 'TRACK-1')
    expect(onComplete).toHaveBeenLastCalledWith([pendingSend])
  })
})
