/**
 * Auto-Switch Monitor - Public exports
 */

export { autoSwitchMonitor } from './monitor'
export { checkServerHealth, checkPing, checkHTTP } from './healthChecker'
export {
  selectBestServer,
  findMatchingRules,
  rankServersByQuality,
  extractCountryFromName,
  groupServersByCountry,
  getBestServerForCountry,
  matchesDomainRule,
  calculateServerScore
} from './serverSelector'
export type {
  AutoSwitchRule,
  AutoSwitchConfig,
  ServerHealthStatus,
  HealthCheckResult,
  ProxyServerInfo,
  MonitorState
} from './types'
