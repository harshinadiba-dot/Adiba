import React, { useState } from 'react';
import {
  CloudRain,
  GitFork,
  Package,
  Radio,
  Truck,
} from 'lucide-react';
import type { AgentLogEntry, AgentRole } from '../shared/types.ts';

interface SwarmLogViewProps {
  logs: AgentLogEntry[];
  onRunSwarm: () => void;
  isCoordinating: boolean;
}

const ROLE_LABELS: Record<AgentRole, string> = {
  weather: 'Weather Agent',
  fleet: 'Fleet Agent',
  inventory: 'Inventory Agent',
  routing: 'Routing Agent',
  coordinator: 'Coordinator Agent',
};

export const SwarmLogView: React.FC<SwarmLogViewProps> = ({
  logs,
  onRunSwarm,
  isCoordinating,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | AgentRole>('all');

  const filtered = logs.filter((l) => roleFilter === 'all' || l.role === roleFilter);

  const renderIcon = (role: AgentRole) => {
    switch (role) {
      case 'weather':
        return <CloudRain className="w-4 h-4 text-sky-700" />;
      case 'fleet':
        return <Truck className="w-4 h-4 text-slate-700" />;
      case 'inventory':
        return <Package className="w-4 h-4 text-slate-700" />;
      case 'routing':
        return <GitFork className="w-4 h-4 text-sky-700" />;
      case 'coordinator':
        return <Radio className="w-4 h-4 text-slate-900" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Swarm Reasoning Ledger</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chronological decision log across all five autonomous logistics agents
          </p>
        </div>

        <button
          type="button"
          onClick={onRunSwarm}
          disabled={isCoordinating}
          className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isCoordinating ? 'Coordinating Swarm...' : 'Run Swarm Dispatch'}
        </button>
      </div>

      {/* Segmented Role Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(['all', 'coordinator', 'weather', 'fleet', 'inventory', 'routing'] as const).map(
          (role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === role
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {role === 'all' ? 'All Agents' : ROLE_LABELS[role]}
            </button>
          )
        )}
      </div>

      {/* Decision Feed */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No agent reports recorded for this filter yet.
          </div>
        ) : (
          filtered.map((entry) => {
            const severityText =
              entry.severity === 'critical'
                ? 'text-red-700'
                : entry.severity === 'warning'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

            return (
              <article key={entry.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    {renderIcon(entry.role)}
                    <span className="font-semibold text-slate-900">
                      {ROLE_LABELS[entry.role]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium capitalize ${severityText}`}>
                      {entry.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{entry.timestamp}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{entry.cycleId}</span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900">{entry.title}</h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{entry.summary}</p>

                {entry.actions.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-600 list-disc list-inside">
                    {entry.actions.map((act, idx) => (
                      <li key={idx}>{act}</li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
