/**
 * Health Checker - проверка доступности и качества VPN серверов
 */

import { exec } from 'child_process'
import { promisify } from 'util'
import axios from 'axios'
import { HealthCheckResult } from './types'

const execPromise = promisify(exec)

// Целевые хосты для проверки пингом
const PING_TARGETS = ['8.8.8.8', 'cloudflare.com', 'google.com']

// Тестовые URL для HTTP проверок
const TEST_URLS = [
  'http://www.google.com',
  'http://cloudflare.com/cdn-cgi/trace',
  'http://check.torproject.org'
]

/**
 * Проверка доступности через пинг
 */
export async function checkPing(
  host: string = PING_TARGETS[0],
  timeout: number = 5000
): Promise<HealthCheckResult> {
  try {
    const startTime = Date.now()

    // На Windows используем ping с количеством пакетов
    // На Linux/Mac используем ping -c
    const isWindows = process.platform === 'win32'
    const pingCmd = isWindows
      ? `ping -n 1 -w ${timeout} ${host}`
      : `ping -c 1 -W ${Math.floor(timeout / 1000)} ${host}`

    const { stderr } = await execPromise(pingCmd, { timeout: timeout + 1000 })

    const responseTime = Date.now() - startTime

    // Проверяем, был ли успешный ответ
    const isHealthy = !stderr && responseTime < timeout

    return {
      isHealthy,
      responseTime,
      packetLoss: isHealthy ? 0 : 100,
      error: isHealthy ? undefined : `Ping timeout or unreachable (${responseTime}ms)`
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    return {
      isHealthy: false,
      responseTime: -1,
      packetLoss: 100,
      error: `Ping failed: ${errorMsg}`
    }
  }
}

/**
 * Проверка доступности через HTTP запрос
 */
export async function checkHTTP(
  url: string = TEST_URLS[0],
  timeout: number = 10000
): Promise<HealthCheckResult> {
  try {
    const startTime = Date.now()

    const response = await axios.get(url, {
      timeout,
      validateStatus: () => true // Принимаем любой статус ответа
    })

    const responseTime = Date.now() - startTime
    const isHealthy = response.status >= 200 && response.status < 500 && responseTime < timeout

    return {
      isHealthy,
      responseTime,
      packetLoss: isHealthy ? 0 : 100,
      error: isHealthy ? undefined : `HTTP ${response.status} (${responseTime}ms)`
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    return {
      isHealthy: false,
      responseTime: -1,
      packetLoss: 100,
      error: `HTTP check failed: ${errorMsg}`
    }
  }
}

/**
 * Комбинированная проверка здоровья сервера
 * Использует несколько методов для надёжности
 */
export async function checkServerHealth(
  timeout: number = 10000
): Promise<HealthCheckResult> {
  try {
    // Сначала пробуем HTTP проверку (быстрее)
    const httpResult = await checkHTTP(TEST_URLS[0], timeout)

    if (httpResult.isHealthy) {
      return httpResult
    }

    // Если HTTP не прошёл, пробуем пинг
    const pingResult = await checkPing(PING_TARGETS[0], timeout)

    return {
      isHealthy: pingResult.isHealthy,
      responseTime: httpResult.responseTime > 0 ? httpResult.responseTime : pingResult.responseTime,
      packetLoss: pingResult.isHealthy ? 0 : 100,
      error: pingResult.error || httpResult.error
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    return {
      isHealthy: false,
      responseTime: -1,
      packetLoss: 100,
      error: `Health check failed: ${errorMsg}`
    }
  }
}

/**
 * Проверка множества серверов параллельно
 */
export async function checkMultipleServers(
  timeout: number = 10000
): Promise<Map<string, HealthCheckResult>> {
  const results = new Map<string, HealthCheckResult>()

  // Проверяем несколько URL одновременно
  const checks = TEST_URLS.map(async (url) => {
    const result = await checkHTTP(url, timeout)
    return { url, result }
  })

  const responses = await Promise.all(checks)

  responses.forEach(({ url, result }) => {
    results.set(url, result)
  })

  return results
}
