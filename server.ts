import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { findShortestSafePath } from './src/shared/sectorData.ts';
import type {
  ReliefOrder,
  RoadEdge,
  SectorNode,
  SwarmCoordinateResult,
  Vehicle,
  WeatherCell,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeParseJson<T>(raw: string | undefined, fallbackLabel: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`Empty response received from ${fallbackLabel}.`);
  }
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    throw new Error(`Malformed JSON received from ${fallbackLabel}.`);
  }
}

interface CandidateRouteSummary {
  orderId: string;
  shelterId: string;
  supplyType: string;
  quantity: number;
  priority: string;
  options: Array<{
    vehicleId: string;
    callsign: string;
    vehicleType: string;
    vehicleNodeId: string;
    depotId: string;
    depotName: string;
    depotStock: number;
    toDepotPath: string[];
    toShelterPath: string[];
    totalDistanceKm: number;
    totalEtaMinutes: number;
  }>;
}

function buildCandidateRoutes(
  nodes: SectorNode[],
  edges: RoadEdge[],
  vehicles: Vehicle[],
  orders: ReliefOrder[]
): CandidateRouteSummary[] {
  const depots = nodes.filter((n) => n.kind === 'depot');
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const availableVehicles = vehicles.filter(
    (v) => v.status === 'idle' || v.status === 'rerouting'
  );

  return pendingOrders.map((order) => {
    const options: CandidateRouteSummary['options'] = [];

    for (const vehicle of availableVehicles) {
      if (vehicle.capacityUnits < order.quantity) continue;

      for (const depot of depots) {
        const stock = depot.inventory?.[order.supplyType] ?? 0;
        if (stock < order.quantity) continue;

        const leg1 = findShortestSafePath(
          vehicle.currentNodeId,
          depot.id,
          edges,
          nodes,
          vehicle.type,
          vehicle.speedKmh
        );
        const leg2 = findShortestSafePath(
          depot.id,
          order.shelterId,
          edges,
          nodes,
          vehicle.type,
          vehicle.speedKmh
        );

        if (leg1 && leg2) {
          options.push({
            vehicleId: vehicle.id,
            callsign: vehicle.callsign,
            vehicleType: vehicle.type,
            vehicleNodeId: vehicle.currentNodeId,
            depotId: depot.id,
            depotName: depot.name,
            depotStock: stock,
            toDepotPath: leg1.path,
            toShelterPath: leg2.path,
            totalDistanceKm: Math.round((leg1.totalDistanceKm + leg2.totalDistanceKm) * 10) / 10,
            totalEtaMinutes: leg1.estimatedMinutes + leg2.estimatedMinutes,
          });
        }
      }
    }

    // If no single vehicle fits full capacity, allow best-capacity available vehicle as split candidate
    if (options.length === 0) {
      for (const vehicle of availableVehicles) {
        for (const depot of depots) {
          const stock = depot.inventory?.[order.supplyType] ?? 0;
          if (stock <= 0) continue;
          const leg1 = findShortestSafePath(
            vehicle.currentNodeId,
            depot.id,
            edges,
            nodes,
            vehicle.type,
            vehicle.speedKmh
          );
          const leg2 = findShortestSafePath(
            depot.id,
            order.shelterId,
            edges,
            nodes,
            vehicle.type,
            vehicle.speedKmh
          );
          if (leg1 && leg2) {
            options.push({
              vehicleId: vehicle.id,
              callsign: vehicle.callsign,
              vehicleType: vehicle.type,
              vehicleNodeId: vehicle.currentNodeId,
              depotId: depot.id,
              depotName: depot.name,
              depotStock: stock,
              toDepotPath: leg1.path,
              toShelterPath: leg2.path,
              totalDistanceKm: Math.round((leg1.totalDistanceKm + leg2.totalDistanceKm) * 10) / 10,
              totalEtaMinutes: leg1.estimatedMinutes + leg2.estimatedMinutes,
            });
          }
        }
      }
    }

    options.sort((a, b) => a.totalEtaMinutes - b.totalEtaMinutes);

    return {
      orderId: order.id,
      shelterId: order.shelterId,
      supplyType: order.supplyType,
      quantity: order.quantity,
      priority: order.priority,
      options: options.slice(0, 6),
    };
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'relayswarm-api' });
});

