import React from 'react';
import { SUPPLY_LABELS } from '../shared/sectorData.ts';
import type { ReliefOrder, SectorNode, SupplyType } from '../shared/types.ts';

interface DepotInventoryViewProps {
  nodes: SectorNode[];
  orders: ReliefOrder[];
  onRestockDepot: (depotId: string, supplyType: SupplyType) => void;
}

const SUPPLY_KEYS: SupplyType[] = ['medical', 'water', 'rations', 'power', 'shelter'];

export const DepotInventoryView: React.FC<DepotInventoryViewProps> = ({
  nodes,
  orders,
  onRestockDepot,
}) => {
  const depots = nodes.filter((n) => n.kind === 'depot');
  const shelters = nodes.filter((n) => n.kind === 'shelter');

  const pendingBySupply = SUPPLY_KEYS.reduce<Record<SupplyType, number>>(
    (acc, key) => {
      acc[key] = orders
        .filter((o) => o.status !== 'delivered' && o.supplyType === key)
        .reduce((sum, o) => sum + o.quantity, 0);
      return acc;
    },
    { medical: 0, water: 0, rations: 0, power: 0, shelter: 0 }
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Depot Inventory & Demand</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Regional supply reserves monitored by the Inventory Agent against active shelter orders
        </p>
      </div>

      {/* Aggregate Demand Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {SUPPLY_KEYS.map((key) => {
          const totalStock = depots.reduce(
            (sum, d) => sum + (d.inventory?.[key] ?? 0),
            0
          );
          const activeDemand = pendingBySupply[key];
          return (
            <div key={key} className="p-4">
              <div className="text-xs text-slate-500 truncate">{SUPPLY_LABELS[key]}</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
                {totalStock}
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                {activeDemand} units committed
              </div>
            </div>
          );
        })}
      </div>

      {/* Depot Stock Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Regional Staging Depots</h2>
        </div>

        <div className="divide-y divide-slate-200">
          {depots.map((depot) => (
            <div key={depot.id} className="p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {depot.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    {depot.code} · Elevation {depot.elevationM} m
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-4">Supply Category</th>
                      <th className="py-2 px-4 text-right">Available Stock</th>
                      <th className="py-2 px-4">Reserve Status</th>
                      <th className="py-2 pl-4 text-right">Replenishment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {SUPPLY_KEYS.map((key) => {
                      const qty = depot.inventory?.[key] ?? 0;
                      const low = qty < 45;
                      return (
                        <tr key={key} className="hover:bg-slate-50/60">
                          <td className="py-2.5 pr-4 font-medium text-slate-800">
                            {SUPPLY_LABELS[key]}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                            {qty} units
                          </td>
                          <td
                            className={`py-2.5 px-4 text-xs font-medium ${
                              low ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {low ? 'Low Reserve' : 'Adequate'}
                          </td>
                          <td className="py-2.5 pl-4 text-right">
                            <button
                              type="button"
                              onClick={() => onRestockDepot(depot.id, key)}
                              className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                            >
                              Restock +100
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shelter Demand Overview */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Active Relief Shelters</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Site</th>
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4 text-right">Elevation</th>
                <th className="py-2.5 px-4 text-right">Residents Staged</th>
                <th className="py-2.5 px-4 text-right">Open Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {shelters.map((s) => {
                const openCount = orders.filter(
                  (o) => o.shelterId === s.id && o.status !== 'delivered'
                ).length;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{s.code}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {s.elevationM} m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {s.populationAffected.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {openCount}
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
