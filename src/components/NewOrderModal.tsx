import React, { useState } from 'react';
import { X } from 'lucide-react';
import { SUPPLY_LABELS } from '../shared/sectorData.ts';
import type { OrderPriority, SectorNode, SupplyType } from '../shared/types.ts';

interface NewOrderModalProps {
  shelters: SectorNode[];
  onClose: () => void;
  onSubmit: (payload: {
    shelterId: string;
    supplyType: SupplyType;
    quantity: number;
    priority: OrderPriority;
    notes: string;
    autoDispatch: boolean;
  }) => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  shelters,
  onClose,
  onSubmit,
}) => {
  const [shelterId, setShelterId] = useState(shelters[0]?.id ?? 'shelter-mercy');
  const [supplyType, setSupplyType] = useState<SupplyType>('medical');
  const [quantity, setQuantity] = useState(30);
  const [priority, setPriority] = useState<OrderPriority>('critical');
  const [notes, setNotes] = useState('Urgent relief replenishment requested by site coordinator.');
  const [autoDispatch, setAutoDispatch] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      shelterId,
      supplyType,
      quantity: Math.max(5, Math.min(130, Number(quantity) || 20)),
      priority,
      notes: notes.trim() || 'Emergency shelter supply request.',
      autoDispatch,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-order-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="new-order-title" className="text-base font-semibold text-slate-900">
            New Relief Order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="order-shelter"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Destination Shelter / Hospital
            </label>
            <select
              id="order-shelter"
              value={shelterId}
              onChange={(e) => setShelterId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {shelters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code}) — {s.populationAffected} affected
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="order-supply"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Supply Category
              </label>
              <select
                id="order-supply"
                value={supplyType}
                onChange={(e) => setSupplyType(e.target.value as SupplyType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {(Object.keys(SUPPLY_LABELS) as SupplyType[]).map((key) => (
                  <option key={key} value={key}>
                    {SUPPLY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="order-qty"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Quantity (Units, max 130)
              </label>
              <input
                id="order-qty"
                type="number"
                min={5}
                max={130}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Urgency Level
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['critical', 'high', 'standard'] as OrderPriority[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border capitalize transition-colors ${
                    priority === level
                      ? level === 'critical'
                        ? 'bg-red-50 border-red-400 text-red-800'
                        : level === 'high'
                          ? 'bg-amber-50 border-amber-400 text-amber-800'
                          : 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="order-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Field Situation Notes
            </label>
            <textarea
              id="order-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoDispatch}
              onChange={(e) => setAutoDispatch(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
            <span>Run autonomous 5-agent swarm dispatch immediately after submission</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Submit Order
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
