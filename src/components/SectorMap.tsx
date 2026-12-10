import React from 'react';
import {
  AlertTriangle,
  CloudRain,
  Navigation,
  ShieldAlert,
  Truck,
  Waves,
  Wind,
} from 'lucide-react';
import { VEHICLE_LABELS } from '../shared/sectorData.ts';
import type {
  ReliefOrder,
  RoadCondition,
  RoadEdge,
  SectorNode,
  Vehicle,
  WeatherCell,
} from '../shared/types.ts';

interface SectorMapProps {
  nodes: SectorNode[];
  edges: RoadEdge[];
  vehicles: Vehicle[];
  orders: ReliefOrder[];
  weatherCells: WeatherCell[];
  selectedEdgeId: string | null;
  selectedNodeId: string | null;
  selectedVehicleId: string | null;
  onSelectEdge: (edgeId: string | null) => void;
  onSelectNode: (nodeId: string | null) => void;
  onSelectVehicle: (vehicleId: string | null) => void;
  onUpdateEdgeCondition: (edgeId: string, condition: RoadCondition) => void;
}

function getVehicleCoords(vehicle: Vehicle, nodes: SectorNode[]): { x: number; y: number } {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  if (vehicle.status === 'idle' || vehicle.routePath.length < 2) {
    const n = nodeMap.get(vehicle.currentNodeId);
    return n ? { x: n.x, y: n.y } : { x: 150, y: 120 };
  }

  const fromId = vehicle.routePath[vehicle.edgeIndex];
  const toId = vehicle.routePath[vehicle.edgeIndex + 1];
  const fromNode = nodeMap.get(fromId);
  const toNode = nodeMap.get(toId);
  if (!fromNode || !toNode) {
    const fallback = nodeMap.get(vehicle.currentNodeId);
    return fallback ? { x: fallback.x, y: fallback.y } : { x: 150, y: 120 };
  }

  const t = Math.max(0, Math.min(1, vehicle.edgeProgress));
  return {
    x: fromNode.x + (toNode.x - fromNode.x) * t,
    y: fromNode.y + (toNode.y - fromNode.y) * t,
  };
}

