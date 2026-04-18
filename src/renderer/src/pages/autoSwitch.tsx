import { useEffect, useState } from 'react'
import BasePage from '@renderer/components/base/base-page'
import { Button } from '@renderer/components/ui/button'
import { Plus, Power, Loader2 } from 'lucide-react'
import { AutoSwitchConfig, AutoSwitchRule, MonitorState } from '@shared/types/monitor'
import RulesList from './components/auto-switch/rules-list'
import RuleForm from './components/auto-switch/rule-form'
import MonitorStatus from './components/auto-switch/monitor-status'

const AutoSwitch: React.FC = () => {
  const [config, setConfig] = useState<AutoSwitchConfig | null>(null)
  const [monitorState, setMonitorState] = useState<MonitorState | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showRuleForm, setShowRuleForm] = useState(false)
  const [editingRule, setEditingRule] = useState<AutoSwitchRule | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Загружаем конфигурацию при монтировании
  useEffect(() => {
    loadConfig()
    loadState()
    setupListeners()

    return () => {
      // Cleanup IPC listeners
      window.electron.ipcRenderer.removeAllListeners('auto-switch-state-updated')
      window.electron.ipcRenderer.removeAllListeners('auto-switch-error')
    }
  }, [])

  const loadConfig = async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('autoSwitchGetConfig')
      setConfig(result)
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      console.error('[AutoSwitch] Failed to load config:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const loadState = async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('autoSwitchGetState')
      setMonitorState(result)
    } catch (err) {
      console.error('[AutoSwitch] Failed to load state:', err)
    }
  }

  const setupListeners = () => {
    window.electron.ipcRenderer.on('auto-switch-state-updated', (_event, state) => {
      setMonitorState(state)
    })

    window.electron.ipcRenderer.on('auto-switch-error', (_event, error) => {
      setError(error)
    })
  }

  const toggleMonitor = async () => {
    if (!config) return

    try {
      setIsLoading(true)
      const newState = !config.enabled

      if (newState) {
        await window.electron.ipcRenderer.invoke('autoSwitchStart')
      } else {
        await window.electron.ipcRenderer.invoke('autoSwitchStop')
      }

      const updatedConfig = { ...config, enabled: newState }
      await window.electron.ipcRenderer.invoke('autoSwitchUpdateConfig', updatedConfig)
      setConfig(updatedConfig)
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      console.error('[AutoSwitch] Failed to toggle monitor:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddRule = () => {
    setEditingRule(null)
    setShowRuleForm(true)
  }

  const handleEditRule = (rule: AutoSwitchRule) => {
    setEditingRule(rule)
    setShowRuleForm(true)
  }

  const handleSaveRule = async (rule: AutoSwitchRule) => {
    if (!config) return

    try {
      setIsLoading(true)

      if (editingRule) {
        await window.electron.ipcRenderer.invoke('autoSwitchUpdateRule', rule.id, rule)
      } else {
        await window.electron.ipcRenderer.invoke('autoSwitchAddRule', rule)
      }

      const updatedConfig = {
        ...config,
        rules: editingRule
          ? config.rules.map((r) => (r.id === rule.id ? rule : r))
          : [...config.rules, rule]
      }

      setConfig(updatedConfig)
      setShowRuleForm(false)
      setEditingRule(null)
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      console.error('[AutoSwitch] Failed to save rule:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteRule = async (ruleId: string) => {
    if (!config) return

    try {
      setIsLoading(true)
      await window.electron.ipcRenderer.invoke('autoSwitchDeleteRule', ruleId)

      const updatedConfig = {
        ...config,
        rules: config.rules.filter((r) => r.id !== ruleId)
      }

      setConfig(updatedConfig)
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      console.error('[AutoSwitch] Failed to delete rule:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateConfig = async (updates: Partial<AutoSwitchConfig>) => {
    if (!config) return

    try {
      setIsLoading(true)
      const newConfig = { ...config, ...updates }
      await window.electron.ipcRenderer.invoke('autoSwitchUpdateConfig', newConfig)
      setConfig(newConfig)
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      console.error('[AutoSwitch] Failed to update config:', err)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading && !config) {
    return (
      <BasePage title="Auto-Switch Monitor">
        <div className="flex items-center justify-center h-full">
          <Loader2 className="animate-spin text-lg" />
        </div>
      </BasePage>
    )
  }

  return (
    <BasePage
      title="Auto-Switch Monitor"
      header={
        <Button
          size="icon-sm"
          variant="default"
          className="app-nodrag"
          onClick={toggleMonitor}
          disabled={isLoading}
        >
          <Power className={`text-lg ${config?.enabled ? 'text-green-500' : ''}`} />
        </Button>
      }
    >
      <div className="p-4 space-y-4 overflow-y-auto">
        {error && (
          <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-500 text-sm">
            {error}
          </div>
        )}

        {config && (
          <>
            {/* Status Section */}
            {monitorState && <MonitorStatus state={monitorState} />}

            {/* Configuration Section */}
            <div className="space-y-3 p-3 rounded border border-border bg-card">
              <h3 className="font-semibold text-sm">Settings</h3>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Check Interval (seconds)</label>
                <input
                  type="number"
                  min="10"
                  max="300"
                  value={config.checkInterval}
                  onChange={(e) =>
                    handleUpdateConfig({ checkInterval: parseInt(e.target.value) || 30 })
                  }
                  disabled={isLoading}
                  className="w-full px-2 py-1 rounded border border-border bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">
                  Health Check Timeout (ms)
                </label>
                <input
                  type="number"
                  min="1000"
                  max="30000"
                  value={config.healthCheckTimeout}
                  onChange={(e) =>
                    handleUpdateConfig({ healthCheckTimeout: parseInt(e.target.value) || 5000 })
                  }
                  disabled={isLoading}
                  className="w-full px-2 py-1 rounded border border-border bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Failure Threshold</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={config.failureThreshold}
                  onChange={(e) =>
                    handleUpdateConfig({ failureThreshold: parseInt(e.target.value) || 3 })
                  }
                  disabled={isLoading}
                  className="w-full px-2 py-1 rounded border border-border bg-background text-sm"
                />
              </div>
            </div>

            {/* Rules Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Routing Rules</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAddRule}
                  disabled={isLoading}
                  className="app-nodrag"
                >
                  <Plus className="text-lg mr-1" />
                  Add Rule
                </Button>
              </div>

              {showRuleForm && (
                <RuleForm
                  rule={editingRule}
                  onSave={handleSaveRule}
                  onCancel={() => {
                    setShowRuleForm(false)
                    setEditingRule(null)
                  }}
                  isLoading={isLoading}
                />
              )}

              {config.rules.length > 0 ? (
                <RulesList
                  rules={config.rules}
                  onEdit={handleEditRule}
                  onDelete={handleDeleteRule}
                  isLoading={isLoading}
                />
              ) : (
                <div className="p-4 rounded border border-dashed border-border text-center text-muted-foreground text-sm">
                  No routing rules configured. Add one to get started!
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </BasePage>
  )
}

export default AutoSwitch
