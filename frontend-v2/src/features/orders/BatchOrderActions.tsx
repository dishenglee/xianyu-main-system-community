import { useMemo, useState } from 'react'
import { AlertCircle, Check, LoaderCircle, PackageCheck, Send, X } from 'lucide-react'
import { orderConsign, orderConsignDummy, remindReceipt } from '../../api/orders'
import { expressList } from './orderUtils'
import { isWaitReceiveOrder, isWaitSendOrder } from './orderStatus'

type OrderRow = Record<string, unknown> & {
  _uid: string
  status?: unknown
  statusText?: unknown
  orderStatusText?: unknown
  statusStr?: unknown
}
type Result = { key: string; action: 'ship' | 'remind'; ok: boolean; message: string }
const orderIdOf = (order: OrderRow) => String(order.bizOrderId || order.orderId || '')
const keyOf = (order: OrderRow) => `${order._uid}:${orderIdOf(order)}`

export function BatchOrderActions({
  orders,
  onClose,
  onComplete,
}: {
  orders: OrderRow[]
  onClose: () => void
  onComplete: (succeeded: OrderRow[]) => void | Promise<void>
}) {
  const [mode, setMode] = useState<'ship' | 'remind'>('ship')
  const [shipMode, setShipMode] = useState<'express' | 'dummy'>('express')
  const [companyCode, setCompanyCode] = useState(expressList[0].code)
  const [companyName, setCompanyName] = useState(expressList[0].name)
  const [carriers, setCarriers] = useState<Record<string, { code: string; name: string }>>({})
  const [mailNos, setMailNos] = useState<Record<string, string>>({})
  const [results, setResults] = useState<Record<string, Result>>({})
  const [busy, setBusy] = useState(false)
  const shippable = useMemo(() => orders.filter(isWaitSendOrder), [orders])
  const remindable = useMemo(() => orders.filter(isWaitReceiveOrder), [orders])
  const selected = mode === 'ship' ? shippable : remindable

  async function runBatch(onlyFailed = false) {
    const action = mode
    const pending = selected.filter(order => !onlyFailed || (results[keyOf(order)]?.action === action && !results[keyOf(order)]?.ok))
    const succeededThisRun: OrderRow[] = []
    setBusy(true)
    try {
      for (const order of pending) {
        const key = keyOf(order)
        try {
          if (mode === 'remind') {
            await remindReceipt(order._uid, orderIdOf(order))
          } else if (shipMode === 'dummy') {
            await orderConsignDummy(order._uid, orderIdOf(order))
          } else {
            const mailNo = String(mailNos[key] || '').trim()
            if (!mailNo) throw new Error('请填写物流单号')
            const carrier = carriers[key] || { code: companyCode, name: companyName }
            await orderConsign(order._uid, orderIdOf(order), carrier.code, carrier.name, mailNo)
          }
          succeededThisRun.push(order)
          setResults(current => ({ ...current, [key]: { key, action, ok: true, message: '成功' } }))
        } catch (error) {
          setResults(current => ({
            ...current,
            [key]: { key, action, ok: false, message: error instanceof Error ? error.message : '操作失败' },
          }))
        }
      }
      if (succeededThisRun.length) await onComplete(succeededThisRun)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="surface-card overflow-hidden rounded-xl border" style={{ borderColor: 'var(--control-border)' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2 text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>
          <PackageCheck className="h-4 w-4" style={{ color: 'var(--primary)' }} />批量订单操作
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1.5" aria-label="关闭批量操作"><X className="h-4 w-4" /></button>
      </div>
      <div className="space-y-3 p-3">
        <div className="flex gap-1 rounded-lg p-1" style={{ background: 'var(--surface-soft)' }}>
          <button type="button" onClick={() => setMode('ship')} className="flex-1 rounded-md px-2 py-1.5 text-[11px]" style={{ background: mode === 'ship' ? 'var(--surface-card)' : 'transparent', color: 'var(--text-main)' }}>批量发货 · 待发货 {shippable.length}</button>
          <button type="button" onClick={() => setMode('remind')} className="flex-1 rounded-md px-2 py-1.5 text-[11px]" style={{ background: mode === 'remind' ? 'var(--surface-card)' : 'transparent', color: 'var(--text-main)' }}>提醒收货 · 待收货 {remindable.length}</button>
        </div>
        {mode === 'ship' ? (
          <>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShipMode('express')} className="rounded-md border px-2.5 py-1.5 text-[11px]" style={{ borderColor: shipMode === 'express' ? 'var(--primary)' : 'var(--control-border)', color: 'var(--text-main)' }}>物流发货</button>
              <button type="button" onClick={() => setShipMode('dummy')} className="rounded-md border px-2.5 py-1.5 text-[11px]" style={{ borderColor: shipMode === 'dummy' ? 'var(--primary)' : 'var(--control-border)', color: 'var(--text-main)' }}>无需物流</button>
            </div>
            {shipMode === 'express' ? (
              <label className="grid max-w-sm gap-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                默认承运商（可逐单修改）
                <select value={companyCode} onChange={event => {
                  const carrier = expressList.find(item => item.code === event.target.value)
                  setCompanyCode(carrier?.code || '')
                  setCompanyName(carrier?.name || '')
                }} className="rounded-md border px-2 py-1.5 text-[12px]" style={{ background: 'var(--surface-card)', borderColor: 'var(--control-border)', color: 'var(--text-main)' }}>
                  {expressList.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                </select>
              </label>
            ) : null}
          </>
        ) : <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>仅对待收货订单发送提醒。</p>}
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {selected.map(order => {
            const key = keyOf(order)
            const result = results[key]?.action === mode ? results[key] : undefined
            return (
              <div key={key} className="rounded-lg border px-2.5 py-2" style={{ borderColor: result?.ok ? 'var(--status-success-text)' : 'var(--control-border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium" style={{ color: 'var(--text-main)' }}>{String(order.title || order.itemTitle || '订单')}</p>
                    <p className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>{String(order._nick || '账号')} · {orderIdOf(order)}</p>
                  </div>
                  {result ? <span className="inline-flex shrink-0 items-center gap-1 text-[10px]" style={{ color: result.ok ? 'var(--status-success-text)' : 'var(--status-danger-text)' }}>{result.ok ? <Check className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}{result.message}</span> : null}
                </div>
                {mode === 'ship' && shipMode === 'express' ? (
                  <div className="mt-2 grid grid-cols-[minmax(0,110px)_minmax(0,1fr)] gap-2">
                    <select aria-label={`${orderIdOf(order)}承运商`} value={carriers[key]?.code || companyCode} onChange={event => {
                      const carrier = expressList.find(item => item.code === event.target.value)
                      if (carrier) setCarriers(current => ({ ...current, [key]: carrier }))
                    }} className="min-w-0 rounded-md border px-2 py-1.5 text-[10px]" style={{ background: 'var(--surface-card)', borderColor: 'var(--control-border)', color: 'var(--text-main)' }}>
                      {expressList.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                    </select>
                    <input aria-label={`${orderIdOf(order)}物流单号`} value={mailNos[key] || ''} onChange={event => setMailNos(current => ({ ...current, [key]: event.target.value }))} placeholder="填写此订单物流单号" className="min-w-0 rounded-md border px-2 py-1.5 text-[11px]" style={{ background: 'var(--surface-card)', borderColor: 'var(--control-border)', color: 'var(--text-main)' }} />
                  </div>
                ) : null}
              </div>
            )
          })}
          {!selected.length ? <p className="py-4 text-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>当前选择里没有符合此操作状态的订单。</p> : null}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          {Object.values(results).some(result => result.action === mode && !result.ok) ? <button type="button" disabled={busy} onClick={() => void runBatch(true)} className="rounded-md border px-3 py-2 text-[11px] disabled:opacity-50" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)' }}>重试失败项</button> : null}
          <button type="button" disabled={busy || !selected.length} onClick={() => void runBatch()} className="btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-[11px] disabled:opacity-50">{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : mode === 'ship' ? <PackageCheck className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}{mode === 'ship' ? '逐单发货' : '逐单提醒收货'}</button>
        </div>
      </div>
    </div>
  )
}
