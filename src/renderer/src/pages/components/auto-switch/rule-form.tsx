import { useState } from 'react'
import { AutoSwitchRule } from '@shared/types/monitor'
import { Button } from '@renderer/components/ui/button'
import { nanoid } from 'nanoid'

/* eslint-disable react/prop-types */
interface RuleFormProps {
  rule?: AutoSwitchRule | null
  onSave: (rule: AutoSwitchRule) => void
  onCancel: () => void
  isLoading: boolean
}

const RuleForm: React.FC<RuleFormProps> = ({ rule, onSave, onCancel, isLoading }) => {
  const [formData, setFormData] = useState<AutoSwitchRule>(
    rule || {
      id: nanoid(),
      name: '',
      enabled: true,
      type: 'domain',
      triggers: [],
      preferredCountry: 'US',
      priority: 50
    }
  )
  const [domainsInput, setDomainsInput] = useState(formData.triggers.join(', '))

  const handleSave = () => {
    if (!formData.name.trim()) {
      alert('Please enter a rule name')
      return
    }

    const domains = domainsInput
      .split(',')
      .map((d) => d.trim())
      .filter((d) => d.length > 0)

    if (domains.length === 0) {
      alert('Please enter at least one domain')
      return
    }

    onSave({
      ...formData,
      triggers: domains,
      updatedAt: Date.now()
    })
  }

  return (
    <div className="p-3 rounded border border-border bg-card space-y-3">
      <h4 className="font-semibold text-sm">{rule ? 'Edit Rule' : 'New Rule'}</h4>

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Rule Name</label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          disabled={isLoading}
          placeholder="e.g., YouTube"
          className="w-full px-2 py-1 rounded border border-border bg-background text-sm"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Domains (comma-separated)</label>
        <textarea
          value={domainsInput}
          onChange={(e) => setDomainsInput(e.target.value)}
          disabled={isLoading}
          placeholder="e.g., youtube.com, youtu.be, google.com"
          className="w-full px-2 py-1 rounded border border-border bg-background text-sm resize-none h-20"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Preferred Country</label>
        <input
          type="text"
          value={formData.preferredCountry}
          onChange={(e) => setFormData({ ...formData, preferredCountry: e.target.value.toUpperCase() })}
          disabled={isLoading}
          placeholder="e.g., US, RU, JP"
          maxLength={2}
          className="w-full px-2 py-1 rounded border border-border bg-background text-sm uppercase"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Priority (0-100, higher = more important)</label>
        <input
          type="number"
          min="0"
          max="100"
          value={formData.priority || 50}
          onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 50 })}
          disabled={isLoading}
          className="w-full px-2 py-1 rounded border border-border bg-background text-sm"
        />
      </div>

      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="outline" onClick={onCancel} disabled={isLoading} className="app-nodrag">
          Cancel
        </Button>
        <Button size="sm" variant="default" onClick={handleSave} disabled={isLoading} className="app-nodrag">
          {rule ? 'Update' : 'Add'} Rule
        </Button>
      </div>
    </div>
  )
}

export default RuleForm
