import { request } from './client'

export type RuntimeVersionInfo = {
  version: string
  git_sha: string
}

export const getRuntimeVersionInfo = () => request<RuntimeVersionInfo>('GET', '/runtime')

// ==================== 健康检查 ====================

export const healthCheck = () => request('GET', '/health')
