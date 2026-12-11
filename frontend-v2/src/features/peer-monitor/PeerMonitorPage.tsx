import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, AlertCircle, ChevronDown, ChevronRight, Pause, Play, RefreshCw, Search, Users, type LucideIcon } from 'lucide-react'
import { getPeerMonitorTarget, listPeerMonitorTargets, refreshPeerMonitorTarget, updatePeerMonitorTarget } from '../../api/peerMonitor'
import { EmptyState } from '../../components/EmptyState'
import { SafeRemoteImage } from '../messages/SafeRemoteImage'
import { PeerMonitorReport } from './PeerMonitorReport'
import { PeerMonitorTabs } from './PeerMonitorTabs'
import { entityTypeLabel, eventMeta, formatTime, listFromResponse, statusMeta, valueOf, type PeerRecord } from './peerMonitorUtils'

export default function PeerMonitorPage() {
  const navigate = useNavigate(); const [targets, setTargets] = useState<PeerRecord[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [busyId, setBusyId] = useState(''); const [linkInput, setLinkInput] = useState('')
  const load = useCallback(async () => { setLoading(true); setError(''); try { setTargets(listFromResponse(await listPeerMonitorTargets())) } catch { setError('同行监控数据暂时无法加载，请稍后重试') } finally { setLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(() => { void load() }, 0); return () => window.clearTimeout(timer) }, [load])
  const recordRequest = async (id: string) => { setBusyId(id); try { await refreshPeerMonitorTarget(id); await load() } catch { setError('记录刷新请求失败，请稍后再试') } finally { setBusyId('') } }
  const toggle = async (target: PeerRecord) => { const id = String(valueOf(target, 'id', 'targetId')); setBusyId(id); try { await updatePeerMonitorTarget(id, { status: target.status === 'paused' ? 'active' : 'paused' }); await load() } catch { setError('监控状态更新失败，请稍后再试') } finally { setBusyId('') } }
  const hasTodayChanges = targets.some(target => valueOf(target, 'changeCountToday', 'todayChanges') !== null)
  const totalChanges = hasTodayChanges ? targets.reduce((sum, target) => sum + Number(valueOf(target, 'changeCountToday', 'todayChanges') || 0), 0) : null
  const abnormal = targets.filter(target => target.status === 'error' || target.status === 'failed').length
  const summaryCards: Array<[LucideIcon, string | number, string]> = [[Users, targets.length, '已监控账号'], [Activity, totalChanges ?? '—', '今日变化事件'], [AlertCircle, abnormal, '监控异常']]
  return <div className="h-full flex flex-col"><PeerMonitorTabs /><div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 space-y-4">
    <section className="surface-card rounded-2xl px-4 py-4 md:px-5"><h1 className="text-[18px] font-semibold" style={{ color: 'var(--text-main)' }}>同行账号监控</h1></section>
    <LinkImport value={linkInput} onChange={setLinkInput} onImport={() => navigate(`/peer-monitor/import?link=${encodeURIComponent(linkInput.trim())}`)} onSearch={() => navigate('/peer-monitor/search')} onReload={() => void load()} loading={loading} />
    <section className="grid grid-cols-3 gap-2 md:gap-3">{summaryCards.map(([Icon, value, label]) => <div key={label} className="surface-card rounded-xl p-3 md:p-4"><Icon className="w-4 h-4 mb-3" style={{ color: 'var(--primary)' }} /><div className="text-[20px] font-semibold" style={{ color: 'var(--text-main)' }}>{value}</div><div className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{label}</div></div>)}</section>
    <PeerMonitorReport targets={targets.map(target => ({ id: String(valueOf(target, 'id', 'targetId')), name: String(valueOf(target, 'sellerNick', 'sellerName') || '未命名同行账号') }))} />
    {error ? <div className="rounded-xl px-3 py-2 text-[12px] flex gap-2" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }}><AlertCircle className="w-4 h-4 shrink-0" />{error}</div> : null}
    {loading ? <div className="py-20 text-center text-[13px]" style={{ color: 'var(--text-secondary)' }}><RefreshCw className="w-4 h-4 animate-spin inline mr-2" />加载监控数据…</div> : !targets.length ? <EmptyState icon={Users} title="还没有监控同行账号" description="可搜索商品或导入同行主页链接，再把同行账号加入监控。" action={<Link to="/peer-monitor/search" className="btn-primary px-4 py-2 text-[12px]">搜索商品</Link>} /> : <section className="surface-card rounded-2xl overflow-hidden"><div className="hidden md:grid grid-cols-[minmax(210px,1.3fr)_100px_110px_130px_150px_170px] gap-3 px-5 py-3 border-b text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}><span>同行账号</span><span>公开宝贝</span><span>今日变化</span><span>监控状态</span><span>最近成功采集</span><span>操作</span></div><div>{targets.map(target => <TargetRow key={String(valueOf(target, 'id', 'targetId'))} target={target} busy={busyId === String(valueOf(target, 'id', 'targetId'))} onRecord={recordRequest} onToggle={toggle} onOpen={id => navigate(`/peer-monitor/targets/${encodeURIComponent(id)}`)} />)}</div></section>}
  </div></div>
}
function LinkImport({ value, onChange, onImport, onSearch, onReload, loading }: { value: string; onChange: (value: string) => void; onImport: () => void; onSearch: () => void; onReload: () => void; loading: boolean }) { return <section aria-label="同行监控操作" className="surface-card rounded-xl px-3 py-3 flex flex-col gap-2 md:flex-row md:items-center"><div className="flex shrink-0 items-center gap-2"><button type="button" onClick={onSearch} className="btn-primary px-3.5 py-2 text-[12px] inline-flex items-center gap-1.5"><Search className="w-3.5 h-3.5" />搜索商品</button><button type="button" onClick={onReload} className="px-3 py-2 rounded-lg text-[12px] border inline-flex items-center gap-1.5" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)' }}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />重新读取列表</button></div><div className="hidden h-6 w-px md:block" style={{ background: 'var(--border-subtle)' }} /><div className="shrink-0 text-[12px] font-medium" style={{ color: 'var(--text-main)' }}>链接导入</div><div className="flex min-w-0 flex-1 items-center gap-2"><input value={value} onChange={event => onChange(event.target.value)} onKeyDown={event => event.key === 'Enter' && value.trim() && onImport()} className="min-w-0 flex-1 bg-transparent outline-none text-[12px] rounded-lg border px-2.5 py-2" style={{ borderColor: 'var(--control-border)' }} placeholder="粘贴闲鱼商品或同行主页链接" /><button type="button" disabled={!value.trim()} onClick={onImport} className="btn-primary shrink-0 px-3 py-2 text-[12px] disabled:opacity-40">导入</button></div></section> }
function TargetRow({ target, busy, onRecord, onToggle, onOpen }: { target: PeerRecord; busy: boolean; onRecord: (id: string) => Promise<void>; onToggle: (target: PeerRecord) => Promise<void>; onOpen: (id: string) => void }) {
  const id = String(valueOf(target, 'id', 'targetId'))
  const meta = target.snapshotState === 'pending' ? statusMeta('pending') : statusMeta(target.status)
  const sourceItemId = valueOf(target, 'sourceItemId', 'source_item_id')
  const identityNote = [valueOf(target, 'area', 'location'), sourceItemId ? `来源商品 #${sourceItemId}` : null].filter(Boolean).join(' · ') || '账号公开主页'
  const [expanded, setExpanded] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')
  const [todayEvents, setTodayEvents] = useState<PeerRecord[] | null>(null)
  const [reportMayBeTruncated, setReportMayBeTruncated] = useState(false)
  const count = valueOf(target, 'changeCountToday', 'todayChanges')

  const loadTodayEvents = async () => {
    setReportLoading(true)
    setReportError('')
    try {
      const detail = await getPeerMonitorTarget(id)
      const today = utcDateKey(new Date())
      const fetchedEvents = listFromResponse(detail, ['events', 'changes', 'eventList'])
      setReportMayBeTruncated(fetchedEvents.length >= 100)
      const events = fetchedEvents
        .filter((event) => {
          const type = String(valueOf(event, 'type', 'eventType') || '').toLowerCase()
          return type !== 'baseline' && type !== 'refresh' && utcDateKey(new Date(eventTimestamp(event))) === today
        })
        .sort((a, b) => eventTimestamp(b) - eventTimestamp(a))
      setTodayEvents(events)
    } catch {
      setReportError('今日变化报告加载失败，可点击重试。')
    } finally {
      setReportLoading(false)
    }
  }

  const toggleTodayReport = () => {
    const nextExpanded = !expanded
    setExpanded(nextExpanded)
    if (nextExpanded && todayEvents === null && !reportLoading) void loadTodayEvents()
  }

  return <>
    <div className="grid gap-3 px-4 py-4 border-b md:grid-cols-[minmax(210px,1.3fr)_100px_110px_130px_150px_170px] md:items-center" style={{ borderColor: 'var(--border-subtle)' }}>
      <button type="button" onClick={() => onOpen(id)} className="min-w-0 flex items-center text-left gap-3"><Avatar src={valueOf(target, 'sellerAvatar', 'avatar')} name={valueOf(target, 'sellerNick', 'sellerName')} /><span className="min-w-0"><span className="block truncate text-[13px] font-semibold" style={{ color: 'var(--text-main)' }}>{valueOf(target, 'sellerNick', 'sellerName') || '未命名同行账号'}</span><span className="block mt-0.5 text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>{identityNote}</span><EnforcementStatusSummary target={target} /></span></button>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 md:contents">
        <RowDatum label="公开宝贝" value={`${valueOf(target, 'activeItemCount', 'itemCount') ?? '—'} 件`} />
        <div className="min-w-0">
          <span className="block text-[10px] md:hidden" style={{ color: 'var(--text-secondary)' }}>今日变化</span>
          <button type="button" onClick={toggleTodayReport} aria-expanded={expanded} className="inline-flex items-center gap-1 text-left text-[12px] font-medium" style={{ color: 'var(--primary)' }}>
            <span>{count ?? '—'} · 查看今日明细</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
        <RowDatum label="采集状态" value={<StatusPill meta={meta} />} />
        <RowDatum label="最近采集" value={formatTime(valueOf(target, 'lastSuccessAt'))} secondary />
      </div>
      <span className="flex items-center gap-1.5"><button type="button" disabled={busy} onClick={() => void onRecord(id)} className="p-2 rounded-lg" title="立即采集" style={{ color: 'var(--primary)' }}><RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /></button><button type="button" disabled={busy} onClick={() => void onToggle(target)} className="p-2 rounded-lg" title={target.status === 'paused' ? '恢复监控' : '暂停监控'} style={{ color: 'var(--text-secondary)' }}>{target.status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}</button><button type="button" onClick={() => onOpen(id)} className="p-2" title="查看完整历史"><ChevronRight className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} /></button></span>
    </div>
    {expanded ? (
      <section className="border-b px-4 py-3 md:pl-[calc(1rem+3rem)]" style={{ borderColor: 'var(--border-subtle)', background: 'var(--surface-soft)' }} aria-label={`${valueOf(target, 'sellerNick', 'sellerName') || '同行账号'}今日变化报告`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>今日变化明细</h3>
            <p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>按 UTC 日期显示今日变化，与汇总计数口径一致</p>
          </div>
          <button type="button" onClick={() => onOpen(id)} className="text-[11px]" style={{ color: 'var(--primary)' }}>查看完整历史</button>
        </div>
        {reportMayBeTruncated && !reportLoading && !reportError ? <p className="mb-2 rounded-md px-2.5 py-2 text-[11px]" role="status" style={{ background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }}>接口最多返回 100 条记录，本报告可能未包含全部今日变化；请查看完整历史确认。</p> : null}
        {reportLoading ? <div className="py-5 text-center text-[12px]" style={{ color: 'var(--text-secondary)' }}><RefreshCw className="mr-1 inline h-3.5 w-3.5 animate-spin" />正在读取今日变化…</div> : reportError ? (
          <div className="flex flex-wrap items-center gap-2 text-[12px]" role="alert" style={{ color: 'var(--status-danger-text)' }}><span>{reportError}</span><button type="button" onClick={() => void loadTodayEvents()} className="underline">重试</button></div>
        ) : todayEvents?.length ? <div className="grid gap-2 md:grid-cols-2">{todayEvents.map((event, index) => <TodayEventCard key={String(valueOf(event, 'id', 'eventId') || index)} event={event} />)}</div> : (
          <div className="py-4 text-center text-[12px]" style={{ color: 'var(--text-secondary)' }}>今日没有可显示的变化明细。</div>
        )}
      </section>
    ) : null}
  </>
}

function EnforcementStatusSummary({ target }: { target: PeerRecord }) {
  const state = valueOf(target, 'accountEnforcementStatus')
  if (state !== 'normal' && state !== 'disposed' && state !== 'unknown') return null
  const firstDetectedAt = valueOf(target, 'enforcementFirstDetectedAt')
  const episodes = Number(valueOf(target, 'enforcementEpisodeCount') || 0)
  const currentDuration = Number(valueOf(target, 'enforcementCurrentDurationSeconds') || 0)
  const totalDuration = Number(valueOf(target, 'enforcementTotalDurationSeconds') || 0)
  const tone = state === 'disposed'
    ? { background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }
    : state === 'unknown'
      ? { background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }
      : { background: 'var(--status-success-bg)', color: 'var(--status-success-text)' }
  const label = state === 'disposed' ? '账号已被处置' : state === 'unknown' ? '状态未知' : '账号状态正常'
  const hasDetails = firstDetectedAt !== null || episodes > 0 || currentDuration > 0 || totalDuration > 0
  return <span className="mt-1 block min-w-0">
    <span className="inline-flex max-w-full truncate rounded px-1.5 py-0.5 text-[9px] font-medium" style={tone}>{label}</span>
    {hasDetails ? <span className="mt-0.5 block truncate text-[9px] leading-4" style={{ color: 'var(--text-secondary)' }}>
      {firstDetectedAt !== null ? `首次发现 ${formatTime(firstDetectedAt)}` : null}
      {episodes > 0 ? `${firstDetectedAt !== null ? ' · ' : ''}处置 ${episodes} 次` : null}
      {currentDuration > 0 ? ` · 当前 ${formatDurationSeconds(currentDuration)}` : null}
      {totalDuration > 0 ? ` · 累计 ${formatDurationSeconds(totalDuration)}` : null}
    </span> : null}
  </span>
}

function formatDurationSeconds(value: number) {
  const minutes = Math.floor(Math.max(0, value) / 60)
  if (minutes < 1) return '不足 1 分钟'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes % 1440 / 60)
  const remainder = minutes % 60
  return [days ? `${days} 天` : '', hours ? `${hours} 小时` : '', remainder && !days ? `${remainder} 分钟` : ''].filter(Boolean).join(' ') || `${minutes} 分钟`
}

