import { MonitorState } from '@shared/types/monitor'
import { CheckCircle2, AlertCircle, Clock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

/* eslint-disable react/prop-types */
interface MonitorStatusProps {
  state: MonitorState
}

const MonitorStatus: React.FC<MonitorStatusProps> = ({ state }) => {
  const currentStatus = state.serverStatuses[state.currentProxy]
  const isHealthy = currentStatus?.isHealthy ?? true

  return (
    <div className="space-y-2 p-3 rounded border border-border bg-card">
      <h3 className="font-semibold text-sm flex items-center gap-2">
        {isHealthy ? (
          <CheckCircle2 className="text-green-500 text-lg" />
        ) : (
          <AlertCircle className="text-red-500 text-lg" />
        )}
        Monitor Status
      </h3>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Current Proxy:</span>
          <span className="font-medium">{state.currentProxy}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Status:</span>
          <span className={isHealthy ? 'text-green-500 font-medium' : 'text-red-500 font-medium'}>
            {isHealthy ? 'Healthy' : 'Unhealthy'}
          </span>
        </div>

        {currentStatus && (
          <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Response Time:</span>
              <span className="font-mono">{currentStatus.responseTime}ms</span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">Packet Loss:</span>
              <span className="font-mono">{currentStatus.packetLoss}%</span>
            </div>

            {currentStatus.lastCheck && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Check:</span>
                <span className="font-mono text-xs">
                  {formatDistanceToNow(new Date(currentStatus.lastCheck), { addSuffix: true })}
                </span>
              </div>
            )}
          </>
        )}

        {state.lastSwitchTime && (
          <div className="pt-2 border-t border-border">
            <div className="flex items-center gap-1 text-muted-foreground mb-1">
              <Clock className="text-xs" />
              Last Switch
            </div>
            <div className="text-xs space-y-1">
              <div>
                Time: {formatDistanceToNow(new Date(state.lastSwitchTime), { addSuffix: true })}
              </div>
              {state.lastSwitchReason && (
                <div>Reason: {state.lastSwitchReason}</div>
              )}
            </div>
          </div>
        )}
      </div>

      {Object.keys(state.serverStatuses).length > 0 && (
        <div className="pt-2 border-t border-border">
          <div className="text-xs font-semibold mb-2">Server Health Overview</div>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {Object.entries(state.serverStatuses)
              .slice(0, 10)
              .map(([name, status]) => {
                const serverStatus = status as typeof state.serverStatuses[string]
                return (
                  <div key={name} className="flex items-center justify-between text-xs">
                    <span className="truncate">{name}</span>
                    <div className="flex items-center gap-2">
                      {serverStatus.isHealthy ? (
                        <span className="text-green-500">●</span>
                      ) : (
                        <span className="text-red-500">●</span>
                      )}
                      <span className="font-mono text-muted-foreground">{serverStatus.responseTime}ms</span>
                    </div>
                  </div>
                )
              })}
            {Object.keys(state.serverStatuses).length > 10 && (
              <div className="text-xs text-muted-foreground">
                +{Object.keys(state.serverStatuses).length - 10} more servers
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default MonitorStatus
