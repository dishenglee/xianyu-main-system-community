import { useEffect, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { getPeerMonitorReport, type PeerMonitorReport as PeerMonitorReportData, type PeerMonitorReportDays } from '../../api/peerMonitor'
import { entityTypeLabel, eventMeta } from './peerMonitorUtils'
import { compactPeriodLabel, formatReportDate, rangeDelta, summarizeSnapshot, PEER_REPORT_RANGES } from './peerMonitorReportModel'

type TargetOption = { id: string; name: string }

export function PeerMonitorReport({ targets }: { targets: TargetOption[] }) {
  const [days, setDays] = useState<PeerMonitorReportDays>(30)
  const [targetId, setTargetId] = useState('')
  const [eventType, setEventType] = useState('')
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [report, setReport] = useState<PeerMonitorReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    void getPeerMonitorReport({ days, page, pageSize: 20, targetId: targetId ? Number(targetId) : undefined, eventType: eventType || undefined })
      .then(data => { if (current) setReport(data) })
      .catch(() => { if (current) setError('累计报告暂时无法加载，请重试。') })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [days, eventType, page, reloadKey, targetId])

  const beginQuery = () => { setLoading(true); setError(''); setReport(null) }
  const changeDays = (next: PeerMonitorReportDays) => { beginQuery(); setDays(next); setPage(1) }
  const changeTarget = (next: string) => { beginQuery(); setTargetId(next); setPage(1) }
  const changeType = (next: string) => { beginQuery(); setEventType(next); setPage(1) }
  const changePage = (next: number) => { beginQuery(); setPage(next) }
  const retry = () => { beginQuery(); setReloadKey(value => value + 1) }
  const summary = report?.summary
  const delta = summary && days !== 'all' ? rangeDelta(summary.rangeChanges, summary.previousRangeChanges) : null

  return <section className="surface-card rounded-2xl p-4 md:p-5 space-y-4" aria-label="同行累计变化分析">
    <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <h2 className="text-[16px] font-semibold" style={{ color: 'var(--text-main)' }}>累计变化分析</h2>
        <p className="mt-1 text-[11px] leading-5" style={{ color: 'var(--text-secondary)' }}>
      {report?.scope.trackedSince
            ? `监控数据自 ${formatReportDate(report.scope.trackedSince, report.scope.timezone)} 起；此前历史未纳入监控，不代表完整历史。`
            : '累计数据仅覆盖已开始监控后的记录，不包含监控开始前的历史。'}
        </p>
      </div>
      <div className="inline-flex w-fit shrink-0 rounded-lg border p-0.5" role="group" aria-label="报告统计范围" style={{ borderColor: 'var(--control-border)', background: 'var(--surface-soft)' }}>
        {PEER_REPORT_RANGES.map(range => <button key={String(range.value)} type="button" aria-pressed={days === range.value} onClick={() => changeDays(range.value)} className="rounded-md px-3 py-1.5 text-[11px] font-medium" style={{ background: days === range.value ? 'var(--surface-card)' : 'transparent', color: days === range.value ? 'var(--text-main)' : 'var(--text-secondary)' }}>{range.label}</button>)}
      </div>
    </header>

    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <Metric label="监控以来累计事件" value={summary?.allTimeChanges} detail={summary ? `${summary.targetCount} 个同行账号 · 已监控 ${summary.trackedDays} 天` : undefined} />
      <Metric label={days === 'all' ? '累计区间事件' : `所选区间事件（${days} 天）`} value={summary?.rangeChanges} detail={delta?.label} />
      {days === 'all' ? <Metric label="当前监控账号" value={summary?.activeTargetCount} detail={`共监控 ${summary?.targetCount ?? '—'} 个账号`} /> : <Metric label="前一区间事件" value={summary?.previousRangeChanges} detail={delta?.label} />}
    </div>

    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>类型分布及账号、商品排行按监控以来累计统计；趋势和明细按所选范围统计。</p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="按同行账号筛选事件" value={targetId} onChange={event => changeTarget(event.target.value)} className="min-w-0 max-w-full rounded-lg border px-2.5 py-2 text-[11px]" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)', background: 'var(--surface-card)' }}>
          <option value="">全部账号</option>
          {targets.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
        </select>
        <select aria-label="按变化类型筛选事件" value={eventType} onChange={event => changeType(event.target.value)} className="min-w-0 max-w-full rounded-lg border px-2.5 py-2 text-[11px]" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)', background: 'var(--surface-card)' }}>
          <option value="">全部变化类型</option>
          {(report?.typeBreakdown ?? []).map(item => <option key={item.type} value={item.type}>{eventMeta(item.type).label}（{item.count}）</option>)}
        </select>
      </div>
    </div>

    {error ? <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-[12px]" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }}><AlertCircle className="h-4 w-4 shrink-0" />{error}<button type="button" className="ml-auto underline" onClick={retry}>重试</button></div> : null}
    {loading && !report ? <div className="py-8 text-center text-[12px]" style={{ color: 'var(--text-secondary)' }}><RefreshCw className="mr-1 inline h-4 w-4 animate-spin" />正在加载累计报告…</div> : null}
    {!error && report ? <>
      <div className="grid gap-3 xl:grid-cols-2">
        <BreakdownPanel report={report} />
        <TrendPanel report={report} days={days} />
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <RankingPanel title="累计变化最多的账号" kind="account" rows={report.accountRanking} />
        <RankingPanel title="累计变化最多的商品" kind="item" rows={report.itemRanking} />
      </div>
      <EventList report={report} loading={loading} page={page} onPage={changePage} />
    </> : null}
  </section>
}

