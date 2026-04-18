import { AutoSwitchRule } from '@shared/types/monitor'
import { Edit2, Trash2 } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'

/* eslint-disable react/prop-types */
interface RulesListProps {
  rules: AutoSwitchRule[]
  onEdit: (rule: AutoSwitchRule) => void
  onDelete: (ruleId: string) => void
  isLoading: boolean
}

const RulesList: React.FC<RulesListProps> = ({ rules, onEdit, onDelete, isLoading }) => {
  return (
    <div className="space-y-2">
      {rules.map((rule) => (
        <div
          key={rule.id}
          className="p-3 rounded border border-border bg-card flex items-center justify-between gap-2"
        >
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{rule.name}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {rule.type === 'domain' && (
                <>
                  <div>Domains: {rule.triggers.join(', ')}</div>
                  <div>Country: {rule.preferredCountry}</div>
                </>
              )}
            </div>
            {rule.priority && (
              <div className="text-xs text-muted-foreground">Priority: {rule.priority}</div>
            )}
          </div>

          <div className="flex gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => onEdit(rule)}
              disabled={isLoading}
              className="app-nodrag"
            >
              <Edit2 className="text-sm" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => onDelete(rule.id)}
              disabled={isLoading}
              className="app-nodrag"
            >
              <Trash2 className="text-sm text-red-500" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default RulesList
