import type { PeerMonitorReportDays } from '../../api/peerMonitor'

export const PEER_REPORT_RANGES: Array<{ value: PeerMonitorReportDays; label: string }> = [
  { value: 30, label: '近 30 天' },
  { value: 90, label: '近 90 天' },
  { value: 'all', label: '累计' },
]

export function rangeDelta(current: number, previous: number) {
  if (current === previous) return { label: '与前一区间持平', tone: 'neutral' as const }
  const difference = current - previous
  if (previous <= 0) return { label: difference > 0 ? `较前一区间新增 ${difference} 条` : `${difference} 条`, tone: difference > 0 ? 'positive' as const : 'negative' as const }
  const percent = Math.round(Math.abs(difference) / previous * 100)
  return difference > 0
    ? { label: `较前一区间增加 ${difference} 条（${percent}%）`, tone: 'negative' as const }
    : { label: `较前一区间减少 ${Math.abs(difference)} 条（${percent}%）`, tone: 'positive' as const }
}

export function compactPeriodLabel(period: string, days: PeerMonitorReportDays) {
  if (days === 'all') return period.length >= 7 ? period.slice(2, 7) : period
  return period.length >= 10 ? period.slice(5) : period
}

export function formatReportDate(value: number | string | null | undefined, timezone?: string) {
  if (!value) return '—'
  const numeric = Number(value)
  const date = new Date(Number.isFinite(numeric) && numeric > 0 ? numeric * 1000 : String(value))
  if (Number.isNaN(date.getTime())) return value
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  }
}

export function summarizeSnapshot(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'object' || Array.isArray(value)) return String(value)
  const record = value as Record<string, unknown>
  const fields: Array<[string, string[]]> = [
    ['标题', ['title', 'itemTitle']],
    ['价格', ['price', 'currentPrice']],
    ['状态', ['status', 'itemStatus']],
    ['地区', ['area', 'location']],
    ['简介', ['shopDescription', 'sellerSummary', 'description']],
  ]
  const parts = fields.flatMap(([label, keys]) => {
    const item = keys.map(key => record[key]).find(candidate => candidate !== undefined && candidate !== null && candidate !== '')
    if (typeof item !== 'string' && typeof item !== 'number') return []
    const text = String(item)
    return [label === '价格' && /^\d+(\.\d+)?$/.test(text) ? `${label} ¥${text}` : `${label} ${text}`]
  })
  return parts.length ? parts.join(' · ') : null
}