function Metric({ label, value, detail }: { label: string; value?: number; detail?: string }) {
  return <div className="rounded-lg border px-3 py-3" style={{ borderColor: 'var(--border-subtle)', background: 'var(--surface-soft)' }}><div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{label}</div><div className="mt-1 text-[21px] font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>{value ?? '—'}</div><div className="mt-1 min-h-4 text-[10px]" style={{ color: 'var(--text-secondary)' }}>{detail || '\u00a0'}</div></div>
}

function BreakdownPanel({ report }: { report: PeerMonitorReportData }) {
  const max = Math.max(1, ...report.typeBreakdown.map(entry => entry.count))
  return <section className="min-w-0 rounded-lg border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
    <h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>累计变化类型分布</h3>
    {report.typeBreakdown.length ? <div className="mt-3 space-y-2">{report.typeBreakdown.map(entry => <div key={entry.type} className="grid grid-cols-[82px_minmax(0,1fr)_42px] items-center gap-2 text-[10px]"><span className="truncate" style={{ color: 'var(--text-secondary)' }}>{eventMeta(entry.type).label}</span><div className="h-2 overflow-hidden rounded-full" style={{ background: 'var(--surface-control)' }}><div className="h-full rounded-full" style={{ width: `${Math.max(4, entry.count / max * 100)}%`, background: 'var(--primary)' }} /></div><span className="text-right tabular-nums" style={{ color: 'var(--text-main)' }}>{entry.count}</span></div>)}</div> : <PanelEmpty>当前没有类型统计</PanelEmpty>}
  </section>
}

