import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, AlertCircle, ChevronRight, Pause, Play, RefreshCw, Search, Users } from 'lucide-react'
import { listPeerMonitorTargets, refreshPeerMonitorTarget, updatePeerMonitorTarget } from '../../api/peerMonitor'
import { EmptyState } from '../../components/EmptyState'
import { SafeRemoteImage } from '../messages/SafeRemoteImage'
import { PeerMonitorAccountPanel } from './PeerMonitorAccountPanel'
import { PeerMonitorReport } from './PeerMonitorReport'
import { PeerMonitorTabs } from './PeerMonitorTabs'
import { formatTime, listFromResponse, statusMeta, valueOf, type PeerRecord } from './peerMonitorUtils'

export default function PeerMonitorPage() {
  const navigate = useNavigate()
  const [targets, setTargets] = useState<PeerRecord[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [detailRefreshKey, setDetailRefreshKey] = useState(0)
  const [linkInput, setLinkInput] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const nextTargets = listFromResponse(await listPeerMonitorTargets())
      setTargets(nextTargets)
      setSelectedId(current => nextTargets.some(target => targetId(target) === current)
        ? current
        : nextTargets[0] ? targetId(nextTargets[0]) : '')
    } catch {
      setError('同行监控数据暂时无法加载，请稍后重试')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const recordRequest = async (id: string) => {
    setBusyId(id)
    try {
      await refreshPeerMonitorTarget(id)
      await load()
      setDetailRefreshKey(value => value + 1)
    } catch {
      setError('记录刷新请求失败，请稍后再试')
    } finally {
      setBusyId('')
    }
  }

  const toggle = async (target: PeerRecord) => {
    const id = targetId(target)
    setBusyId(id)
    try {
      await updatePeerMonitorTarget(id, { status: target.status === 'paused' ? 'active' : 'paused' })
      await load()
    } catch {
      setError('监控状态更新失败，请稍后再试')
    } finally {
      setBusyId('')
    }
  }

  const hasTodayChanges = targets.some(target => valueOf(target, 'changeCountToday', 'todayChanges') !== null)
  const totalChanges = hasTodayChanges
    ? targets.reduce((sum, target) => sum + Number(valueOf(target, 'changeCountToday', 'todayChanges') || 0), 0)
    : null
  const abnormal = targets.filter(target => target.status === 'error' || target.status === 'failed').length
  const selectedTarget = targets.find(target => targetId(target) === selectedId) ?? null
  const reportTargets = targets.map(target => ({
    id: targetId(target),
    name: String(valueOf(target, 'sellerNick', 'sellerName') || '未命名同行账号'),
  }))

  return (
    <div className="flex h-full flex-col">
      <PeerMonitorTabs />
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-semibold" style={{ color: 'var(--text-main)' }}>同行账号监控</h1>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>账号列表与最近变化</p>
          </div>
          <div className="grid grid-cols-3 gap-2" aria-label="同行监控概况">
            <SummaryMetric label="监控账号" value={targets.length} icon={<Users className="h-3.5 w-3.5" />} />
            <SummaryMetric label="今日变化" value={totalChanges ?? '—'} icon={<Activity className="h-3.5 w-3.5" />} />
            <SummaryMetric label="监控异常" value={abnormal} icon={<AlertCircle className="h-3.5 w-3.5" />} />
          </div>
        </header>

        <LinkImport
          value={linkInput}
          onChange={setLinkInput}
          onImport={() => navigate(`/peer-monitor/import?link=${encodeURIComponent(linkInput.trim())}`)}
          onSearch={() => navigate('/peer-monitor/search')}
          onReload={() => void load()}
          loading={loading}
        />

        {error ? <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11px]" role="alert" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger-text)' }}><AlertCircle className="h-4 w-4 shrink-0" />{error}</div> : null}

        {loading && targets.length === 0 ? (
          <div className="py-16 text-center text-[12px]" style={{ color: 'var(--text-secondary)' }}><RefreshCw className="mr-1.5 inline h-4 w-4 animate-spin" />加载监控数据…</div>
        ) : targets.length === 0 ? (
          <EmptyState icon={Users} title="还没有监控同行账号" description="可搜索商品或导入同行主页链接，再把同行账号加入监控。" action={<Link to="/peer-monitor/search" className="btn-primary px-4 py-2 text-[12px]">搜索商品</Link>} />
        ) : (
          <div className="grid min-w-0 items-start gap-4 2xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
            <section className="surface-card min-w-0 overflow-hidden rounded-xl" aria-label="已监控同行账号列表">
              <header className="flex items-center justify-between gap-3 border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <h2 className="text-[13px] font-semibold" style={{ color: 'var(--text-main)' }}>监控账号</h2>
                  <p className="mt-0.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>{targets.length} 个账号 · 选择账号查看变化</p>
                </div>
                <button type="button" onClick={() => void load()} disabled={loading} aria-label="重新读取同行账号列表" className="rounded-md p-2 disabled:opacity-50" style={{ color: 'var(--text-secondary)' }}>
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </header>
              <div className="hidden border-b px-4 py-2.5 text-[10px] lg:grid lg:grid-cols-[minmax(150px,1.3fr)_68px_72px_94px_106px_68px] lg:items-center lg:gap-2" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <span>同行账号</span><span>公开宝贝</span><span>今日变化</span><span>监控状态</span><span>最近采集</span><span>操作</span>
              </div>
              <div>
                {targets.map(target => <TargetRow
                  key={targetId(target)}
                  target={target}
                  selected={targetId(target) === selectedId}
                  busy={busyId === targetId(target)}
                  onSelect={() => setSelectedId(targetId(target))}
                  onRecord={recordRequest}
                  onToggle={toggle}
                  onOpen={id => navigate(`/peer-monitor/targets/${encodeURIComponent(id)}`)}
                />)}
              </div>
            </section>

            {selectedTarget ? <PeerMonitorAccountPanel target={selectedTarget} refreshKey={detailRefreshKey} /> : null}
          </div>
        )}

        <PeerMonitorReport targets={reportTargets} />
      </div>
    </div>
  )
}

function SummaryMetric({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return <div className="min-w-[74px] rounded-lg border px-2.5 py-2 md:min-w-[92px] md:px-3" style={{ borderColor: 'var(--border-subtle)', background: 'var(--surface-card)' }}>
    <div className="flex items-center gap-1.5 text-[9px] md:text-[10px]" style={{ color: 'var(--text-secondary)' }}>{icon}{label}</div>
    <div className="mt-1 text-[15px] font-semibold tabular-nums md:text-[17px]" style={{ color: 'var(--text-main)' }}>{value}</div>
  </div>
}

function LinkImport({ value, onChange, onImport, onSearch, onReload, loading }: { value: string; onChange: (value: string) => void; onImport: () => void; onSearch: () => void; onReload: () => void; loading: boolean }) {
  return <section aria-label="同行监控操作" className="surface-card flex flex-col gap-2 rounded-xl px-3 py-3 md:flex-row md:items-center">
    <div className="flex shrink-0 items-center gap-2">
      <button type="button" onClick={onSearch} className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px]"><Search className="h-3.5 w-3.5" />搜索商品</button>
      <button type="button" onClick={onReload} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] disabled:opacity-50" style={{ borderColor: 'var(--control-border)', color: 'var(--text-main)' }}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />重新读取列表</button>
    </div>
    <div className="hidden h-6 w-px md:block" style={{ background: 'var(--border-subtle)' }} />
    <div className="shrink-0 text-[12px] font-medium" style={{ color: 'var(--text-main)' }}>链接导入</div>
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input value={value} onChange={event => onChange(event.target.value)} onKeyDown={event => event.key === 'Enter' && value.trim() && onImport()} className="min-w-0 flex-1 rounded-lg border bg-transparent px-2.5 py-2 text-[12px] outline-none" style={{ borderColor: 'var(--control-border)' }} placeholder="粘贴闲鱼商品或同行主页链接" />
      <button type="button" disabled={!value.trim()} onClick={onImport} className="btn-primary shrink-0 px-3 py-2 text-[12px] disabled:opacity-40">导入</button>
    </div>
  </section>
}

