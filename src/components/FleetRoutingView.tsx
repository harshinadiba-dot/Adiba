import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { VEHICLE_LABELS } from '../shared/sectorData.ts';
import type {
  RoadCondition,
  RoadEdge,
  SectorNode,
  Vehicle,
  VehicleStatus,
} from '../shared/types.ts';

interface FleetRoutingViewProps {
  vehicles: Vehicle[];
  edges: RoadEdge[];
  nodes: SectorNode[];
  onUpdateEdgeCondition: (edgeId: string, condition: RoadCondition) => void;
  onRefuelVehicle: (vehicleId: string) => void;
}

export const FleetRoutingView: React.FC<FleetRoutingViewProps> = ({
  vehicles,
  edges,
  nodes,
  onUpdateEdgeCondition,
  onRefuelVehicle,
}) => {
  const [roadFilter, setRoadFilter] = useState<'all' | RoadCondition>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vehicleStatusFilter, setVehicleStatusFilter] = useState<'all' | VehicleStatus>('all');

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const filteredVehicles = vehicles.filter((v) => {
    if (vehicleStatusFilter !== 'all' && v.status !== vehicleStatusFilter) return false;
    if (
      searchQuery &&
      !v.callsign.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !VEHICLE_LABELS[v.type].toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const filteredEdges = edges.filter((e) => {
    if (roadFilter !== 'all' && e.condition !== roadFilter) return false;
    if (
      searchQuery &&
      !e.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Fleet & Corridor Telemetry</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live vehicle readiness, active delivery paths, and sector corridor passability
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter callsign or corridor..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>
      </div>

      {/* Fleet Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Active Fleet Roster</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'en_route', 'idle', 'rerouting'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setVehicleStatusFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  vehicleStatusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all' ? 'All Units' : status.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Callsign</th>
                <th className="py-2.5 px-4">Platform</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Location / Active Route</th>
                <th className="py-2.5 px-4 text-right">Capacity</th>
                <th className="py-2.5 px-4 text-right">Speed</th>
                <th className="py-2.5 px-4 text-right">Fuel</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredVehicles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No vehicles match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((v) => {
                  const currentNode = nodeMap.get(v.currentNodeId);
                  const statusTone =
                    v.status === 'en_route'
                      ? 'text-sky-700'
                      : v.status === 'rerouting'
                        ? 'text-amber-700'
                        : 'text-emerald-700';

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {v.callsign}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{VEHICLE_LABELS[v.type]}</td>
                      <td className={`py-3 px-4 font-medium capitalize ${statusTone}`}>
                        {v.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs font-mono">
                        {v.routePath.length > 1
                          ? v.routePath
                              .map((id) => nodeMap.get(id)?.code ?? id)
                              .join(' -> ')
                          : `Staged at ${currentNode?.name ?? v.currentNodeId}`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {v.capacityUnits} u
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {v.speedKmh} km/h
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {Math.round(v.fuelPct)}%
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onRefuelVehicle(v.id)}
                          disabled={v.fuelPct >= 99}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          Refuel
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Road Network Corridors */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Sector Road Network</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'clear', 'advisory', 'flooded', 'blocked'] as const).map((cond) => (
              <button
                key={cond}
                type="button"
                onClick={() => setRoadFilter(cond)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap shrink-0 ${
                  roadFilter === cond
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cond}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Corridor</th>
                <th className="py-2.5 px-4">Link</th>
                <th className="py-2.5 px-4 text-right">Dist</th>
                <th className="py-2.5 px-4 text-right">Elev</th>
                <th className="py-2.5 px-4 text-right">Water</th>
                <th className="py-2.5 px-4">Condition</th>
                <th className="py-2.5 px-4 text-right">Hazard Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredEdges.map((edge) => {
                const fromCode = nodeMap.get(edge.from)?.code ?? edge.from;
                const toCode = nodeMap.get(edge.to)?.code ?? edge.to;
                const condColor =
                  edge.condition === 'clear'
                    ? 'text-emerald-700'
                    : edge.condition === 'advisory'
                      ? 'text-amber-700'
                      : 'text-red-700';

                return (
                  <tr key={edge.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {edge.name}
                      {edge.isBridge && (
                        <span className="ml-2 text-xs text-slate-400 font-normal">Bridge</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                      {fromCode} - {toCode}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {edge.distanceKm} km
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {edge.elevationM} m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {edge.waterLevelCm} cm
                    </td>
                    <td className={`py-2.5 px-4 font-medium capitalize ${condColor}`}>
                      {edge.condition}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEdgeCondition(
                              edge.id,
                              edge.condition === 'flooded' ? 'clear' : 'flooded'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          {edge.condition === 'flooded' ? 'Clear Flood' : 'Flood'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEdgeCondition(
                              edge.id,
                              edge.condition === 'blocked' ? 'clear' : 'blocked'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          {edge.condition === 'blocked' ? 'Reopen' : 'Block'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
