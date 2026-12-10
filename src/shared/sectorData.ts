import type {
  AgentLogEntry,
  ReliefOrder,
  RoadEdge,
  SectorNode,
  SupplyType,
  Vehicle,
  VehicleType,
  WeatherCell,
} from './types.ts';

export const SUPPLY_LABELS: Record<SupplyType, string> = {
  medical: 'Trauma & Medical Kits',
  water: 'Potable Water (10L)',
  rations: 'Emergency Rations',
  power: 'Solar Generators',
  shelter: 'Thermal Shelter Tarps',
};

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  heavy_truck: 'Heavy 6x6 Truck',
  amphibious: 'Amphibious Carrier',
  medical_van: 'Rapid Medical Van',
  cargo_drone: 'Heavy Cargo Drone',
};

export const INITIAL_NODES: SectorNode[] = [
  {
    id: 'depot-north',
    code: 'DEP-N1',
    name: 'Northgate Central Depot',
    kind: 'depot',
    x: 150,
    y: 120,
    elevationM: 48,
    populationAffected: 0,
    inventory: { medical: 140, water: 420, rations: 500, power: 45, shelter: 220 },
  },
  {
    id: 'depot-west',
    code: 'DEP-W2',
    name: 'Highland Staging Yard',
    kind: 'depot',
    x: 130,
    y: 440,
    elevationM: 64,
    populationAffected: 0,
    inventory: { medical: 90, water: 260, rations: 310, power: 60, shelter: 180 },
  },
  {
    id: 'junc-ridge',
    code: 'JNC-R1',
    name: 'Ridge Pass Interchange',
    kind: 'junction',
    x: 340,
    y: 150,
    elevationM: 52,
    populationAffected: 0,
  },
  {
    id: 'junc-valley',
    code: 'JNC-V2',
    name: 'Riverbend Causeway',
    kind: 'junction',
    x: 370,
    y: 340,
    elevationM: 12,
    populationAffected: 0,
  },
  {
    id: 'junc-south',
    code: 'JNC-S3',
    name: 'South Basin Crossing',
    kind: 'junction',
    x: 360,
    y: 520,
    elevationM: 19,
    populationAffected: 0,
  },
  {
    id: 'shelter-mercy',
    code: 'SHL-01',
    name: 'St. Jude Field Hospital',
    kind: 'shelter',
    x: 560,
    y: 125,
    elevationM: 34,
    populationAffected: 640,
  },
  {
    id: 'junc-central',
    code: 'JNC-C4',
    name: 'Central Logistics Hub',
    kind: 'junction',
    x: 590,
    y: 315,
    elevationM: 28,
    populationAffected: 0,
  },
  {
    id: 'shelter-estuary',
    code: 'SHL-02',
    name: 'Estuary Evacuation Camp',
    kind: 'shelter',
    x: 615,
    y: 515,
    elevationM: 9,
    populationAffected: 1450,
  },
  {
    id: 'shelter-eastbay',
    code: 'SHL-03',
    name: 'Eastbay Civic Shelter',
    kind: 'shelter',
    x: 845,
    y: 195,
    elevationM: 22,
    populationAffected: 980,
  },
  {
    id: 'shelter-harbor',
    code: 'SHL-04',
    name: 'Harborview Relief Point',
    kind: 'shelter',
    x: 860,
    y: 445,
    elevationM: 11,
    populationAffected: 1120,
  },
];

