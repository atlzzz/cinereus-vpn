/**
 * Server Selector - выбор оптимального сервера по различным критериям
 */

import { AutoSwitchRule, ProxyServerInfo, ServerHealthStatus } from './types'

interface CountryServerGroup {
  [country: string]: ProxyServerInfo[]
}

/**
 * Парсит имя сервера для извлечения кода страны
 * Поддерживает форматы:
 * - "US-Server-1" -> "US"
 * - "JP_Fast_1" -> "JP"
 * - "RU" -> "RU"
 */
export function extractCountryFromName(serverName: string): string | null {
  // Ищем двухбуквенный код страны в начале
  const match = serverName.match(/^([A-Z]{2})(?:[_\-\s]|$)/i)
  return match ? match[1].toUpperCase() : null
}

/**
 * Группирует серверы по стране
 */
export function groupServersByCountry(servers: ProxyServerInfo[]): CountryServerGroup {
  const grouped: CountryServerGroup = {}

  for (const server of servers) {
    const country = server.country || extractCountryFromName(server.name) || 'UNKNOWN'

    if (!grouped[country]) {
      grouped[country] = []
    }
    grouped[country].push(server)
  }

  return grouped
}

/**
 * Находит лучший сервер для конкретной страны по времени отклика
 */
export function getBestServerForCountry(
  servers: ProxyServerInfo[],
  country: string
): ProxyServerInfo | null {
  const countryServers = servers.filter((s) => {
    const serverCountry = s.country || extractCountryFromName(s.name)
    return serverCountry?.toUpperCase() === country.toUpperCase()
  })

  if (countryServers.length === 0) return null

  // Сортируем по задержке (меньше = лучше), пропускаем без задержки
  return countryServers
    .filter((s) => s.delay !== undefined && s.delay >= 0)
    .sort((a, b) => (a.delay || 0) - (b.delay || 0))[0] || countryServers[0]
}

/**
 * Выбирает оптимальный сервер по здоровью, скорости и правилам маршрутизации
 */
export function selectBestServer(
  availableServers: ProxyServerInfo[],
  healthStatuses: Record<string, ServerHealthStatus>,
  matchedRule?: AutoSwitchRule
): ProxyServerInfo | null {
  if (availableServers.length === 0) return null

  // Если есть подходящее правило, пробуем найти сервер в предпочитаемой стране
  if (matchedRule) {
    const countryServer = getBestServerForCountry(availableServers, matchedRule.preferredCountry)
    if (countryServer) {
      return countryServer
    }
  }

  // Фильтруем здоровые серверы
  const healthyServers = availableServers.filter((server) => {
    const status = healthStatuses[server.name]
    return !status || status.isHealthy
  })

  // Если нет здоровых серверов, используем всех доступных
  const candidateServers = healthyServers.length > 0 ? healthyServers : availableServers

  // Сортируем по задержке
  return candidateServers
    .filter((s) => s.delay !== undefined && s.delay >= 0)
    .sort((a, b) => (a.delay || 0) - (b.delay || 0))[0] || candidateServers[0]
}

/**
 * Проверяет, соответствует ли домен правилу маршрутизации
 */
export function matchesDomainRule(domain: string, rule: AutoSwitchRule): boolean {
  if (rule.type !== 'domain') return false

  return rule.triggers.some((trigger) => {
    // Простая проверка: точное совпадение или суффикс домена
    const triggerPattern = trigger.replace(/\*/g, '.*').replace(/\./g, '\\.')
    const regex = new RegExp(`(^|\\.)${triggerPattern}$`, 'i')
    return regex.test(domain)
  })
}

/**
 * Находит применимые правила для домена
 */
export function findMatchingRules(
  domain: string,
  rules: AutoSwitchRule[]
): AutoSwitchRule[] {
  return rules
    .filter((rule) => rule.enabled && matchesDomainRule(domain, rule))
    .sort((a, b) => (b.priority || 0) - (a.priority || 0))
}

/**
 * Расчёт оценки качества сервера (0-100)
 */
export function calculateServerScore(
  server: ProxyServerInfo,
  healthStatus?: ServerHealthStatus
): number {
  let score = 100

  // Штраф за задержку
  if (server.delay !== undefined) {
    if (server.delay < 50) score = 100
    else if (server.delay < 100) score = 90
    else if (server.delay < 200) score = 80
    else if (server.delay < 500) score = 60
    else score = 30
  }

  // Штраф за состояние здоровья
  if (healthStatus) {
    if (!healthStatus.isHealthy) {
      score = Math.max(0, score - 50)
    }

    if (healthStatus.packetLoss > 0) {
      score = Math.max(0, score - healthStatus.packetLoss)
    }

    if (healthStatus.responseTime > 0) {
      const timePenalty = Math.min(30, healthStatus.responseTime / 10)
      score = Math.max(0, score - timePenalty)
    }
  }

  return Math.round(score)
}

/**
 * Ранжирует серверы по качеству
 */
export function rankServersByQuality(
  servers: ProxyServerInfo[],
  healthStatuses: Record<string, ServerHealthStatus>
): Array<{ server: ProxyServerInfo; score: number }> {
  return servers
    .map((server) => ({
      server,
      score: calculateServerScore(server, healthStatuses[server.name])
    }))
    .sort((a, b) => b.score - a.score)
}