function TargetRow({ target, selected, busy, onSelect, onRecord, onToggle, onOpen }: { target: PeerRecord; selected: boolean; busy: boolean; onSelect: () => void; onRecord: (id: string) => Promise<void>; onToggle: (target: PeerRecord) => Promise<void>; onOpen: (id: string) => void }) {
  const id = targetId(target)
  const name = valueOf(target, 'sellerNick', 'sellerName') || '未命名同行账号'
  const status = target.snapshotState === 'pending' ? statusMeta('pending') : statusMeta(target.status)
  const itemCount = valueOf(target, 'activeItemCount', 'itemCount')
  const todayCount = valueOf(target, 'changeCountToday', 'todayChanges')
  const identityNote = [valueOf(target, 'area', 'location'), valueOf(target, 'sourceItemId', 'source_item_id') ? `来源商品 #${valueOf(target, 'sourceItemId', 'source_item_id')}` : null].filter(Boolean).join(' · ') || '账号公开主页'

  return <div className={`grid gap-2 border-b px-3 py-3 last:border-b-0 md:px-4 lg:grid-cols-[minmax(150px,1.3fr)_68px_72px_94px_106px_68px] lg:items-center ${selected ? 'bg-[var(--surface-soft)]' : ''}`} style={{ borderColor: 'var(--border-subtle)' }}>
    <button type="button" onClick={onSelect} aria-label={`选择同行账号：${name}`} aria-pressed={selected} className="group flex min-w-0 items-center gap-2.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">
      <Avatar src={valueOf(target, 'sellerAvatar', 'avatar')} name={name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold" style={{ color: 'var(--text-main)' }}>{name}</span>
        <span className="mt-0.5 block truncate text-[10px]" style={{ color: 'var(--text-secondary)' }}>{identityNote}</span>
        <EnforcementStatusSummary target={target} />
      </span>
      {selected ? <span className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)] lg:block" aria-hidden="true" /> : null}
    </button>
    <div className="grid grid-cols-2 gap-x-2 gap-y-1 lg:contents">
      <RowDatum label="公开宝贝" value={`${itemCount ?? '—'} 件`} />
      <RowDatum label="今日变化" value={`${todayCount ?? '—'} 条`} accent={Number(todayCount) > 0} />
      <RowDatum label="监控状态" value={<StatusPill meta={status} />} />
      <RowDatum label="最近采集" value={formatTime(valueOf(target, 'lastSuccessAt'))} secondary />
    </div>
    <span className="flex items-center gap-1 justify-self-end lg:justify-self-start">
      <button type="button" disabled={busy} onClick={() => void onRecord(id)} className="rounded-md p-2 disabled:opacity-50" title="立即采集" aria-label={`立即采集：${name}`} style={{ color: 'var(--primary)' }}><RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /></button>
      <button type="button" disabled={busy} onClick={() => void onToggle(target)} className="rounded-md p-2 disabled:opacity-50" title={target.status === 'paused' ? '恢复监控' : '暂停监控'} aria-label={`${target.status === 'paused' ? '恢复监控' : '暂停监控'}：${name}`} style={{ color: 'var(--text-secondary)' }}>{target.status === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</button>
      <button type="button" onClick={() => onOpen(id)} className="rounded-md p-2" title="查看完整历史" aria-label={`查看完整历史：${name}`} style={{ color: 'var(--text-secondary)' }}><ChevronRight className="h-3.5 w-3.5" /></button>
    </span>
  </div>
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
  return <span className="mt-1 block min-w-0">
    <span className="inline-flex max-w-full truncate rounded px-1.5 py-0.5 text-[9px] font-medium" style={tone}>{label}</span>
    {(firstDetectedAt !== null || episodes > 0 || currentDuration > 0 || totalDuration > 0) ? <span className="mt-0.5 block truncate text-[9px] leading-4" style={{ color: 'var(--text-secondary)' }}>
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

function RowDatum({ label, value, secondary, accent }: { label: string; value: React.ReactNode; secondary?: boolean; accent?: boolean }) {
  return <div className="min-w-0">
    <span className="block text-[9px] lg:hidden" style={{ color: 'var(--text-secondary)' }}>{label}</span>
    <span className={`block truncate text-[11px] ${secondary ? 'lg:text-[10px]' : ''}`} style={{ color: accent ? 'var(--primary)' : secondary ? 'var(--text-secondary)' : 'var(--text-main)' }}>{value}</span>
  </div>
}

type StatusMeta = ReturnType<typeof statusMeta>
function StatusPill({ meta }: { meta: StatusMeta }) {
  const palette = meta.tone === 'success' ? ['var(--status-success-bg)', 'var(--status-success-text)']
    : meta.tone === 'warning' ? ['var(--status-warning-bg)', 'var(--status-warning-text)']
      : meta.tone === 'danger' ? ['var(--status-danger-bg)', 'var(--status-danger-text)']
        : ['var(--surface-control)', 'var(--text-secondary)']
  return <span className="inline-flex w-fit rounded-full px-2 py-1 text-[10px] font-medium" style={{ background: palette[0], color: palette[1] }}>{meta.label}</span>
}

export function Avatar({ src, name, size = 'h-9 w-9' }: { src: string | number | boolean | null; name: string | number | boolean | null; size?: string }) {
  const fallback = <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full text-[12px]`} style={{ background: 'var(--status-warning-bg)', color: 'var(--status-warning-text)' }}>{String(name || '同')[0]}</span>
  return typeof src === 'string' && src
    ? <SafeRemoteImage src={src} alt="" className={`${size} shrink-0 rounded-full object-cover`} fallback={fallback} />
    : fallback
}

function targetId(target: PeerRecord) {
  return String(valueOf(target, 'id', 'targetId'))
}