export const INITIAL_EDGES: RoadEdge[] = [
  {
    id: 'edge-dn-jr',
    from: 'depot-north',
    to: 'junc-ridge',
    name: 'North Ridge Expressway',
    distanceKm: 14,
    elevationM: 49,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 2,
  },
  {
    id: 'edge-dn-jv',
    from: 'depot-north',
    to: 'junc-valley',
    name: 'Old Mill Lowland Road',
    distanceKm: 18,
    elevationM: 15,
    isBridge: false,
    condition: 'advisory',
    waterLevelCm: 18,
  },
  {
    id: 'edge-dw-jv',
    from: 'depot-west',
    to: 'junc-valley',
    name: 'Westbank Viaduct',
    distanceKm: 16,
    elevationM: 22,
    isBridge: true,
    condition: 'clear',
    waterLevelCm: 5,
  },
  {
    id: 'edge-dw-js',
    from: 'depot-west',
    to: 'junc-south',
    name: 'Highland Perimeter Route',
    distanceKm: 15,
    elevationM: 31,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 0,
  },
  {
    id: 'edge-jr-sm',
    from: 'junc-ridge',
    to: 'shelter-mercy',
    name: 'Hospital Spine Highway',
    distanceKm: 15,
    elevationM: 41,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 3,
  },
  {
    id: 'edge-jr-jv',
    from: 'junc-ridge',
    to: 'junc-valley',
    name: 'Terrace Connector',
    distanceKm: 13,
    elevationM: 29,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 4,
  },
  {
    id: 'edge-jv-jc',
    from: 'junc-valley',
    to: 'junc-central',
    name: 'Riverbend Steel Bridge',
    distanceKm: 14,
    elevationM: 10,
    isBridge: true,
    condition: 'clear',
    waterLevelCm: 14,
  },
  {
    id: 'edge-jv-js',
    from: 'junc-valley',
    to: 'junc-south',
    name: 'Floodplain Levee Link',
    distanceKm: 12,
    elevationM: 11,
    isBridge: false,
    condition: 'advisory',
    waterLevelCm: 21,
  },
  {
    id: 'edge-js-se',
    from: 'junc-south',
    to: 'shelter-estuary',
    name: 'South Basin Causeway',
    distanceKm: 17,
    elevationM: 14,
    isBridge: true,
    condition: 'clear',
    waterLevelCm: 8,
  },
  {
    id: 'edge-sm-jc',
    from: 'shelter-mercy',
    to: 'junc-central',
    name: 'Civic Center Bypass',
    distanceKm: 13,
    elevationM: 30,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 2,
  },
  {
    id: 'edge-sm-seb',
    from: 'shelter-mercy',
    to: 'shelter-eastbay',
    name: 'Northern Coastal Trunk',
    distanceKm: 19,
    elevationM: 26,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 5,
  },
  {
    id: 'edge-jc-seb',
    from: 'junc-central',
    to: 'shelter-eastbay',
    name: 'Eastbay Overpass',
    distanceKm: 18,
    elevationM: 24,
    isBridge: true,
    condition: 'clear',
    waterLevelCm: 6,
  },
  {
    id: 'edge-jc-se',
    from: 'junc-central',
    to: 'shelter-estuary',
    name: 'Delta Canal Road',
    distanceKm: 14,
    elevationM: 13,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 12,
  },
  {
    id: 'edge-jc-sh',
    from: 'junc-central',
    to: 'shelter-harbor',
    name: 'Port Freight Arterial',
    distanceKm: 19,
    elevationM: 18,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 9,
  },
  {
    id: 'edge-se-sh',
    from: 'shelter-estuary',
    to: 'shelter-harbor',
    name: 'Estuary Coastal Bridge',
    distanceKm: 16,
    elevationM: 8,
    isBridge: true,
    condition: 'clear',
    waterLevelCm: 15,
  },
  {
    id: 'edge-seb-sh',
    from: 'shelter-eastbay',
    to: 'shelter-harbor',
    name: 'Harbor Ridge Coastal Rd',
    distanceKm: 17,
    elevationM: 16,
    isBridge: false,
    condition: 'clear',
    waterLevelCm: 7,
  },
];

export const INITIAL_WEATHER_CELLS: WeatherCell[] = [
  {
    id: 'wx-river',
    name: 'Riverbend Squall Line',
    condition: 'heavy_rain',
    rainfallMmHr: 42,
    windKmh: 58,
    centerX: 375,
    centerY: 360,
    radius: 115,
    affectedEdgeIds: ['edge-dn-jv', 'edge-jv-jc', 'edge-jv-js'],
  },
  {
    id: 'wx-estuary',
    name: 'Tidal Surge Front',
    condition: 'high_wind',
    rainfallMmHr: 28,
    windKmh: 74,
    centerX: 735,
    centerY: 475,
    radius: 120,
    affectedEdgeIds: ['edge-se-sh', 'edge-jc-sh'],
  },
];