export const SectorMap: React.FC<SectorMapProps> = ({
  nodes,
  edges,
  vehicles,
  orders,
  weatherCells,
  selectedEdgeId,
  selectedNodeId,
  selectedVehicleId,
  onSelectEdge,
  onSelectNode,
  onSelectVehicle,
  onUpdateEdgeCondition,
}) => {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null;
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Map Canvas Header Strip */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="font-display font-semibold text-slate-900 text-sm">
            Coastal Delta Sector Grid
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span>Click any corridor to inject or clear road hazards</span>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-400 inline-block" />
            Clear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-600 inline-block" />
            Advisory
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-red-600 inline-block" />
            Flooded / Blocked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-sky-600 inline-block" />
            Active Route
          </span>
        </div>
      </div>

      {/* Main SVG Spatial Map */}
      <div className="relative w-full bg-[#F4F7FA]">
        <svg
          viewBox="0 0 1000 620"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive disaster logistics sector map"
          onClick={() => {
            onSelectEdge(null);
            onSelectNode(null);
            onSelectVehicle(null);
          }}
        >
          <defs>
            <pattern id="sector-grid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path
                d="M 50 0 L 0 0 0 50"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="0.75"
              />
            </pattern>
            <radialGradient id="rain-cell" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.18" />
              <stop offset="70%" stopColor="#0284C7" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="flood-cell" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="0.18" />
              <stop offset="75%" stopColor="#DC2626" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Topographic Grid Backdrop */}
          <rect width="1000" height="620" fill="url(#sector-grid)" />

          {/* Coordinate Ticks */}
          {[150, 350, 550, 750, 900].map((gx, i) => (
            <text
              key={gx}
              x={gx}
              y={22}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono"
            >
              0{i + 1}E
            </text>
          ))}
          {[120, 280, 440, 560].map((gy, i) => (
            <text
              key={gy}
              x={18}
              y={gy}
              className="fill-slate-400 text-[10px] font-mono"
            >
              1{i}N
            </text>
          ))}

          {/* Topographic Ridge Contours (Highland West & North) */}
          <path
            d="M -20 260 Q 170 210, 260 60"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <path
            d="M -20 560 Q 160 470, 270 300"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Coastal Bay & River Estuary Geography */}
          <path
            d="M 940 -10 C 900 130, 955 310, 910 470 C 885 550, 930 610, 1010 630 L 1010 -10 Z"
            fill="#DCEAF5"
            stroke="#BAE0F5"
            strokeWidth="1.5"
          />
          <path
            d="M 240 285 C 330 330, 430 345, 515 390 C 600 435, 650 515, 760 535 C 830 548, 895 510, 930 470"
            fill="none"
            stroke="#CBE3F4"
            strokeWidth="20"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 240 285 C 330 330, 430 345, 515 390 C 600 435, 650 515, 760 535 C 830 548, 895 510, 930 470"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="2"
            strokeDasharray="8 6"
            opacity="0.7"
          />
          <text x={455} y={376} className="fill-sky-700/70 text-[10px] font-mono">
            RIVERBEND CHANNEL
          </text>

          {/* Weather Cells Overlay */}
          {weatherCells.map((cell) => (
            <g key={cell.id} className="pointer-events-none">
              <circle
                cx={cell.centerX}
                cy={cell.centerY}
                r={cell.radius}
                fill={cell.condition === 'flash_flood' ? 'url(#flood-cell)' : 'url(#rain-cell)'}
              />
              <circle
                cx={cell.centerX}
                cy={cell.centerY}
                r={cell.radius}
                fill="none"
                stroke={cell.condition === 'flash_flood' ? '#DC2626' : '#0284C7'}
                strokeWidth="1"
                strokeDasharray="5 5"
                opacity="0.45"
              />
              <text
                x={cell.centerX}
                y={cell.centerY - cell.radius + 16}
                textAnchor="middle"
                className={`text-[10px] font-medium ${
                  cell.condition === 'flash_flood' ? 'fill-red-700' : 'fill-sky-800'
                }`}
              >
                {cell.name} ({cell.rainfallMmHr} mm/hr)
              </text>
            </g>
          ))}

          {/* Road Edges */}
          {edges.map((edge) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;

            const isSelected = edge.id === selectedEdgeId;
            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;

            let strokeColor = '#94A3B8';
            let strokeDash: string | undefined = undefined;
            let strokeWidth = isSelected ? 6 : 4;

            if (edge.condition === 'advisory') {
              strokeColor = '#D97706';
              strokeDash = '7 4';
            } else if (edge.condition === 'flooded') {
              strokeColor = '#DC2626';
              strokeDash = '4 4';
            } else if (edge.condition === 'blocked') {
              strokeColor = '#7F1D1D';
              strokeDash = '2 4';
            }

            return (
              <g
                key={edge.id}
                className="cursor-pointer group"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id);
                  onSelectNode(null);
                  onSelectVehicle(null);
                }}
              >
                {/* Invisible wide hit-area for reliable clicking */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="transparent"
                  strokeWidth={22}
                />

                {/* Selection halo */}
                {isSelected && (
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#0F172A"
                    strokeWidth={10}
                    strokeLinecap="round"
                    opacity={0.18}
                  />
                )}

                {/* Road base */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#FFFFFF"
                  strokeWidth={strokeWidth + 3}
                  strokeLinecap="round"
                />
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDash}
                  strokeLinecap="round"
                />

                {/* Bridge or Hazard indicator at midpoint */}
                {(edge.condition === 'flooded' || edge.condition === 'blocked') && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <circle r="10" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
                    <path
                      d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {edge.condition === 'advisory' && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <circle r="9" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.5" />
                    <text
                      y="3.5"
                      textAnchor="middle"
                      className="fill-white text-[10px] font-bold"
                    >
                      !
                    </text>
                  </g>
                )}

                {edge.condition === 'clear' && edge.isBridge && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x="-12"
                      y="-7"
                      width="24"
                      height="14"
                      rx="3"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                      strokeWidth="1"
                    />
                    <text
                      y="3"
                      textAnchor="middle"
                      className="fill-slate-600 text-[8px] font-mono font-medium"
                    >
                      BRG
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Active Vehicle Routes */}
          {vehicles
            .filter((v) => v.status === 'en_route' && v.routePath.length >= 2)
            .map((v) => {
              const pts = v.routePath
                .map((id) => nodeMap.get(id))
                .filter((n): n is SectorNode => Boolean(n));
              if (pts.length < 2) return null;
              const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              const isDrone = v.type === 'cargo_drone';
              const isSelected = v.id === selectedVehicleId;

              return (
                <path
                  key={`route-${v.id}`}
                  d={d}
                  fill="none"
                  stroke={isDrone ? '#4F46E5' : '#0284C7'}
                  strokeWidth={isSelected ? 3.5 : 2.5}
                  strokeDasharray={isDrone ? '4 4' : '8 5'}
                  opacity={isSelected ? 1 : 0.8}
                  className="pointer-events-none"
                />
              );
            })}

          {/* Sector Nodes */}
          {nodes.map((node) => {
            const isSelected = node.id === selectedNodeId;
            const pendingCritical = orders.some(
              (o) =>
                o.shelterId === node.id &&
                o.status === 'pending' &&
                o.priority === 'critical'
            );
            const pendingAny = orders.some(
              (o) => o.shelterId === node.id && o.status !== 'delivered'
            );

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(node.id);
                  onSelectEdge(null);
                  onSelectVehicle(null);
                }}
              >
                {isSelected && (
                  <circle
                    r="23"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                )}

                {node.kind === 'depot' && (
                  <>
                    <rect
                      x="-13"
                      y="-13"
                      width="26"
                      height="26"
                      rx="5"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      y="3.5"
                      textAnchor="middle"
                      className="fill-white text-[9px] font-mono font-semibold"
                    >
                      DEP
                    </text>
                  </>
                )}

                {node.kind === 'shelter' && (
                  <>
                    <circle
                      r="14"
                      fill={pendingCritical ? '#DC2626' : pendingAny ? '#D97706' : '#16A34A'}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M -4.5 0 L 4.5 0 M 0 -4.5 L 0 4.5"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </>
                )}

                {node.kind === 'junction' && (
                  <circle
                    r="8"
                    fill="#FFFFFF"
                    stroke="#475569"
                    strokeWidth="2.5"
                  />
                )}

                {/* Node Label */}
                <g transform="translate(0, 26)">
                  <rect
                    x="-62"
                    y="-10"
                    width="124"
                    height="17"
                    rx="3"
                    fill="#FFFFFF"
                    fillOpacity="0.9"
                    stroke="#E2E8F0"
                    strokeWidth="0.75"
                  />
                  <text
                    y="1.5"
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-medium"
                  >
                    {node.code} · {node.name.split(' ')[0]}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Vehicles */}
          {vehicles.map((vehicle) => {
            const { x, y } = getVehicleCoords(vehicle, nodes);
            const isSelected = vehicle.id === selectedVehicleId;
            const offset =
              vehicle.status === 'idle'
                ? (vehicles.filter((v) => v.currentNodeId === vehicle.currentNodeId && v.status === 'idle').indexOf(vehicle) - 0.5) * 26
                : 0;
            const vx = x + offset;
            const vy = vehicle.status === 'idle' ? y - 24 : y;

            const fillColor =
              vehicle.status === 'rerouting'
                ? '#D97706'
                : vehicle.status === 'en_route'
                  ? vehicle.type === 'cargo_drone'
                    ? '#4F46E5'
                    : '#0284C7'
                  : '#475569';

            return (
              <g
                key={vehicle.id}
                transform={`translate(${vx}, ${vy})`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectVehicle(vehicle.id);
                  onSelectEdge(null);
                  onSelectNode(null);
                }}
              >
                {isSelected && (
                  <circle r="17" fill="none" stroke="#0F172A" strokeWidth="2" />
                )}
                <circle
                  r="11"
                  fill={fillColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  y="3"
                  textAnchor="middle"
                  className="fill-white text-[8px] font-mono font-semibold"
                >
                  {vehicle.type === 'cargo_drone'
                    ? 'UAV'
                    : vehicle.type === 'amphibious'
                      ? 'AMP'
                      : vehicle.type === 'medical_van'
                        ? 'MED'
                        : 'TRK'}
                </text>
                <text
                  y="-15"
                  textAnchor="middle"
                  className="fill-slate-900 text-[9px] font-mono font-semibold"
                >
                  {vehicle.callsign}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Contextual Inspector Bar (Docked cleanly inside bottom edge when an item is selected) */}
        {(selectedEdge || selectedNode || selectedVehicle) && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-4">
            {selectedEdge && (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <Waves className="w-4 h-4 text-slate-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {selectedEdge.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {selectedEdge.distanceKm} km · Elev {selectedEdge.elevationM} m · Water{' '}
                      {selectedEdge.waterLevelCm} cm · Status: {selectedEdge.condition.toUpperCase()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateEdgeCondition(selectedEdge.id, 'clear')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      selectedEdge.condition === 'clear'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Mark Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateEdgeCondition(selectedEdge.id, 'advisory')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      selectedEdge.condition === 'advisory'
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Rain Advisory
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateEdgeCondition(selectedEdge.id, 'flooded')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      selectedEdge.condition === 'flooded'
                        ? 'bg-red-50 border-red-300 text-red-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Flood Road
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateEdgeCondition(selectedEdge.id, 'blocked')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      selectedEdge.condition === 'blocked'
                        ? 'bg-red-100 border-red-400 text-red-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Block Corridor
                  </button>
                </div>
              </>
            )}

            {selectedNode && (
              <>
                <div className="flex items-center gap-3">
                  {selectedNode.kind === 'shelter' ? (
                    <ShieldAlert className="w-4 h-4 text-slate-700 shrink-0" />
                  ) : (
                    <Navigation className="w-4 h-4 text-slate-700 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {selectedNode.name} ({selectedNode.code})
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Elevation {selectedNode.elevationM} m
                      {selectedNode.kind === 'shelter'
                        ? ` · ${selectedNode.populationAffected} residents staged`
                        : ''}
                      {selectedNode.inventory
                        ? ` · Med ${selectedNode.inventory.medical} / Water ${selectedNode.inventory.water} / Rations ${selectedNode.inventory.rations} / Power ${selectedNode.inventory.power}`
                        : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectNode(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md whitespace-nowrap shrink-0"
                >
                  Close
                </button>
              </>
            )}

            {selectedVehicle && (
              <>
                <div className="flex items-center gap-3">
                  <Truck className="w-4 h-4 text-sky-700 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {selectedVehicle.callsign} · {VEHICLE_LABELS[selectedVehicle.type]}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Status: {selectedVehicle.status.replace('_', ' ')} · Fuel{' '}
                      {Math.round(selectedVehicle.fuelPct)}% · Cap {selectedVehicle.capacityUnits}{' '}
                      units · Speed {selectedVehicle.speedKmh} km/h
                      {selectedVehicle.routePath.length > 0
                        ? ` · Path: ${selectedVehicle.routePath.join(' -> ')}`
                        : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectVehicle(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md whitespace-nowrap shrink-0"
                >
                  Close
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Weather & Quick Hazard Bar */}
      <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4 text-slate-600">
          {weatherCells.map((wx) => (
            <span key={wx.id} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              {wx.condition === 'high_wind' ? (
                <Wind className="w-3.5 h-3.5 text-amber-600" />
              ) : wx.condition === 'flash_flood' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              ) : (
                <CloudRain className="w-3.5 h-3.5 text-sky-600" />
              )}
              <span>
                {wx.name}: {wx.rainfallMmHr}mm/h · {wx.windKmh}km/h
              </span>
            </span>
          ))}
        </div>
        <span className="text-slate-400">
          Select any corridor segment above to simulate flood or road blockage
        </span>
      </div>
    </div>
  );
};
