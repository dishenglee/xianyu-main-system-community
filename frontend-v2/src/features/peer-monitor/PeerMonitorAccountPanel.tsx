import { useEffect, useState } from 'react'
import { AlertCircle, ArrowUpRight, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getPeerMonitorTarget } from '../../api/peerMonitor'
import { eventMeta, formatTime, listFromResponse, statusMeta, valueOf, type PeerRecord } from './peerMonitorUtils'
import { summarizeSnapshot } from './peerMonitorReportModel'

type Props = {
  target: PeerRecord
  refreshKey: number
}

export function PeerMonitorAccountPanel({ target, refreshKey }: Props) {
  const id = String(valueOf(target, 'id', 'targetId'))
  const name = String(valueOf(target, 'sellerNick', 'sellerName') || '未命名同行账号')
  const [detail, setDetail] = useState<PeerRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let current = true
    setLoading(true)
    setError('')
    setDetail(null)
    void getPeerMonitorTarget(id)
      .then(value => {
        if (current) setDetail(value && typeof value === 'object' ? value as PeerRecord : {})
      })
      .catch(() => {
        if (current) setError('账号变化暂时无法加载，请重试。')
      })
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => { current = false }
  }, [id, refreshKey, retryKey])

  const fetchedEvents = listFromResponse(detail, ['events', 'changes', 'eventList'])
  const events = fetchedEvents
    .filter(event => !['baseline', 'refresh'].includes(String(valueOf(event, 'type', 'eventType') || '').toLowerCase()))
    .sort((left, right) => eventTimestamp(right) - eventTimestamp(left))
  const limited = fetchedEvents.length >= 100
  const monitorStatus = target.snapshotState === 'pending' ? statusMeta('pending') : statusMeta(target.status)
  const enforcement = valueOf(target, 'accountEnforcementStatus')
  const enforcementLabel = enforcement === 'disposed'
    ? '账号已被处置'
    : enforcement === 'unknown'
      ? '状态未知'
      : enforcement === 'normal'
        ? '账号状态正常'
        : ''
  const enforcementStyle = enforcement === 'disposed'
    ? { background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }
    : enforcement === 'unknown'
      ? { background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }
      : { background: 'var(--status-success-bg)', color: 'var(--status-success-text)' }

  return (
    <section className="surface-card min-w-0 overflow-hidden rounded-xl" aria-label={`${name}变化详情`}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4">
        <div className="min-w-0">
          <p className="text-[10px] font-medium" style={{ color: 'var(--text-secondary)' }}>所选同行账号</p>
          <h2 className="mt-1 truncate text-[15px] font-semibold" style={{ color: 'var(--text-main)' }}>{name}</h2>
          <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {valueOf(target, 'activeItemCount', 'itemCount') ?? '—'} 件公开宝贝
            <span className="mx-1.5" aria-hidden="true">·</span>
            今日 {valueOf(target, 'changeCountToday', 'todayChanges') ?? '—'} 条变化
          </p>
        </div>
        <Link
          to={`/peer-monitor/targets/${encodeURIComponent(id)}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium"
          style={{ color: 'var(--primary)', background: 'var(--primary-light)' }}
        >
          查看完整历史 <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-y px-4 py-2.5" style={{ borderColor: 'var(--border-subtle)', background: 'var(--surface-soft)' }}>
        <span className="rounded-full px-2.5 py-1 text-[10px] font-medium" style={statusStyle(monitorStatus.tone)}>{monitorStatus.label}</span>
        {enforcementLabel ? <span className="rounded-full px-2.5 py-1 text-[10px] font-medium" style={enforcementStyle}>{enforcementLabel}</span> : null}
        <span className="ml-auto text-[10px]" style={{ color: 'var(--text-secondary)' }}>最近成功采集 {formatTime(valueOf(target, 'lastSuccessAt'))}</span>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>最近变化</h3>
          <p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>仅展示已采集到的变化记录</p>
        </div>
        {loading ? <RefreshCw className="h-4 w-4 animate-spin" style={{ color: 'var(--text-secondary)' }} aria-label="正在加载变化" /> : null}
      </div>
      {!error && !loading && limited ? <p className="mx-4 mb-2 rounded-md px-2.5 py-2 text-[10px]" role="status" style={{ background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }}>变化预览最多读取 100 条，请进入账号历史页查看其他监控资料。</p> : null}

      {error ? (
        <div className="mx-4 mb-4 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2.5 text-[11px]" role="alert" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }}>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setRetryKey(value => value + 1)} className="underline">重试</button>
        </div>
      ) : loading ? (
        <div className="px-4 pb-6 text-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>正在读取账号变化…</div>
      ) : events.length ? (
        <>
          <ol className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {events.slice(0, 8).map((event, index) => <ChangeEvent key={String(valueOf(event, 'id', 'eventId') || index)} event={event} />)}
          </ol>
          {events.length > 8 ? <div className="border-t px-4 py-2 text-center text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>显示最近 8 条，共读取 {events.length} 条</div> : null}
        </>
      ) : (
        <div className="px-4 pb-6 text-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>该账号暂时没有变化记录。监控建立基线后，后续采集到的变化会显示在这里。</div>
      )}
    </section>
  )
}

function ChangeEvent({ event }: { event: PeerRecord }) {
  const type = valueOf(event, 'type', 'eventType')
  const meta = eventMeta(type)
  const entityType = String(valueOf(event, 'entityType') || '').toLowerCase()
  const isItemEntity = entityType.includes('item')
  const itemTitle = isItemEntity ? snapshotTitle(event.current) || snapshotTitle(event.previous) : ''
  const entityId = valueOf(event, 'entityId') ?? (isItemEntity ? valueOf(event, 'itemId') : undefined)
  const entityLabel = entityTypeLabel(entityType, isItemEntity)
  const summary = valueOf(event, 'summary', 'description', 'message', 'title') || '同行账号发生变化'
  const previous = snapshotText(event.previous ?? event.previousValue)
  const current = snapshotText(event.current ?? event.currentValue)

  return (
    <li className="px-4 py-3">
      <div className="flex min-w-0 items-start gap-2">
        <span className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium" style={statusStyle(meta.tone)}>{meta.label}</span>
        <p className="min-w-0 flex-1 text-[11px] leading-5" style={{ color: 'var(--text-main)' }}>{summary}</p>
        <time className="shrink-0 text-[9px]" style={{ color: 'var(--text-secondary)' }}>{formatTime(valueOf(event, 'createdAt', 'occurredAt', 'at'))}</time>
      </div>
      {(entityType || itemTitle || entityId) ? <p className="mt-1 truncate pl-1 text-[10px]" style={{ color: 'var(--text-secondary)' }}>{entityLabel}{itemTitle ? `：${itemTitle}` : isItemEntity ? '：未命名商品' : ''}{entityId ? ` · ID ${entityId}` : ''}</p> : null}
      {previous || current ? <p className="mt-1 break-words pl-1 text-[10px] leading-4" style={{ color: 'var(--text-secondary)' }}>{previous || '—'} <span aria-hidden="true">→</span> {current || '—'}</p> : null}
    </li>
  )
}

function entityTypeLabel(entityType: string, isItemEntity: boolean) {
  if (isItemEntity) return '商品'
  const labels: Record<string, string> = {
    account: '账号',
    profile: '主页资料',
    review: '评价',
    timeline: '公开动态',
  }
  return labels[entityType] || entityType || '关联对象'
}

function snapshotTitle(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const record = value as Record<string, unknown>
  const title = record.title ?? record.itemTitle ?? record.name
  return typeof title === 'string' ? title : ''
}

function snapshotText(value: unknown) {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'object') return summarizeSnapshot(value) || '资料已更新'
  return String(value)
}

function eventTimestamp(event: PeerRecord) {
  const value = valueOf(event, 'createdAt', 'occurredAt', 'at')
  if (value === null) return 0
  const numeric = Number(value)
  const date = Number.isFinite(numeric) && numeric > 0
    ? new Date(numeric < 1e12 ? numeric * 1000 : numeric)
    : new Date(String(value))
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

function statusStyle(tone: string) {
  if (tone === 'success') return { background: 'var(--status-success-bg)', color: 'var(--status-success-text)' }
  if (tone === 'warning') return { background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }
  if (tone === 'danger') return { background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }
  if (tone === 'info') return { background: 'var(--primary-light)', color: 'var(--primary)' }
  return { background: 'var(--surface-control)', color: 'var(--text-secondary)' }
}
