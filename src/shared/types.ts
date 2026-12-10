export type SupplyType = 'medical' | 'water' | 'rations' | 'power' | 'shelter';

export type NodeKind = 'depot' | 'shelter' | 'junction';

export type RoadCondition = 'clear' | 'advisory' | 'flooded' | 'blocked';

export type VehicleType = 'heavy_truck' | 'amphibious' | 'medical_van' | 'cargo_drone';

export type VehicleStatus = 'idle' | 'loading' | 'en_route' | 'delivering' | 'rerouting';

export type OrderPriority = 'critical' | 'high' | 'standard';

export type OrderStatus = 'pending' | 'assigned' | 'in_transit' | 'delivered';

export type AgentRole = 'weather' | 'fleet' | 'inventory' | 'routing' | 'coordinator';

export interface SectorNode {
  id: string;
  code: string;
  name: string;
  kind: NodeKind;
  x: number;
  y: number;
  elevationM: number;
  populationAffected: number;
  inventory?: Record<SupplyType, number>;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  distanceKm: number;
  elevationM: number;
  isBridge: boolean;
  condition: RoadCondition;
  waterLevelCm: number;
}

export interface Vehicle {
  id: string;
  callsign: string;
  type: VehicleType;
  capacityUnits: number;
  fuelPct: number;
  speedKmh: number;
  currentNodeId: string;
  targetNodeId: string | null;
  routePath: string[];
  edgeIndex: number;
  edgeProgress: number;
  status: VehicleStatus;
  assignedOrderId: string | null;
  cargo: Partial<Record<SupplyType, number>>;
}

export interface ReliefOrder {
  id: string;
  shelterId: string;
  shelterName: string;
  supplyType: SupplyType;
  quantity: number;
  priority: OrderPriority;
  status: OrderStatus;
  assignedVehicleId: string | null;
  sourceDepotId: string | null;
  etaMinutes: number | null;
  createdAtLabel: string;
  notes: string;
}

export interface WeatherCell {
  id: string;
  name: string;
  condition: 'clear' | 'heavy_rain' | 'flash_flood' | 'high_wind';
  rainfallMmHr: number;
  windKmh: number;
  centerX: number;
  centerY: number;
  radius: number;
  affectedEdgeIds: string[];
}

export interface AgentLogEntry {
  id: string;
  cycleId: string;
  timestamp: string;
  role: AgentRole;
  title: string;
  summary: string;
  actions: string[];
  severity: 'nominal' | 'warning' | 'critical';
}

export interface SwarmAssignment {
  orderId: string;
  vehicleId: string;
  depotId: string;
  rationale: string;
}

export interface SwarmCoordinateResult {
  cycleId: string;
  timestamp: string;
  triggerReason: string;
  weatherReport: {
    summary: string;
    flaggedEdgeIds: string[];
    riskLevel: 'nominal' | 'elevated' | 'severe';
    actions: string[];
  };
  fleetReport: {
    summary: string;
    availableVehicleIds: string[];
    rerouteVehicleIds: string[];
    actions: string[];
  };
  inventoryReport: {
    summary: string;
    stockAlerts: string[];
    actions: string[];
  };
  routingReport: {
    summary: string;
    corridorWarnings: string[];
    actions: string[];
  };
  coordinatorPlan: {
    summary: string;
    assignments: SwarmAssignment[];
    roadAdvisories: Array<{ edgeId: string; recommendedCondition: RoadCondition; reason: string }>;
    actions: string[];
  };
}