app.post('/api/swarm/coordinate', async (req, res) => {
  try {
    const {
      nodes,
      edges,
      vehicles,
      orders,
      weatherCells,
      triggerReason,
    } = req.body as {
      nodes?: SectorNode[];
      edges?: RoadEdge[];
      vehicles?: Vehicle[];
      orders?: ReliefOrder[];
      weatherCells?: WeatherCell[];
      triggerReason?: string;
    };

    if (
      !Array.isArray(nodes) ||
      !Array.isArray(edges) ||
      !Array.isArray(vehicles) ||
      !Array.isArray(orders) ||
      !Array.isArray(weatherCells)
    ) {
      res.status(400).json({ error: 'Invalid sector state payload supplied to swarm coordinator.' });
      return;
    }

    const ai = getGeminiClient();
    const model = 'gemini-4-hydrogen';
    const cycleId = `cycle-${Date.now().toString(36).slice(-5)}`;
    const now = new Date();
    const timestamp = now.toTimeString().slice(0, 5);
    const reason = (triggerReason ?? 'Scheduled autonomous swarm dispatch check').slice(0, 200);

    const candidateRoutes = buildCandidateRoutes(nodes, edges, vehicles, orders);

    const activeHazardEdges = edges.filter((e) => e.condition !== 'clear');
    const enRouteVehicles = vehicles.filter((v) => v.status === 'en_route');
    const blockedVehicles = enRouteVehicles.filter((v) => {
      for (let i = v.edgeIndex; i < v.routePath.length - 1; i++) {
        const a = v.routePath[i];
        const b = v.routePath[i + 1];
        const edge = edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
        if (edge && (edge.condition === 'flooded' || edge.condition === 'blocked')) {
          if (v.type !== 'cargo_drone' && !(v.type === 'amphibious' && edge.condition === 'flooded' && edge.waterLevelCm < 85)) {
            return true;
          }
        }
      }
      return false;
    });

    const compactState = {
      triggerReason: reason,
      weatherCells: weatherCells.map((w) => ({
        id: w.id,
        name: w.name,
        condition: w.condition,
        rainfallMmHr: w.rainfallMmHr,
        windKmh: w.windKmh,
        affectedEdgeIds: w.affectedEdgeIds,
      })),
      roadNetwork: edges.map((e) => ({
        id: e.id,
        name: e.name,
        from: e.from,
        to: e.to,
        distanceKm: e.distanceKm,
        elevationM: e.elevationM,
        isBridge: e.isBridge,
        condition: e.condition,
        waterLevelCm: e.waterLevelCm,
      })),
      depots: nodes
        .filter((n) => n.kind === 'depot')
        .map((d) => ({ id: d.id, name: d.name, inventory: d.inventory })),
      shelters: nodes
        .filter((n) => n.kind === 'shelter')
        .map((s) => ({ id: s.id, name: s.name, populationAffected: s.populationAffected })),
      vehicles: vehicles.map((v) => ({
        id: v.id,
        callsign: v.callsign,
        type: v.type,
        capacityUnits: v.capacityUnits,
        fuelPct: v.fuelPct,
        speedKmh: v.speedKmh,
        currentNodeId: v.currentNodeId,
        status: v.status,
        assignedOrderId: v.assignedOrderId,
        needsReroute: blockedVehicles.some((bv) => bv.id === v.id),
      })),
      orders: orders.map((o) => ({
        id: o.id,
        shelterId: o.shelterId,
        shelterName: o.shelterName,
        supplyType: o.supplyType,
        quantity: o.quantity,
        priority: o.priority,
        status: o.status,
        assignedVehicleId: o.assignedVehicleId,
      })),
    };

    // Stage 1: Execute the 4 specialized domain agents concurrently
    const [weatherRes, fleetRes, inventoryRes, routingRes] = await Promise.all([
      ai.models.generateContent({
        model,
        contents: JSON.stringify({
          triggerReason: reason,
          weatherCells: compactState.weatherCells,
          roads: compactState.roadNetwork,
        }),
        config: {
          systemInstruction:
            'You are the Weather Agent in a 5-agent disaster logistics swarm. Monitor rainfall, wind, bridge elevation, and standing water. Flag flooded or risky road edge IDs concisely. Keep summary to 1-2 crisp operational sentences and actions to max 3 short bullets.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              flaggedEdgeIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              riskLevel: { type: Type.STRING },
              actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'flaggedEdgeIds', 'riskLevel', 'actions'],
          },
        },
      }),
      ai.models.generateContent({
        model,
        contents: JSON.stringify({
          triggerReason: reason,
          vehicles: compactState.vehicles,
          activeHazardEdges: activeHazardEdges.map((e) => ({ id: e.id, name: e.name, condition: e.condition })),
        }),
        config: {
          systemInstruction:
            'You are the Fleet Agent in a disaster logistics swarm. Track vehicle telemetry, fuel, capacity, and capability (amphibious handles moderate floods, cargo_drone bypasses roadblocks, medical_van requires clear roads). Identify idle ready vehicles and any en_route vehicle with needsReroute=true. Keep summary to 1-2 concise sentences.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              availableVehicleIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              rerouteVehicleIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'availableVehicleIds', 'rerouteVehicleIds', 'actions'],
          },
        },
      }),
      ai.models.generateContent({
        model,
        contents: JSON.stringify({
          triggerReason: reason,
          depots: compactState.depots,
          orders: compactState.orders,
        }),
        config: {
          systemInstruction:
            'You are the Inventory Agent in a disaster logistics swarm. Match pending shelter supply orders against depot inventory levels and flag low stock risks. Keep summary to 1-2 concise sentences and actions to max 3 short bullets.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              stockAlerts: { type: Type.ARRAY, items: { type: Type.STRING } },
              actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'stockAlerts', 'actions'],
          },
        },
      }),
      ai.models.generateContent({
        model,
        contents: JSON.stringify({
          triggerReason: reason,
          roadNetwork: compactState.roadNetwork,
          candidateRoutes,
          blockedVehicles: blockedVehicles.map((v) => ({ id: v.id, callsign: v.callsign, type: v.type })),
        }),
        config: {
          systemInstruction:
            'You are the Routing Agent in a disaster logistics swarm. Evaluate safe shortest-path corridor candidates computed by the pathfinder, note any bridges or flood corridors avoided, and warn if any active vehicle requires immediate rerouting. Keep summary to 1-2 concise sentences.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              corridorWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'corridorWarnings', 'actions'],
          },
        },
      }),
    ]);

    const weatherReport = safeParseJson<SwarmCoordinateResult['weatherReport']>(
      weatherRes.text,
      'Weather Agent'
    );
    const fleetReport = safeParseJson<SwarmCoordinateResult['fleetReport']>(
      fleetRes.text,
      'Fleet Agent'
    );
    const inventoryReport = safeParseJson<SwarmCoordinateResult['inventoryReport']>(
      inventoryRes.text,
      'Inventory Agent'
    );
    const routingReport = safeParseJson<SwarmCoordinateResult['routingReport']>(
      routingRes.text,
      'Routing Agent'
    );

    // Normalize riskLevel strictly
    const normalizedRisk =
      weatherReport.riskLevel === 'severe' || weatherReport.riskLevel === 'elevated'
        ? weatherReport.riskLevel
        : 'nominal';
    weatherReport.riskLevel = normalizedRisk;

    // Stage 2: Coordinator Agent synthesizes specialist inputs & commits concrete assignments
    const coordinatorRes = await ai.models.generateContent({
      model,
      contents: JSON.stringify({
        triggerReason: reason,
        specialistReports: {
          weatherReport,
          fleetReport,
          inventoryReport,
          routingReport,
        },
        pendingOrders: compactState.orders.filter((o) => o.status === 'pending'),
        candidateRoutes,
        availableVehicles: compactState.vehicles.filter(
          (v) => v.status === 'idle' || v.status === 'rerouting'
        ),
        activeHazardEdges: activeHazardEdges.map((e) => ({
          id: e.id,
          name: e.name,
          condition: e.condition,
          waterLevelCm: e.waterLevelCm,
        })),
      }),
      config: {
        systemInstruction:
          'You are the Coordinator Agent in a 5-agent disaster logistics swarm. Synthesize reports from Weather, Fleet, Inventory, and Routing agents. Assign each pending order (prioritizing critical > high > standard) to a distinct available vehicleId and depotId strictly from candidateRoutes options so no vehicle is double-booked. Only reference real IDs present in the input. Keep summary to 2 clear operational sentences.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            assignments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  orderId: { type: Type.STRING },
                  vehicleId: { type: Type.STRING },
                  depotId: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['orderId', 'vehicleId', 'depotId', 'rationale'],
              },
            },
            roadAdvisories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  edgeId: { type: Type.STRING },
                  recommendedCondition: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['edgeId', 'recommendedCondition', 'reason'],
              },
            },
            actions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['summary', 'assignments', 'roadAdvisories', 'actions'],
        },
      },
    });

    const coordinatorPlan = safeParseJson<SwarmCoordinateResult['coordinatorPlan']>(
      coordinatorRes.text,
      'Coordinator Agent'
    );

    // Filter assignments strictly to valid, non-conflicting vehicles & orders
    const usedVehicleIds = new Set<string>();
    const usedOrderIds = new Set<string>();
    const validAssignments = (coordinatorPlan.assignments ?? []).filter((a) => {
      const orderExists = orders.some((o) => o.id === a.orderId && o.status === 'pending');
      const vehicleAvail = vehicles.some(
        (v) => v.id === a.vehicleId && (v.status === 'idle' || v.status === 'rerouting')
      );
      const depotExists = nodes.some((n) => n.id === a.depotId && n.kind === 'depot');
      if (!orderExists || !vehicleAvail || !depotExists) return false;
      if (usedVehicleIds.has(a.vehicleId) || usedOrderIds.has(a.orderId)) return false;
      usedVehicleIds.add(a.vehicleId);
      usedOrderIds.add(a.orderId);
      return true;
    });

    coordinatorPlan.assignments = validAssignments;

    const result: SwarmCoordinateResult = {
      cycleId,
      timestamp,
      triggerReason: reason,
      weatherReport,
      fleetReport,
      inventoryReport,
      routingReport,
      coordinatorPlan,
    };

    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected swarm orchestration failure.';
    console.error('Swarm coordination error:', err);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RelaySwarm server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
