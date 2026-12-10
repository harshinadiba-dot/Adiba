import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CloudRain,
  GitFork,
  LayoutGrid,
  Menu,
  Package,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Truck,
  Waves,
  X,
} from 'lucide-react';
import { DepotInventoryView } from './components/DepotInventoryView.tsx';
import { FleetRoutingView } from './components/FleetRoutingView.tsx';
import { NewOrderModal } from './components/NewOrderModal.tsx';
import { SectorMap } from './components/SectorMap.tsx';
import { SwarmLogView } from './components/SwarmLogView.tsx';
import {
  INITIAL_AGENT_LOGS,
  INITIAL_EDGES,
  INITIAL_NODES,
  INITIAL_ORDERS,
  INITIAL_VEHICLES,
  INITIAL_WEATHER_CELLS,
  SUPPLY_LABELS,
  canVehicleTraverseEdge,
  findShortestSafePath,
} from './shared/sectorData.ts';
import type {
  AgentLogEntry,
  AgentRole,
  OrderPriority,
  ReliefOrder,
  RoadCondition,
  RoadEdge,
  SectorNode,
  SupplyType,
  SwarmCoordinateResult,
  Vehicle,
  WeatherCell,
} from './shared/types.ts';

type WorkspaceTab = 'command' | 'fleet' | 'inventory' | 'swarm';

