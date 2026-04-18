/**
 * Auto-Switch Monitor types for frontend
 */

export interface AutoSwitchRule {
  id: string
  name: string
  enabled: boolean
  type: 'domain' | 'country' | 'application'
  triggers: string[]
  preferredCountry: string
  priority?: number
  createdAt?: number
  updatedAt?: number
}

export interface AutoSwitchConfig {
  enabled: boolean
  checkInterval: number
  healthCheckTimeout: number
  failureThreshold: number
  packetLossThreshold: number
  responseTimeThreshold: number
  rules: AutoSwitchRule[]
}

export interface ServerHealthStatus {
  name: string
  country: string
  isHealthy: boolean
  lastCheck: number
  responseTime: number
  packetLoss: number
  consecutiveFailures: number
  error?: string
}

export interface MonitorState {
  enabled: boolean
  currentProxy: string
  lastSwitchTime?: number
  lastSwitchReason?: string
  serverStatuses: Record<string, ServerHealthStatus>
}
