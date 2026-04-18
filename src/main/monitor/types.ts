/**
 * Auto-Switch Monitoring Types
 * Defines rules and configuration for automatic VPN server switching
 */

export interface AutoSwitchRule {
  id: string
  name: string
  enabled: boolean
  /** Type of trigger: domain matching, country selection, etc */
  type: 'domain' | 'country' | 'application'
  /** List of domains or patterns to match */
  triggers: string[]
  /** Preferred country code for proxy selection (US, RU, JP, etc) */
  preferredCountry: string
  /** Priority level (0-100, higher = more important) */
  priority?: number
  createdAt?: number
  updatedAt?: number
}

export interface AutoSwitchConfig {
  enabled: boolean
  /** Check interval in seconds */
  checkInterval: number
  /** Health check timeout in milliseconds */
  healthCheckTimeout: number
  /** Maximum consecutive failures before switching */
  failureThreshold: number
  /** Packet loss threshold percentage (0-100) */
  packetLossThreshold: number
  /** Response time threshold in milliseconds */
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

export interface HealthCheckResult {
  isHealthy: boolean
  responseTime: number
  packetLoss: number
  error?: string
}

export interface ProxyServerInfo {
  name: string
  type: string
  server?: string
  port?: number
  country?: string
  delay?: number
}

export interface MonitorState {
  enabled: boolean
  currentProxy: string
  lastSwitchTime?: number
  lastSwitchReason?: string
  serverStatuses: Record<string, ServerHealthStatus>
}
