import { request } from './client'

export type PeerMonitorTarget = {
  id: string
  sellerId?: string
  sellerNick?: string
  sellerAvatar?: string
  area?: string
  itemCount?: number | null
  activeItemCount?: number | null
  status?: 'active' | 'paused' | 'error' | string
  lastRefreshAt?: string | null
  lastChangeAt?: string | null
  lastError?: string | null
  changeCountToday?: number | null
  accountEnforcementStatus?: 'normal' | 'disposed' | 'unknown'
  enforcementRawResponse?: string
  enforcementFirstDetectedAt?: number | null
  enforcementRecoveredAt?: number | null
  enforcementCurrentDurationSeconds?: number
  enforcementEpisodeCount?: number
  enforcementTotalDurationSeconds?: number
  enforcementHistory?: PeerMonitorEnforcementEpisode[]
}

export type PeerMonitorEnforcementEpisode = {
  firstDetectedAt: number
  recoveredAt: number | null
  rawResponse: string
  durationSeconds: number
}

export type PeerMonitorEvent = {
  id: string
  type: 'new_item' | 'removed_item' | 'price_changed' | 'profile_changed' | 'refresh_failed' | string
  itemId?: string
  title?: string
  previousValue?: string | number | null
  currentValue?: string | number | null
  occurredAt?: string
}

export type PeerMonitorTargetDetail = PeerMonitorTarget & {
  events?: PeerMonitorEvent[]
  items?: Array<Record<string, unknown>>
  refreshHistory?: Array<Record<string, unknown>>
}

export type PeerMonitorReportDays = 30 | 90 | 'all'

export type PeerMonitorReport = {
  scope: {
    days: PeerMonitorReportDays
    trackedSince: number | null
    generatedAt: number
    timezone: string
  }
  summary: {
    targetCount: number
    activeTargetCount: number
    allTimeChanges: number
    rangeChanges: number
    previousRangeChanges: number
    trackedDays: number
  }
  typeBreakdown: Array<{ type: string; count: number }>
  trend: Array<{ period: string; count: number }>
  accountRanking: Array<{
    targetId: number
    sellerId: string
    sellerName: string
    eventCount: number
    lastEventAt: number | null
  }>
  itemRanking: Array<{
    targetId: number
    itemId: string
    title: string
    eventCount: number
    lastEventAt: number | null
  }>
  events: Array<{
    id: string
    targetId: number
    sellerId: string
    sellerName: string
    type: string
    title: string
    summary: string
    entityType: string
    entityId: string
    previous: unknown
    current: unknown
    createdAt: number
  }>
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}

export type PeerMonitorReportQuery = {
  days: PeerMonitorReportDays
  page: number
  pageSize: number
  targetId?: number
  eventType?: string
}

/**
 * Peer monitor API contract. The backend owns target identity resolution and
 * snapshot comparisons; callers only pass the originating account/item facts.
 */
export const listPeerMonitorTargets = () => request<PeerMonitorTarget[] | { targets?: PeerMonitorTarget[]; data?: PeerMonitorTarget[] }>('GET', '/api/peer-monitor/targets')
export const getPeerMonitorTarget = (targetId: string) => request<PeerMonitorTargetDetail>('GET', `/api/peer-monitor/targets/${encodeURIComponent(targetId)}`)
export const getPeerMonitorReport = (query: PeerMonitorReportQuery) => {
  const params = new URLSearchParams({ days: String(query.days), page: String(query.page), page_size: String(query.pageSize) })
  if (query.targetId !== undefined) params.set('target_id', String(query.targetId))
  if (query.eventType) params.set('event_type', query.eventType)
  return request<PeerMonitorReport>('GET', `/api/peer-monitor/report?${params.toString()}`)
}
export const refreshPeerMonitorTarget = (targetId: string) => request('POST', `/api/peer-monitor/targets/${encodeURIComponent(targetId)}/refresh`)
export const updatePeerMonitorTarget = (targetId: string, payload: { status: 'active' | 'paused' }) => request('PATCH', `/api/peer-monitor/targets/${encodeURIComponent(targetId)}`, payload)
export const getPeerMonitorCandidate = (payload: { sourceUid: string; itemId: string; sourceItem?: Record<string, unknown> | null }) => request<Record<string, unknown>>('POST', '/api/peer-monitor/candidates/resolve', {
  source_uid: payload.sourceUid,
  item_id: payload.itemId,
  source_item: payload.sourceItem ?? null,
})
export const getPeerMonitorCandidateFromLink = (link: string) => request<Record<string, unknown>>('POST', '/api/peer-monitor/candidates/resolve-link', { link })
export const getPeerMonitorCandidateReviews = (sellerId: string, page = 1, sourceUid?: string) => {
  const sourceUidQuery = sourceUid?.trim() ? `&source_uid=${encodeURIComponent(sourceUid.trim())}` : ''
  return request<Record<string, unknown>>('GET', `/api/peer-monitor/candidates/${encodeURIComponent(sellerId)}/reviews?page=${page}&rate_type=0&extra_tag=${sourceUidQuery}`)
}
export const createPeerMonitorTarget = (payload: Record<string, unknown>) => request<PeerMonitorTarget | { target?: PeerMonitorTarget }>('POST', '/api/peer-monitor/targets', payload)
