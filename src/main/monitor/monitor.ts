/**
 * Auto-Switch Monitor Service
 * Основной сервис мониторинга здоровья VPN серверов и автоматического переключения
 */

import { mihomoProxies, mihomoChangeProxy, mihomoGroups } from '../core/mihomoApi'
import { getAppConfig, patchAppConfig } from '../config'
import { checkServerHealth } from './healthChecker'
import {
  selectBestServer,
  extractCountryFromName
} from './serverSelector'
import {
  AutoSwitchConfig,
  AutoSwitchRule,
  MonitorState,
  ProxyServerInfo
} from './types'
import { mainWindow } from '..'

class AutoSwitchMonitor {
  private config: AutoSwitchConfig | null = null
  private state: MonitorState = {
    enabled: false,
    currentProxy: '',
    serverStatuses: {}
  }
  private monitorInterval: NodeJS.Timeout | null = null
  private isInitialized = false
  private lastBroadcast = 0

  /**
   * Инициализирует сервис мониторинга
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return

    try {
      const appConfig = await getAppConfig()
      const configStr = appConfig.autoSwitchConfig || '{}'
      const config = JSON.parse(configStr) as AutoSwitchConfig

      this.config = {
        enabled: config.enabled ?? false,
        checkInterval: config.checkInterval ?? 30,
        healthCheckTimeout: config.healthCheckTimeout ?? 5000,
        failureThreshold: config.failureThreshold ?? 3,
        packetLossThreshold: config.packetLossThreshold ?? 5,
        responseTimeThreshold: config.responseTimeThreshold ?? 3000,
        rules: config.rules ?? []
      }

      this.isInitialized = true

      console.log('[AutoSwitch] Monitor initialized with config:', this.config)
    } catch (error) {
      console.error('[AutoSwitch] Failed to initialize monitor:', error)
      this.config = this.getDefaultConfig()
    }
  }

  /**
   * Запускает мониторинг
   */
  async start(): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    if (!this.config || !this.config.enabled) {
      console.log('[AutoSwitch] Monitor is disabled')
      return
    }

    if (this.monitorInterval) {
      console.log('[AutoSwitch] Monitor is already running')
      return
    }

    console.log('[AutoSwitch] Starting monitor with interval:', this.config.checkInterval, 'seconds')

    this.state.enabled = true

    // Первая проверка сразу
    await this.runHealthCheck()