function TrendPanel({ report, days }: { report: PeerMonitorReportData; days: PeerMonitorReportDays }) {
  const max = Math.max(1, ...report.trend.map(entry => entry.count))
  return <section className="min-w-0 rounded-lg border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
    <h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>{days === 'all' ? '累计月度趋势' : '区间变化趋势'}</h3>
    {report.trend.length ? <div className="mt-3 overflow-x-auto pb-1"><div className="flex h-28 min-w-[560px] items-end gap-1 border-b px-1" style={{ borderColor: 'var(--border-subtle)' }}>{report.trend.map(point => <div key={point.period} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${point.period} · ${point.count} 条`}><span className="text-[9px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>{point.count || ''}</span><div className="w-full max-w-4 rounded-t-sm" style={{ height: `${Math.max(point.count ? 6 : 1, point.count / max * 66)}%`, background: point.count ? 'var(--primary)' : 'var(--surface-control)' }} /><span className="w-full truncate text-center text-[8px]" style={{ color: 'var(--text-tertiary)' }}>{compactPeriodLabel(point.period, days)}</span></div>)}</div></div> : <PanelEmpty>当前区间没有趋势数据</PanelEmpty>}
  </section>
}

function RankingPanel({ title, kind, rows }: { title: string; kind: 'account' | 'item'; rows: PeerMonitorReportData['accountRanking'] | PeerMonitorReportData['itemRanking'] }) {
  return <section className="min-w-0 rounded-lg border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
    <h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>{title}</h3>
    {rows.length ? <ol className="mt-2 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>{rows.slice(0, 10).map((row, index) => {
      const label = kind === 'account' ? (row as PeerMonitorReportData['accountRanking'][number]).sellerName : (row as PeerMonitorReportData['itemRanking'][number]).title
      const lastEventAt = row.lastEventAt
      const key = kind === 'account' ? (row as PeerMonitorReportData['accountRanking'][number]).targetId : `${row.targetId}:${(row as PeerMonitorReportData['itemRanking'][number]).itemId}`
      return <li key={key} className="flex min-w-0 items-center gap-2 py-2 text-[11px]"><span className="w-5 shrink-0 text-center tabular-nums" style={{ color: 'var(--text-tertiary)' }}>{index + 1}</span><span className="min-w-0 flex-1 truncate" style={{ color: 'var(--text-main)' }}>{label || (kind === 'account' ? '未命名账号' : '未命名商品')}</span><span className="shrink-0 tabular-nums font-medium" style={{ color: 'var(--text-main)' }}>{row.eventCount} 条</span><span className="hidden shrink-0 text-[9px] sm:block" style={{ color: 'var(--text-tertiary)' }}>最近 {reportDateTime(lastEventAt)}</span></li>
    })}</ol> : <PanelEmpty>暂无累计排行数据</PanelEmpty>}
  </section>
}

function EventList({ report, loading, page, onPage }: { report: PeerMonitorReportData; loading: boolean; page: number; onPage: (page: number) => void }) {
  return <section className="min-w-0 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
    <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}><div><h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>变化事件明细</h3><p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>共 {report.pagination.total} 条 · 每页 {report.pagination.pageSize} 条</p></div>{loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--text-secondary)' }} /> : null}</header>
    {report.events.length ? <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>{report.events.map(event => <article key={event.id} className="grid min-w-0 gap-1.5 px-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(180px,0.7fr)_130px] md:items-center"><div className="min-w-0"><div className="flex min-w-0 items-center gap-1.5"><span className="shrink-0 rounded px-1.5 py-0.5 text-[9px]" style={{ background: 'var(--surface-control)', color: 'var(--text-secondary)' }}>{eventMeta(event.type).label}</span><span className="truncate text-[11px] font-medium" style={{ color: 'var(--text-main)' }}>{event.sellerName || '未知同行账号'}</span></div><p className="mt-1 truncate text-[11px]" title={event.summary || event.title} style={{ color: 'var(--text-secondary)' }}>{event.summary || event.title || '发生变化'}</p></div><div className="min-w-0 text-[10px]" style={{ color: 'var(--text-secondary)' }}><span className="block truncate">{entityTypeLabel(event.entityType)}{event.entityId ? ` ${event.entityId}` : ''}</span>{event.previous != null || event.current != null ? <span className="mt-1 block break-words">{summarizeSnapshot(event.previous) || '—'} → {summarizeSnapshot(event.current) || '—'}</span> : null}</div><time className="text-[10px] md:text-right" style={{ color: 'var(--text-tertiary)' }}>{reportDateTime(event.createdAt)}</time></article>)}</div> : <PanelEmpty>当前筛选条件下没有事件</PanelEmpty>}
    <footer className="flex items-center justify-between gap-2 border-t px-3 py-2" style={{ borderColor: 'var(--border-subtle)' }}><span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>第 {report.pagination.page} / {Math.max(1, report.pagination.totalPages)} 页</span><div className="flex items-center gap-1"><button type="button" aria-label="上一页" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)} className="rounded-md border p-1.5 disabled:opacity-40" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)' }}><ChevronLeft className="h-3.5 w-3.5" /></button><button type="button" aria-label="下一页" disabled={page >= report.pagination.totalPages || loading} onClick={() => onPage(page + 1)} className="rounded-md border p-1.5 disabled:opacity-40" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)' }}><ChevronRight className="h-3.5 w-3.5" /></button></div></footer>
  </section>
}

function PanelEmpty({ children }: { children: string }) { return <p className="py-6 text-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>{children}</p> }

function reportDateTime(value: number | string | null | undefined) {
  if (!value) return '—'
  const numeric = Number(value)
  const date = new Date(Number.isFinite(numeric) && numeric > 0 ? numeric * 1000 : String(value))
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