export const INITIAL_VEHICLES: Vehicle[] = [
  {
    id: 'veh-01',
    callsign: 'ATLAS-1',
    type: 'heavy_truck',
    capacityUnits: 120,
    fuelPct: 88,
    speedKmh: 55,
    currentNodeId: 'depot-north',
    targetNodeId: 'shelter-eastbay',
    routePath: ['depot-north', 'junc-ridge', 'shelter-mercy', 'shelter-eastbay'],
    edgeIndex: 0,
    edgeProgress: 0.35,
    status: 'en_route',
    assignedOrderId: 'ord-101',
    cargo: { water: 90 },
  },
  {
    id: 'veh-02',
    callsign: 'AMPHIB-2',
    type: 'amphibious',
    capacityUnits: 85,
    fuelPct: 92,
    speedKmh: 42,
    currentNodeId: 'depot-west',
    targetNodeId: 'shelter-estuary',
    routePath: ['depot-west', 'junc-south', 'shelter-estuary'],
    edgeIndex: 0,
    edgeProgress: 0.25,
    status: 'en_route',
    assignedOrderId: 'ord-102',
    cargo: { rations: 80 },
  },
  {
    id: 'veh-03',
    callsign: 'MEDEVAC-3',
    type: 'medical_van',
    capacityUnits: 45,
    fuelPct: 81,
    speedKmh: 72,
    currentNodeId: 'depot-north',
    targetNodeId: null,
    routePath: [],
    edgeIndex: 0,
    edgeProgress: 0,
    status: 'idle',
    assignedOrderId: null,
    cargo: {},
  },
  {
    id: 'veh-04',
    callsign: 'ROTOR-4',
    type: 'cargo_drone',
    capacityUnits: 35,
    fuelPct: 95,
    speedKmh: 95,
    currentNodeId: 'depot-west',
    targetNodeId: null,
    routePath: [],
    edgeIndex: 0,
    edgeProgress: 0,
    status: 'idle',
    assignedOrderId: null,
    cargo: {},
  },
  {
    id: 'veh-05',
    callsign: 'HAULER-5',
    type: 'heavy_truck',
    capacityUnits: 130,
    fuelPct: 79,
    speedKmh: 52,
    currentNodeId: 'depot-west',
    targetNodeId: null,
    routePath: [],
    edgeIndex: 0,
    edgeProgress: 0,
    status: 'idle',
    assignedOrderId: null,
    cargo: {},
  },
];

export const INITIAL_ORDERS: ReliefOrder[] = [
  {
    id: 'ord-101',
    shelterId: 'shelter-eastbay',
    shelterName: 'Eastbay Civic Shelter',
    supplyType: 'water',
    quantity: 90,
    priority: 'high',
    status: 'in_transit',
    assignedVehicleId: 'veh-01',
    sourceDepotId: 'depot-north',
    etaMinutes: 36,
    createdAtLabel: '04:02',
    notes: 'Municipal water main pressure loss reported in Eastbay blocks B–D.',
  },
  {
    id: 'ord-102',
    shelterId: 'shelter-estuary',
    shelterName: 'Estuary Evacuation Camp',
    supplyType: 'rations',
    quantity: 80,
    priority: 'high',
    status: 'in_transit',
    assignedVehicleId: 'veh-02',
    sourceDepotId: 'depot-west',
    etaMinutes: 28,
    createdAtLabel: '04:04',
    notes: '1,450 evacuees staged at secondary school gymnasium.',
  },
  {
    id: 'ord-103',
    shelterId: 'shelter-mercy',
    shelterName: 'St. Jude Field Hospital',
    supplyType: 'medical',
    quantity: 30,
    priority: 'critical',
    status: 'pending',
    assignedVehicleId: null,
    sourceDepotId: null,
    etaMinutes: null,
    createdAtLabel: '04:07',
    notes: 'Cold-chain insulin and trauma suture kits needed before morning triage.',
  },
  {
    id: 'ord-104',
    shelterId: 'shelter-harbor',
    shelterName: 'Harborview Relief Point',
    supplyType: 'power',
    quantity: 25,
    priority: 'critical',
    status: 'pending',
    assignedVehicleId: null,
    sourceDepotId: null,
    etaMinutes: null,
    createdAtLabel: '04:08',
    notes: 'Substation trip left triage wing on backup battery reserve.',
  },
];