    // Последующие проверки по расписанию
    this.monitorInterval = setInterval(() => {
      this.runHealthCheck().catch((error) => {
        console.error('[AutoSwitch] Health check error:', error)
      })
    }, this.config.checkInterval * 1000)
  }

  /**
   * Останавливает мониторинг
   */
  async stop(): Promise<void> {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval)
      this.monitorInterval = null
    }

    this.state.enabled = false
    console.log('[AutoSwitch] Monitor stopped')
  }

  /**
   * Выполняет проверку здоровья текущего сервера и переключение при необходимости
   */
  private async runHealthCheck(): Promise<void> {
    try {
      // Получаем текущую конфигурацию проксей
      const proxiesData = await mihomoProxies()
      if (!proxiesData || !proxiesData.proxies) {
        console.warn('[AutoSwitch] No proxies available')
        return
      }

      // Получаем текущий выбранный прокси из группы (обычно GLOBAL)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const globalGroup = proxiesData.proxies['GLOBAL'] as any
      const currentProxyName = globalGroup?.now || 'GLOBAL'

      this.state.currentProxy = currentProxyName

      // Проверяем здоровье текущего сервера
      console.log(`[AutoSwitch] Checking health of proxy: ${currentProxyName}`)
      const healthResult = await checkServerHealth(this.config!.healthCheckTimeout)

      // Обновляем статус сервера
      if (!this.state.serverStatuses[currentProxyName]) {
        this.state.serverStatuses[currentProxyName] = {
          name: currentProxyName,
          country: this.extractCountry(currentProxyName),
          isHealthy: true,
          lastCheck: Date.now(),
          responseTime: 0,
          packetLoss: 0,
          consecutiveFailures: 0
        }
      }

      const status = this.state.serverStatuses[currentProxyName]
      status.lastCheck = Date.now()
      status.responseTime = healthResult.responseTime
      status.packetLoss = healthResult.packetLoss
      status.error = healthResult.error

      // Обновляем флаг здоровья
      if (!healthResult.isHealthy) {
        status.consecutiveFailures++

        if (status.consecutiveFailures >= this.config!.failureThreshold) {
          status.isHealthy = false
          console.warn(`[AutoSwitch] Proxy "${currentProxyName}" is unhealthy after ${status.consecutiveFailures} failures`)

          // Пробуем переключиться на лучший сервер
          await this.switchTobestServer('server_unhealthy')
        }
      } else {
        status.isHealthy = true
        status.consecutiveFailures = 0
      }

      this.broadcastState()
    } catch (error) {
      console.error('[AutoSwitch] Error during health check:', error)
      this.broadcastError(error instanceof Error ? error.message : String(error))
    }
  }

  /**
   * Переключается на лучший доступный сервер
   */
  private async switchTobestServer(reason: string): Promise<void> {
    try {
      // Получаем все прокси группы
      const groups = await mihomoGroups()

      if (!groups || groups.length === 0) {
        console.warn('[AutoSwitch] No proxy groups available')
        return
      }

      // Берём первую группу (обычно это GLOBAL или основная группа)
      const targetGroup = groups[0]
      if (!targetGroup || !targetGroup.all) {
        console.warn('[AutoSwitch] No proxies in target group')
        return
      }

      // Преобразуем данные в нужный формат
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const availableServers: ProxyServerInfo[] = targetGroup.all.map((proxy: any) => ({
        name: proxy.name,
        type: proxy.type || 'unknown',
        server: proxy.server,
        port: proxy.port,
        country: proxy.country || extractCountryFromName(proxy.name),
        delay: proxy.delay
      }))

      // Находим применимые правила (если есть)
      let matchedRule: AutoSwitchRule | undefined
      if (this.config!.rules.length > 0) {
        // Можно добавить логику для определения целевого домена из активных соединений
        const rules = this.config!.rules.filter((r) => r.enabled)
        matchedRule = rules[0]
      }

      // Выбираем лучший сервер
      const bestServer = selectBestServer(availableServers, this.state.serverStatuses, matchedRule)

      if (!bestServer) {
        console.warn('[AutoSwitch] No suitable server found')
        return
      }

      if (bestServer.name === this.state.currentProxy) {
        console.log('[AutoSwitch] Current proxy is already the best one')
        return
      }

      console.log(`[AutoSwitch] Switching from "${this.state.currentProxy}" to "${bestServer.name}" (reason: ${reason})`)

      // Выполняем переключение через Mihomo API
      await mihomoChangeProxy(targetGroup.name, bestServer.name)

      this.state.currentProxy = bestServer.name
      this.state.lastSwitchTime = Date.now()
      this.state.lastSwitchReason = reason

      console.log(`[AutoSwitch] Successfully switched to "${bestServer.name}"`)
      this.broadcastState()
    } catch (error) {
      console.error('[AutoSwitch] Failed to switch proxy:', error)
      this.broadcastError(error instanceof Error ? error.message : String(error))
    }
  }

  /**
   * Получает конфигурацию мониторинга
   */
  async getConfig(): Promise<AutoSwitchConfig | null> {
    if (!this.isInitialized) {
      await this.initialize()
    }
    return this.config
  }

  /**
   * Обновляет конфигурацию мониторинга
   */
  async updateConfig(newConfig: Partial<AutoSwitchConfig>): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    const config = this.config || this.getDefaultConfig()
    const updatedConfig = { ...config, ...newConfig }

    this.config = updatedConfig

    // Сохраняем в app config
    await patchAppConfig({
      autoSwitchConfig: JSON.stringify(updatedConfig)
    })

    console.log('[AutoSwitch] Config updated:', updatedConfig)

    // Перезапускаем мониторинг если он включен
    if (this.monitorInterval) {
      await this.stop()
      await this.start()
    }
  }

  /**
   * Добавляет новое правило маршрутизации
   */
  async addRule(rule: AutoSwitchRule): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    const config = this.config || this.getDefaultConfig()
    config.rules.push({
      ...rule,
      createdAt: Date.now(),
      updatedAt: Date.now()
    })

    await this.updateConfig(config)
  }

  /**
   * Обновляет существующее правило
   */
  async updateRule(ruleId: string, updates: Partial<AutoSwitchRule>): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    const config = this.config || this.getDefaultConfig()
    const index = config.rules.findIndex((r) => r.id === ruleId)

    if (index !== -1) {
      config.rules[index] = {
        ...config.rules[index],
        ...updates,
        updatedAt: Date.now()
      }
      await this.updateConfig(config)
    }
  }

  /**
   * Удаляет правило маршрутизации
   */
  async deleteRule(ruleId: string): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    const config = this.config || this.getDefaultConfig()
    config.rules = config.rules.filter((r) => r.id !== ruleId)
    await this.updateConfig(config)
  }

  /**
   * Получает текущее состояние мониторинга
   */
  getState(): MonitorState {
    return { ...this.state }
  }

  /**
   * Получает конфигурацию по умолчанию
   */
  private getDefaultConfig(): AutoSwitchConfig {
    return {
      enabled: false,
      checkInterval: 30,
      healthCheckTimeout: 5000,
      failureThreshold: 3,
      packetLossThreshold: 5,
      responseTimeThreshold: 3000,
      rules: []
    }
  }

  /**
   * Извлекает код страны из имени сервера
   */
  private extractCountry(serverName: string): string {
    return extractCountryFromName(serverName) || 'UNKNOWN'
  }

  /**
   * Отправляет обновление состояния в UI
   */
  private broadcastState(): void {
    const now = Date.now()
    if (now - this.lastBroadcast < 1000) return // Ограничиваем частоту обновлений

    this.lastBroadcast = now

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('auto-switch-state-updated', this.state)
    }
  }

  /**
   * Отправляет ошибку в UI
   */
  private broadcastError(error: string): void {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('auto-switch-error', error)
    }
  }
}

// Экспортируем одиночный экземпляр сервиса
export const autoSwitchMonitor = new AutoSwitchMonitor()