function TodayEventCard({ event }: { event: PeerRecord }) {
  const type = valueOf(event, 'type', 'eventType')
  const meta = eventMeta(type)
  const title = valueOf(event, 'summary', 'description', 'message', 'title') || '同行账号发生变化'
  const entityType = String(valueOf(event, 'entityType') || '').toLowerCase()
  const entityId = valueOf(event, 'entityId', 'itemId')
  const previous = event.previous ?? event.previousValue
  const current = event.current ?? event.currentValue
  const previousSnapshot = asSnapshot(previous)
  const currentSnapshot = asSnapshot(current)
  const itemTitle = entityType.includes('item')
    ? valueOf(currentSnapshot, 'title', 'itemTitle') ?? valueOf(previousSnapshot, 'title', 'itemTitle') ?? valueOf(event, 'itemTitle')
    : valueOf(event, 'itemTitle')
  const changes = eventSnapshotChanges(previous, current, type)
  return <article className="min-w-0 rounded-lg border p-3" style={{ borderColor: 'var(--border-light)', background: 'var(--surface-card)' }}>
    <div className="flex items-start gap-2">
      <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px]" style={eventTone(meta.tone)}>{meta.label}</span>
      <p className="min-w-0 flex-1 text-[12px] leading-5" style={{ color: 'var(--text-main)' }}>{title}</p>
      <time className="shrink-0 text-[10px]" style={{ color: 'var(--text-secondary)' }}>{formatTime(valueOf(event, 'createdAt', 'occurredAt', 'at'))}</time>
    </div>
    {(itemTitle || (entityType.includes('item') && entityId)) ? (
      <div className="mt-2 truncate text-[11px]" style={{ color: 'var(--text-secondary)' }} title={itemTitle ? String(itemTitle) : undefined}>
        商品：{itemTitle || '未命名商品'}{entityId ? ` · ID ${entityId}` : ''}
      </div>
    ) : entityId ? <div className="mt-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{entityTypeLabel(entityType)}：{entityId}</div> : null}
    {changes.length ? <div className="mt-2 space-y-1 rounded-md px-2 py-1.5 text-[11px]" style={{ background: 'var(--surface-soft)' }}>{changes.map(change => <div key={change.label} className="grid grid-cols-[52px_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5"><span style={{ color: 'var(--text-tertiary)' }}>{change.label}</span><span className="min-w-0 break-words" style={{ color: 'var(--text-secondary)' }}>{change.previous ?? '—'}</span><span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>→</span><span className="min-w-0 break-words" style={{ color: 'var(--text-main)' }}>{change.current ?? '—'}</span></div>)}</div> : null}
  </article>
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

function utcDateKey(date: Date) {
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

const snapshotFields: Array<[string, string, string[]]> = [
  ['title', '标题', ['title', 'itemTitle', 'name']],
  ['price', '价格', ['price', 'currentPrice', 'itemPrice']],
  ['status', '状态', ['status', 'itemStatus', 'sellStatus']],
  ['date', '时间', ['createdAt', 'updatedAt', 'observedAt', 'publishTime']],
  ['area', '地区', ['area', 'location', 'region']],
  ['seller', '昵称', ['sellerNick', 'sellerName', 'nick', 'nickname']],
  ['summary', '简介', ['shopDescription', 'sellerSummary', 'profileDescription', 'description', 'desc']],
  ['sales', '已售', ['soldCount', 'salesCount']],
  ['itemCount', '宝贝数', ['activeItemCount', 'itemCount']],
  ['score', '评分', ['shopScore', 'score']],
  ['praise', '好评率', ['praiseRatio', 'positiveRate']],
  ['replyRate', '回复率', ['replyRatio24h']],
  ['replyTime', '回复间隔', ['replyInterval']],
  ['registered', '注册天数', ['registeredDays']],
]

function eventSnapshotChanges(previous: unknown, current: unknown, eventType: unknown) {
  const oldRecord = asSnapshot(previous)
  const newRecord = asSnapshot(current)
  if (!oldRecord && !newRecord) {
    const oldValue = snapshotScalar(previous, eventType)
    const newValue = snapshotScalar(current, eventType)
    return oldValue === null && newValue === null ? [] : [{ label: snapshotEventLabel(eventType), previous: oldValue, current: newValue }]
  }

  const changes: Array<{ label: string; previous: string | null; current: string | null }> = []
  for (const [, label, aliases] of snapshotFields) {
    const before = oldRecord ? snapshotFieldValue(oldRecord, aliases) : null
    const after = newRecord ? snapshotFieldValue(newRecord, aliases) : null
    if (before === null && after === null) continue
    if (oldRecord && newRecord && before === after) continue
    changes.push({ label, previous: before, current: after })
  }
  return changes
}

function asSnapshot(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function snapshotFieldValue(record: Record<string, unknown>, aliases: string[]) {
  const value = aliases.map(key => record[key]).find(candidate => candidate !== undefined && candidate !== null && candidate !== '')
  if (value === undefined) return null
    if (aliases.some(alias => ['createdAt', 'updatedAt', 'observedAt', 'publishTime'].includes(alias))) {
      const timestamp = eventTimestamp({ createdAt: value } as PeerRecord)
      if (timestamp) return formatTime(timestamp)
    }
    return snapshotScalar(value, aliases.some(alias => ['price', 'currentPrice', 'itemPrice'].includes(alias)) ? 'price_changed' : null)
}

function snapshotScalar(value: unknown, eventType: unknown): string | null {
  if (value === undefined || value === null || value === '') return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const text = String(value)
    return eventType === 'price_changed' && /^\d+(\.\d+)?$/.test(text) ? `¥${text}` : text
  }
  if (Array.isArray(value)) return value.map(entry => typeof entry === 'string' || typeof entry === 'number' ? String(entry) : '').filter(Boolean).slice(0, 4).join('、') || null
  return null
}

function snapshotEventLabel(eventType: unknown) {
  if (eventType === 'price_changed') return '价格'
  if (eventType === 'profile_changed') return '主页'
  return '变化'
}

function eventTone(tone: string): CSSProperties {
  if (tone === 'success') return { background: 'var(--status-success-bg)', color: 'var(--status-success-text)' }
  if (tone === 'warning') return { background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }
  if (tone === 'danger') return { background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }
  if (tone === 'info') return { background: 'var(--primary-light)', color: 'var(--primary)' }
  return { background: 'var(--surface-control)', color: 'var(--text-secondary)' }
}
function RowDatum({ label, value, secondary }: { label: string; value: React.ReactNode; secondary?: boolean }) { return <div className="min-w-0 md:contents"><span className="block text-[10px] md:hidden" style={{ color: 'var(--text-secondary)' }}>{label}</span><span className={`block text-[12px] truncate ${secondary ? 'md:text-[11px]' : ''}`} style={{ color: secondary ? 'var(--text-secondary)' : 'var(--text-main)' }}>{value}</span></div> }
type StatusMeta = ReturnType<typeof statusMeta>
function StatusPill({ meta }: { meta: StatusMeta }) { const palette = meta.tone === 'success' ? ['var(--status-success-bg)', 'var(--status-success-text)'] : meta.tone === 'warning' ? ['var(--status-warning-bg)', 'var(--status-warning-text)'] : meta.tone === 'danger' ? ['var(--status-danger-bg)', 'var(--status-danger-text)'] : ['var(--surface-control)', 'var(--text-secondary)']; return <span className="inline-flex w-fit rounded-full px-2 py-1 text-[11px] font-medium" style={{ background: palette[0], color: palette[1] }}>{meta.label}</span> }
export function Avatar({ src, name, size = 'w-9 h-9' }: { src: string | number | boolean | null; name: string | number | boolean | null; size?: string }) { const fallback = <span className={`${size} rounded-full inline-flex items-center justify-center shrink-0 text-[12px]`} style={{ background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }}>{String(name || '同')[0]}</span>; return typeof src === 'string' && src ? <SafeRemoteImage src={src} alt="" className={`${size} rounded-full object-cover shrink-0`} fallback={fallback} /> : fallback }