export const INITIAL_AGENT_LOGS: AgentLogEntry[] = [
  {
    id: 'log-init-wx',
    cycleId: 'cycle-00',
    timestamp: '04:05',
    role: 'weather',
    title: 'Lowland Rainfall Advisory Issued',
    summary: 'Riverbend squall cell producing 42 mm/hr rainfall along Old Mill Lowland Road and Floodplain Levee Link.',
    actions: ['Marked edge-dn-jv as advisory (18 cm standing water)', 'Monitoring Riverbend Steel Bridge clearance'],
    severity: 'warning',
  },
  {
    id: 'log-init-rt',
    cycleId: 'cycle-00',
    timestamp: '04:06',
    role: 'routing',
    title: 'High-Ground Corridor Locked for ATLAS-1',
    summary: 'Selected North Ridge Expressway -> Hospital Spine -> Northern Coastal Trunk to keep 6x6 truck clear of valley flooding.',
    actions: ['Computed 48 km elevation-safe corridor', 'Bypassed Old Mill Lowland Road'],
    severity: 'nominal',
  },
  {
    id: 'log-init-co',
    cycleId: 'cycle-00',
    timestamp: '04:08',
    role: 'coordinator',
    title: 'Two Critical Orders Awaiting Swarm Dispatch',
    summary: 'St. Jude Field Hospital (medical) and Harborview Relief Point (solar generators) queued for autonomous vehicle matching.',
    actions: ['Held MEDEVAC-3, ROTOR-4, HAULER-5 at staging depots', 'Ready for swarm dispatch cycle'],
    severity: 'warning',
  },
];

export function canVehicleTraverseEdge(vehicleType: VehicleType, edge: RoadEdge): boolean {
  if (vehicleType === 'cargo_drone') {
    return true;
  }
  if (edge.condition === 'flooded' || edge.condition === 'blocked') {
    return vehicleType === 'amphibious' && edge.condition === 'flooded' && edge.waterLevelCm < 85;
  }
  if (edge.condition === 'advisory') {
    return vehicleType !== 'medical_van';
  }
  return true;
}

export interface PathResult {
  path: string[];
  totalDistanceKm: number;
  estimatedMinutes: number;
  edgeIds: string[];
}

export function findShortestSafePath(
  startNodeId: string,
  endNodeId: string,
  edges: RoadEdge[],
  nodes: SectorNode[],
  vehicleType: VehicleType,
  speedKmh: number
): PathResult | null {
  if (startNodeId === endNodeId) {
    return { path: [startNodeId], totalDistanceKm: 0, estimatedMinutes: 0, edgeIds: [] };
  }

  // Cargo drones fly point-to-point between nodes using Euclidean distance scaled to km
  if (vehicleType === 'cargo_drone') {
    const startNode = nodes.find((n) => n.id === startNodeId);
    const endNode = nodes.find((n) => n.id === endNodeId);
    if (!startNode || !endNode) return null;
    const dx = endNode.x - startNode.x;
    const dy = endNode.y - startNode.y;
    const distKm = Math.max(4, Math.round((Math.sqrt(dx * dx + dy * dy) / 22) * 10) / 10);
    const eta = Math.max(3, Math.round((distKm / speedKmh) * 60));
    return {
      path: [startNodeId, endNodeId],
      totalDistanceKm: distKm,
      estimatedMinutes: eta,
      edgeIds: [],
    };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edgeId: string }>();
  const unvisited = new Set<string>(nodes.map((n) => n.id));

  for (const n of nodes) {
    dist.set(n.id, Infinity);
  }
  dist.set(startNodeId, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let minDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < minDist) {
        minDist = d;
        current = id;
      }
    }

    if (current === null || minDist === Infinity) break;
    if (current === endNodeId) break;
    unvisited.delete(current);

    const neighbors = edges.filter(
      (e) => (e.from === current || e.to === current) && canVehicleTraverseEdge(vehicleType, e)
    );

    for (const edge of neighbors) {
      const nextId = edge.from === current ? edge.to : edge.from;
      if (!unvisited.has(nextId)) continue;

      const penalty = edge.condition === 'advisory' ? 1.35 : edge.condition === 'flooded' ? 1.8 : 1.0;
      const alt = minDist + edge.distanceKm * penalty;
      if (alt < (dist.get(nextId) ?? Infinity)) {
        dist.set(nextId, alt);
        prev.set(nextId, { nodeId: current, edgeId: edge.id });
      }
    }
  }

  if (!prev.has(endNodeId)) {
    return null;
  }

  const path: string[] = [];
  const edgeIds: string[] = [];
  let curr: string | undefined = endNodeId;
  let actualKm = 0;

  while (curr) {
    path.unshift(curr);
    const step = prev.get(curr);
    if (!step) break;
    edgeIds.unshift(step.edgeId);
    const edgeObj = edges.find((e) => e.id === step.edgeId);
    if (edgeObj) actualKm += edgeObj.distanceKm;
    curr = step.nodeId;
  }

  const eta = Math.max(4, Math.round((actualKm / Math.max(20, speedKmh)) * 60));
  return {
    path,
    totalDistanceKm: Math.round(actualKm * 10) / 10,
    estimatedMinutes: eta,
    edgeIds,
  };
}