const AGENT_ROSTER: Array<{
  role: AgentRole;
  name: string;
  responsibility: string;
}> = [
  { role: 'weather', name: 'Weather Agent', responsibility: 'Flood & storm telemetry' },
  { role: 'fleet', name: 'Fleet Agent', responsibility: 'Vehicle tracking & fuel' },
  { role: 'inventory', name: 'Inventory Agent', responsibility: 'Depot stock matching' },
  { role: 'routing', name: 'Routing Agent', responsibility: 'Safe corridor pathing' },
  { role: 'coordinator', name: 'Coordinator', responsibility: 'Autonomous dispatch' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('command');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [nodes, setNodes] = useState<SectorNode[]>(() => structuredClone(INITIAL_NODES));
  const [edges, setEdges] = useState<RoadEdge[]>(() => structuredClone(INITIAL_EDGES));
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => structuredClone(INITIAL_VEHICLES));
  const [orders, setOrders] = useState<ReliefOrder[]>(() => structuredClone(INITIAL_ORDERS));
  const [weatherCells, setWeatherCells] = useState<WeatherCell[]>(() =>
    structuredClone(INITIAL_WEATHER_CELLS)
  );
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>(() =>
    structuredClone(INITIAL_AGENT_LOGS)
  );

  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  const [isSimRunning, setIsSimRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [isCoordinating, setIsCoordinating] = useState(false);
  const [swarmError, setSwarmError] = useState<string | null>(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [deliveredUnitsTotal, setDeliveredUnitsTotal] = useState(0);

  // Refs to ensure async swarm coordination reads current snapshots without stale closures
  const stateRef = useRef({ nodes, edges, vehicles, orders, weatherCells });
  stateRef.current = { nodes, edges, vehicles, orders, weatherCells };

  const triggerSwarmCoordination = useCallback(
    async (
      triggerReason: string,
      overrideState?: {
        nodes?: SectorNode[];
        edges?: RoadEdge[];
        vehicles?: Vehicle[];
        orders?: ReliefOrder[];
        weatherCells?: WeatherCell[];
      }
    ) => {
      setIsCoordinating(true);
      setSwarmError(null);

      const snapshot = {
        nodes: overrideState?.nodes ?? stateRef.current.nodes,
        edges: overrideState?.edges ?? stateRef.current.edges,
        vehicles: overrideState?.vehicles ?? stateRef.current.vehicles,
        orders: overrideState?.orders ?? stateRef.current.orders,
        weatherCells: overrideState?.weatherCells ?? stateRef.current.weatherCells,
      };

      try {
        const response = await fetch('/api/swarm/coordinate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...snapshot,
            triggerReason,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `Swarm coordination failed (${response.status})`);
        }

        const result = payload as SwarmCoordinateResult;

        // Apply coordinator road advisories and assignments atomically
        const nextEdges = snapshot.edges.map((e) => {
          const advisory = result.coordinatorPlan.roadAdvisories.find(
            (ra) => ra.edgeId === e.id
          );
          if (advisory && e.condition === 'clear' && advisory.recommendedCondition === 'advisory') {
            return { ...e, condition: 'advisory' as RoadCondition, waterLevelCm: Math.max(e.waterLevelCm, 16) };
          }
          return e;
        });

        const nextNodes = structuredClone(snapshot.nodes);
        const nextVehicles = structuredClone(snapshot.vehicles);
        const nextOrders = structuredClone(snapshot.orders);

        for (const assign of result.coordinatorPlan.assignments) {
          const order = nextOrders.find((o) => o.id === assign.orderId);
          const vehicle = nextVehicles.find((v) => v.id === assign.vehicleId);
          const depot = nextNodes.find((n) => n.id === assign.depotId);
          if (!order || !vehicle || !depot) continue;

          const leg1 = findShortestSafePath(
            vehicle.currentNodeId,
            depot.id,
            nextEdges,
            nextNodes,
            vehicle.type,
            vehicle.speedKmh
          );
          const leg2 = findShortestSafePath(
            depot.id,
            order.shelterId,
            nextEdges,
            nextNodes,
            vehicle.type,
            vehicle.speedKmh
          );

          if (!leg1 || !leg2) continue;

          const combinedPath = [...leg1.path, ...leg2.path.slice(1)];
          const totalEta = leg1.estimatedMinutes + leg2.estimatedMinutes;

          // Deduct from depot stock
          if (depot.inventory) {
            const avail = depot.inventory[order.supplyType] ?? 0;
            depot.inventory[order.supplyType] = Math.max(0, avail - order.quantity);
          }

          vehicle.status = 'en_route';
          vehicle.assignedOrderId = order.id;
          vehicle.targetNodeId = order.shelterId;
          vehicle.routePath = combinedPath.length >= 2 ? combinedPath : [vehicle.currentNodeId, order.shelterId];
          vehicle.edgeIndex = 0;
          vehicle.edgeProgress = 0;
          vehicle.cargo = { [order.supplyType]: order.quantity };

          order.status = 'in_transit';
          order.assignedVehicleId = vehicle.id;
          order.sourceDepotId = depot.id;
          order.etaMinutes = totalEta;
        }

        setEdges(nextEdges);
        setNodes(nextNodes);
        setVehicles(nextVehicles);
        setOrders(nextOrders);

        const newEntries: AgentLogEntry[] = [
          {
            id: `${result.cycleId}-co`,
            cycleId: result.cycleId,
            timestamp: result.timestamp,
            role: 'coordinator',
            title: `Swarm Dispatch Cycle · ${result.coordinatorPlan.assignments.length} Order(s) Assigned`,
            summary: result.coordinatorPlan.summary,
            actions: [
              ...result.coordinatorPlan.assignments.map(
                (a) => `${a.orderId} -> ${a.vehicleId} via ${a.depotId}: ${a.rationale}`
              ),
              ...result.coordinatorPlan.actions,
            ],
            severity:
              result.weatherReport.riskLevel === 'severe' ? 'critical' : 'nominal',
          },
          {
            id: `${result.cycleId}-rt`,
            cycleId: result.cycleId,
            timestamp: result.timestamp,
            role: 'routing',
            title: 'Corridor Safety & Path Evaluation',
            summary: result.routingReport.summary,
            actions: [
              ...result.routingReport.corridorWarnings,
              ...result.routingReport.actions,
            ],
            severity:
              result.routingReport.corridorWarnings.length > 0 ? 'warning' : 'nominal',
          },
          {
            id: `${result.cycleId}-inv`,
            cycleId: result.cycleId,
            timestamp: result.timestamp,
            role: 'inventory',
            title: 'Depot Reserve Allocation',
            summary: result.inventoryReport.summary,
            actions: [
              ...result.inventoryReport.stockAlerts,
              ...result.inventoryReport.actions,
            ],
            severity:
              result.inventoryReport.stockAlerts.length > 0 ? 'warning' : 'nominal',
          },
          {
            id: `${result.cycleId}-fl`,
            cycleId: result.cycleId,
            timestamp: result.timestamp,
            role: 'fleet',
            title: 'Fleet Readiness & Telemetry',
            summary: result.fleetReport.summary,
            actions: result.fleetReport.actions,
            severity:
              result.fleetReport.rerouteVehicleIds.length > 0 ? 'warning' : 'nominal',
          },
          {
            id: `${result.cycleId}-wx`,
            cycleId: result.cycleId,
            timestamp: result.timestamp,
            role: 'weather',
            title: `Weather Risk: ${result.weatherReport.riskLevel.toUpperCase()}`,
            summary: result.weatherReport.summary,
            actions: result.weatherReport.actions,
            severity:
              result.weatherReport.riskLevel === 'severe'
                ? 'critical'
                : result.weatherReport.riskLevel === 'elevated'
                  ? 'warning'
                  : 'nominal',
          },
        ];

        setAgentLogs((prev) => [...newEntries, ...prev].slice(0, 60));
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Unable to complete swarm coordination cycle.';
        setSwarmError(message);
      } finally {
        setIsCoordinating(false);
      }
    },
    []
  );

  // Live vehicle movement & autonomous corridor obstacle detection
  useEffect(() => {
    if (!isSimRunning) return;

    const intervalMs = simSpeed === 2 ? 350 : 700;
    const timer = window.setInterval(() => {
      setVehicles((prevVehicles) => {
        const currentEdges = stateRef.current.edges;
        const currentNodes = stateRef.current.nodes;
        const completedDeliveries: Array<{ orderId: string; units: number; callsign: string }> = [];
        const autoReroutes: string[] = [];

        const updated = prevVehicles.map((v) => {
          if (v.status !== 'en_route' || v.routePath.length < 2) return v;

          // Check if current or upcoming edge on route became impassable
          const curFrom = v.routePath[v.edgeIndex];
          const curTo = v.routePath[v.edgeIndex + 1];
          const activeEdge = currentEdges.find(
            (e) => (e.from === curFrom && e.to === curTo) || (e.from === curTo && e.to === curFrom)
          );

          const remainingBlocked = v.routePath.slice(v.edgeIndex).some((nodeId, idx, arr) => {
            if (idx === arr.length - 1) return false;
            const nextId = arr[idx + 1];
            const edge = currentEdges.find(
              (e) => (e.from === nodeId && e.to === nextId) || (e.from === nextId && e.to === nodeId)
            );
            return edge ? !canVehicleTraverseEdge(v.type, edge) : false;
          });

          if (remainingBlocked && v.targetNodeId) {
            const safeFromNode = v.edgeProgress < 0.5 ? curFrom : curTo;
            const reroute = findShortestSafePath(
              safeFromNode,
              v.targetNodeId,
              currentEdges,
              currentNodes,
              v.type,
              v.speedKmh
            );
            if (reroute && reroute.path.length >= 2) {
              autoReroutes.push(
                `${v.callsign} automatically rerouted via ${reroute.path.join(' -> ')}`
              );
              return {
                ...v,
                currentNodeId: safeFromNode,
                routePath: reroute.path,
                edgeIndex: 0,
                edgeProgress: 0,
              };
            } else {
              return { ...v, status: 'rerouting' as const };
            }
          }

          const stepSize =
            v.type === 'cargo_drone'
              ? 0.08
              : activeEdge?.condition === 'advisory'
                ? 0.045
                : activeEdge?.condition === 'flooded'
                  ? 0.035
                  : 0.075;

          const nextProgress = v.edgeProgress + stepSize;
          const nextFuel = Math.max(8, v.fuelPct - 0.12);

          if (nextProgress >= 1) {
            const arrivedNodeId = curTo;
            const nextEdgeIdx = v.edgeIndex + 1;

            if (nextEdgeIdx >= v.routePath.length - 1) {
              // Arrived at destination
              const cargoUnits = Object.values(v.cargo).reduce(
                (sum, val) => sum + (val ?? 0),
                0
              );
              if (v.assignedOrderId) {
                completedDeliveries.push({
                  orderId: v.assignedOrderId,
                  units: cargoUnits,
                  callsign: v.callsign,
                });
              }
              return {
                ...v,
                currentNodeId: arrivedNodeId,
                targetNodeId: null,
                routePath: [],
                edgeIndex: 0,
                edgeProgress: 0,
                status: 'idle' as const,
                assignedOrderId: null,
                cargo: {},
                fuelPct: nextFuel,
              };
            }

            return {
              ...v,
              currentNodeId: arrivedNodeId,
              edgeIndex: nextEdgeIdx,
              edgeProgress: 0,
              fuelPct: nextFuel,
            };
          }

          return {
            ...v,
            edgeProgress: nextProgress,
            fuelPct: nextFuel,
          };
        });

        if (completedDeliveries.length > 0) {
          setOrders((prevOrders) =>
            prevOrders.map((o) => {
              const hit = completedDeliveries.find((d) => d.orderId === o.id);
              if (!hit) return o;
              return { ...o, status: 'delivered', etaMinutes: 0 };
            })
          );
          const totalUnits = completedDeliveries.reduce((s, d) => s + d.units, 0);
          setDeliveredUnitsTotal((prev) => prev + totalUnits);

          const ts = new Date().toTimeString().slice(0, 5);
          setAgentLogs((prevLogs) => [
            ...completedDeliveries.map((d) => ({
              id: `deliv-${d.orderId}-${Date.now()}`,
              cycleId: 'telemetry',
              timestamp: ts,
              role: 'coordinator' as const,
              title: `Relief Order ${d.orderId} Delivered`,
              summary: `${d.callsign} completed delivery of ${d.units} relief units and returned to idle readiness.`,
              actions: [`Order ${d.orderId} marked delivered`],
              severity: 'nominal' as const,
            })),
            ...prevLogs,
          ].slice(0, 60));
        } else {
          // Tick down ETAs gently
          setOrders((prevOrders) =>
            prevOrders.map((o) =>
              o.status === 'in_transit' && o.etaMinutes !== null && o.etaMinutes > 1
                ? { ...o, etaMinutes: Math.max(1, o.etaMinutes - 1) }
                : o
            )
          );
        }

        if (autoReroutes.length > 0) {
          const ts = new Date().toTimeString().slice(0, 5);
          setAgentLogs((prevLogs) => [
            {
              id: `reroute-${Date.now()}`,
              cycleId: 'auto-rt',
              timestamp: ts,
              role: 'routing' as const,
              title: 'Dynamic Corridor Reroute Executed',
              summary: autoReroutes.join('. '),
              actions: ['Avoided flooded/blocked road segment via Dijkstra pathfinder'],
              severity: 'warning' as const,
            },
            ...prevLogs,
          ].slice(0, 60));
        }

        return updated;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isSimRunning, simSpeed]);

  const handleUpdateEdgeCondition = (edgeId: string, condition: RoadCondition) => {
    const nextEdges = edges.map((e) => {
      if (e.id !== edgeId) return e;
      const waterLevelCm =
        condition === 'flooded'
          ? 75
          : condition === 'blocked'
            ? 95
            : condition === 'advisory'
              ? 20
              : 2;
      return { ...e, condition, waterLevelCm };
    });
    setEdges(nextEdges);

    const changed = nextEdges.find((e) => e.id === edgeId);
    if (changed && (condition === 'flooded' || condition === 'blocked')) {
      const ts = new Date().toTimeString().slice(0, 5);
      const entry: AgentLogEntry = {
        id: `wx-manual-${Date.now()}`,
        cycleId: 'hazard',
        timestamp: ts,
        role: 'weather',
        title: `${changed.name} Marked ${condition.toUpperCase()}`,
        summary: `Field sensor flagged ${changed.name} as ${condition} (${changed.waterLevelCm} cm water). Routing Agent is recalculating affected paths.`,
        actions: [`Updated ${changed.id} passability state`],
        severity: 'critical',
      };
      setAgentLogs((prev) => [entry, ...prev].slice(0, 60));
    }
  };

  const handleSimulateBridgeFlood = () => {
    const nextEdges = edges.map((e) => {
      if (e.id === 'edge-jv-jc' || e.id === 'edge-se-sh') {
        return { ...e, condition: 'flooded' as RoadCondition, waterLevelCm: 88 };
      }
      return e;
    });
    const nextWeather = weatherCells.map((w) =>
      w.id === 'wx-river'
        ? { ...w, condition: 'flash_flood' as const, rainfallMmHr: 78, windKmh: 68 }
        : w
    );
    setEdges(nextEdges);
    setWeatherCells(nextWeather);
    triggerSwarmCoordination(
      'Flash flood washed out Riverbend Steel Bridge (edge-jv-jc) and Estuary Coastal Bridge (edge-se-sh).',
      { edges: nextEdges, weatherCells: nextWeather }
    );
  };

  const handleTriggerCoastalStorm = () => {
    const nextEdges = edges.map((e) => {
      if (e.id === 'edge-jc-sh' || e.id === 'edge-se-sh') {
        return { ...e, condition: 'flooded' as RoadCondition, waterLevelCm: 92 };
      }
      if (e.id === 'edge-sm-seb') {
        return { ...e, condition: 'advisory' as RoadCondition, waterLevelCm: 22 };
      }
      return e;
    });
    const nextWeather = weatherCells.map((w) =>
      w.id === 'wx-estuary'
        ? { ...w, condition: 'flash_flood' as const, rainfallMmHr: 64, windKmh: 92 }
        : w
    );
    setEdges(nextEdges);
    setWeatherCells(nextWeather);
    triggerSwarmCoordination(
      'Tidal surge flooded Port Freight Arterial and Estuary Coastal Bridge near Harborview Relief Point.',
      { edges: nextEdges, weatherCells: nextWeather }
    );
  };

  const handleClearHazards = () => {
    const clearedEdges = edges.map((e) => ({
      ...e,
      condition: 'clear' as RoadCondition,
      waterLevelCm: 2,
    }));
    setEdges(clearedEdges);
    setWeatherCells(
      INITIAL_WEATHER_CELLS.map((w) => ({
        ...w,
        condition: 'clear',
        rainfallMmHr: 4,
        windKmh: 18,
      }))
    );
  };

  const handleResetSector = () => {
    setNodes(structuredClone(INITIAL_NODES));
    setEdges(structuredClone(INITIAL_EDGES));
    setVehicles(structuredClone(INITIAL_VEHICLES));
    setOrders(structuredClone(INITIAL_ORDERS));
    setWeatherCells(structuredClone(INITIAL_WEATHER_CELLS));
    setAgentLogs(structuredClone(INITIAL_AGENT_LOGS));
    setDeliveredUnitsTotal(0);
    setSwarmError(null);
    setSelectedEdgeId(null);
    setSelectedNodeId(null);
    setSelectedVehicleId(null);
  };

  const handleCreateOrder = (payload: {
    shelterId: string;
    supplyType: SupplyType;
    quantity: number;
    priority: OrderPriority;
    notes: string;
    autoDispatch: boolean;
  }) => {
    const shelter = nodes.find((n) => n.id === payload.shelterId);
    const newOrder: ReliefOrder = {
      id: `ord-${Math.floor(105 + Math.random() * 890)}`,
      shelterId: payload.shelterId,
      shelterName: shelter?.name ?? payload.shelterId,
      supplyType: payload.supplyType,
      quantity: payload.quantity,
      priority: payload.priority,
      status: 'pending',
      assignedVehicleId: null,
      sourceDepotId: null,
      etaMinutes: null,
      createdAtLabel: new Date().toTimeString().slice(0, 5),
      notes: payload.notes,
    };

    const nextOrders = [newOrder, ...orders];
    setOrders(nextOrders);
    setShowOrderModal(false);

    if (payload.autoDispatch) {
      triggerSwarmCoordination(
        `New ${payload.priority} relief order ${newOrder.id} for ${payload.quantity} units of ${payload.supplyType} at ${newOrder.shelterName}.`,
        { orders: nextOrders }
      );
    }
  };

  const handleRestockDepot = (depotId: string, supplyType: SupplyType) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== depotId || !n.inventory) return n;
        return {
          ...n,
          inventory: {
            ...n.inventory,
            [supplyType]: (n.inventory[supplyType] ?? 0) + 100,
          },
        };
      })
    );
  };

  const handleRefuelVehicle = (vehicleId: string) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === vehicleId ? { ...v, fuelPct: 100 } : v))
    );
  };

  const shelters = useMemo(() => nodes.filter((n) => n.kind === 'shelter'), [nodes]);
  const enRouteCount = vehicles.filter((v) => v.status === 'en_route').length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const criticalPendingCount = orders.filter(
    (o) => o.status === 'pending' && o.priority === 'critical'
  ).length;
  const clearEdgesCount = edges.filter((e) => e.condition === 'clear').length;
  const floodedEdgesCount = edges.filter(
    (e) => e.condition === 'flooded' || e.condition === 'blocked'
  ).length;

  const latestByRole = useMemo(() => {
    const map = new Map<AgentRole, AgentLogEntry>();
    for (const log of agentLogs) {
      if (!map.has(log.role)) map.set(log.role, log);
    }
    return map;
  }, [agentLogs]);

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'command', label: 'Live Command', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'fleet', label: 'Fleet & Routing', icon: <Truck className="w-4 h-4" /> },
    { id: 'inventory', label: 'Depot Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'swarm', label: 'Swarm Reasoning', icon: <Radio className="w-4 h-4" /> },
  ];

  const renderAgentIcon = (role: AgentRole) => {
    switch (role) {
      case 'weather':
        return <CloudRain className="w-3.5 h-3.5 text-sky-700" />;
      case 'fleet':
        return <Truck className="w-3.5 h-3.5 text-slate-700" />;
      case 'inventory':
        return <Package className="w-3.5 h-3.5 text-slate-700" />;
      case 'routing':
        return <GitFork className="w-3.5 h-3.5 text-sky-700" />;
      case 'coordinator':
        return <Radio className="w-3.5 h-3.5 text-slate-900" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Workspace Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Single-element Brand Wordmark */}
          <div className="flex items-center justify-between">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('command');
              }}
              className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              RelaySwarm
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 5-Agent Swarm Roster */}
          <div className="pt-4 border-t border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-3">
              Specialized Swarm Agents
            </div>
            <div className="space-y-3">
              {AGENT_ROSTER.map((agent) => {
                const latest = latestByRole.get(agent.role);
                const stateLabel = isCoordinating
                  ? 'Evaluating'
                  : latest?.severity === 'critical'
                    ? 'Alert'
                    : latest?.severity === 'warning'
                      ? 'Advisory'
                      : 'Nominal';
                const stateColor = isCoordinating
                  ? 'text-sky-700'
                  : latest?.severity === 'critical'
                    ? 'text-red-700'
                    : latest?.severity === 'warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700';

                return (
                  <div key={agent.role} className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5 shrink-0">{renderAgentIcon(agent.role)}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {agent.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {agent.responsibility}
                        </div>
                      </div>
                    </div>
                    <span className={`text-[11px] font-medium shrink-0 ${stateColor}`}>
                      {stateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Simulation Playback Controls */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Simulation</span>
            <span className="font-mono tabular-nums text-slate-900">
              {isSimRunning ? `${simSpeed}x Running` : 'Paused'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setIsSimRunning((s) => !s)}
              className="flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              {isSimRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isSimRunning ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
              className="py-1.5 px-2 text-xs font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              {simSpeed}x
            </button>
            <button
              type="button"
              onClick={handleResetSector}
              className="flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              title="Reset scenario"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left — Primary Actions Right */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md border border-slate-200"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span>Operations</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">
                Coastal Delta Sector
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowOrderModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Relief Order</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerSwarmCoordination(
                  'Operator triggered autonomous multi-agent swarm dispatch cycle'
                )
              }
              disabled={isCoordinating}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isCoordinating ? 'Coordinating Swarm...' : 'Run Swarm Dispatch'}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {/* Error Banner if API call fails */}
          {swarmError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start justify-between gap-4 text-sm text-red-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                <div>
                  <span className="font-semibold">Swarm Coordination Error: </span>
                  <span>{swarmError}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSwarmError(null)}
                className="text-xs font-medium text-red-800 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'command' && (
            <>
              {/* 4-Column Operational KPI Strip */}
              <section
                aria-label="Sector key metrics"
                className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
              >
                <div className="p-4">
                  <div className="text-xs text-slate-500">Active Fleet</div>
                  <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                    {enRouteCount} / {vehicles.length}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {vehicles.length - enRouteCount} staged at depots
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">Pending Relief Orders</div>
                  <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                    {pendingOrdersCount}
                  </div>
                  <div
                    className={`mt-0.5 text-xs font-medium ${
                      criticalPendingCount > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {criticalPendingCount > 0
                      ? `${criticalPendingCount} critical awaiting dispatch`
                      : 'All critical orders assigned'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">Corridor Integrity</div>
                  <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                    {clearEdgesCount} / {edges.length}
                  </div>
                  <div
                    className={`mt-0.5 text-xs font-medium ${
                      floodedEdgesCount > 0 ? 'text-red-700' : 'text-slate-500'
                    }`}
                  >
                    {floodedEdgesCount > 0
                      ? `${floodedEdgesCount} flooded or blocked`
                      : 'No impassable corridors'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">Relief Units Delivered</div>
                  <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                    {deliveredUnitsTotal}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Across {shelters.length} emergency shelters
                  </div>
                </div>
              </section>

              {/* Workspace Hazard Trigger Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSimulateBridgeFlood}
                    disabled={isCoordinating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Waves className="w-3.5 h-3.5" />
                    <span>Simulate Bridge Flood</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerCoastalStorm}
                    disabled={isCoordinating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    <span>Trigger Coastal Storm</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearHazards}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Clear All Hazards
                  </button>
                </div>

                <span className="text-xs text-slate-500">
                  Hazard events automatically trigger multi-agent rerouting and dispatch
                </span>
              </div>

              {/* Dominant Anchor: Interactive Sector Map */}
              <SectorMap
                nodes={nodes}
                edges={edges}
                vehicles={vehicles}
                orders={orders}
                weatherCells={weatherCells}
                selectedEdgeId={selectedEdgeId}
                selectedNodeId={selectedNodeId}
                selectedVehicleId={selectedVehicleId}
                onSelectEdge={setSelectedEdgeId}
                onSelectNode={setSelectedNodeId}
                onSelectVehicle={setSelectedVehicleId}
                onUpdateEdgeCondition={handleUpdateEdgeCondition}
              />

              {/* Lower Two-Column Split: Active Relief Orders + Swarm Agent Feed */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left 7 cols: Relief Orders Queue */}
                <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Relief Orders Queue
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {orders.length} total
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-2.5 px-4">Order</th>
                          <th className="py-2.5 px-4">Shelter & Supply</th>
                          <th className="py-2.5 px-4">Priority</th>
                          <th className="py-2.5 px-4">Carrier</th>
                          <th className="py-2.5 px-4 text-right">ETA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {orders.map((order) => {
                          const assignedVehicle = vehicles.find(
                            (v) => v.id === order.assignedVehicleId
                          );
                          const priorityColor =
                            order.priority === 'critical'
                              ? 'text-red-700'
                              : order.priority === 'high'
                                ? 'text-amber-700'
                                : 'text-slate-600';

                          const statusColor =
                            order.status === 'delivered'
                              ? 'text-emerald-700'
                              : order.status === 'in_transit'
                                ? 'text-sky-700'
                                : 'text-slate-600';

                          return (
                            <tr key={order.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 align-top">
                                <div className="font-mono text-xs font-semibold text-slate-900">
                                  {order.id}
                                </div>
                                <div className={`text-xs capitalize ${statusColor}`}>
                                  {order.status.replace('_', ' ')}
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top">
                                <div className="font-medium text-slate-900">
                                  {order.shelterName}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {SUPPLY_LABELS[order.supplyType]} ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {order.quantity} units
                                  </span>
                                </div>
                              </td>
                              <td
                                className={`py-3 px-4 align-top text-xs font-semibold capitalize ${priorityColor}`}
                              >
                                {order.priority}
                              </td>
                              <td className="py-3 px-4 align-top font-mono text-xs text-slate-700">
                                {assignedVehicle ? assignedVehicle.callsign : 'Unassigned'}
                              </td>
                              <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-700">
                                {order.status === 'delivered'
                                  ? 'Delivered'
                                  : order.etaMinutes !== null
                                    ? `${order.etaMinutes} min`
                                    : 'Queued'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Right 5 cols: Latest Swarm Decisions */}
                <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Recent Swarm Decisions
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('swarm')}
                      className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      View Full Ledger
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                    {agentLogs.slice(0, 6).map((log) => {
                      const sevColor =
                        log.severity === 'critical'
                          ? 'text-red-700'
                          : log.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-emerald-700';

                      return (
                        <div key={log.id} className="p-4">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 capitalize">
                              {renderAgentIcon(log.role)}
                              <span>{log.role} Agent</span>
                            </span>
                            <span className="font-mono tabular-nums">
                              <span className={`font-medium capitalize ${sevColor}`}>
                                {log.severity}
                              </span>{' '}
                              · {log.timestamp}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900">
                            {log.title}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            {log.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}

          {activeTab === 'fleet' && (
            <FleetRoutingView
              vehicles={vehicles}
              edges={edges}
              nodes={nodes}
              onUpdateEdgeCondition={handleUpdateEdgeCondition}
              onRefuelVehicle={handleRefuelVehicle}
            />
          )}

          {activeTab === 'inventory' && (
            <DepotInventoryView
              nodes={nodes}
              orders={orders}
              onRestockDepot={handleRestockDepot}
            />
          )}

          {activeTab === 'swarm' && (
            <SwarmLogView
              logs={agentLogs}
              onRunSwarm={() =>
                triggerSwarmCoordination(
                  'Operator requested full multi-agent swarm evaluation'
                )
              }
              isCoordinating={isCoordinating}
            />
          )}
        </main>
      </div>

      {/* New Order Modal */}
      {showOrderModal && (
        <NewOrderModal
          shelters={shelters}
          onClose={() => setShowOrderModal(false)}
          onSubmit={handleCreateOrder}
        />
      )}
    </div>
  );
}
