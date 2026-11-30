/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Komponenti i vizualizimit me Recharts për shpërndarjen e llojeve të moduleve
 * sipas seksioneve të mureve në kontekstin e ndërtesës LRGX.
 */

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { BarChart3, PieChart as PieIcon, X, Building2, Layers, Info } from 'lucide-react';
import { useLrgxBuilding } from '../../context/LrgxBuildingContext';
import { extractLrgxWallSnapZones } from '../../services/lrgxWallSnap';
import type { LrgxFurnitureModuleType } from '../../types/lrgx';

export interface LrgxModuleDistributionChartProps {
  isOpen: boolean;
  onClose: () => void;
}

const MODULE_TYPE_LABELS: Record<LrgxFurnitureModuleType, string> = {
  kitchen: 'Kuzhinë',
  wardrobe: 'Garderobë',
  hallway: 'Korridor',
  tvFurniture: 'Mobilje TV',
  linkageDoor: 'Derë Lidhëse',
};

const MODULE_COLORS: Record<LrgxFurnitureModuleType, string> = {
  kitchen: '#0ea5e9',    // sky-500
  wardrobe: '#10b981',   // emerald-500
  hallway: '#f59e0b',    // amber-500
  tvFurniture: '#8b5cf6', // violet-500
  linkageDoor: '#ec4899', // pink-500
};

const PIE_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1'];

export const LrgxModuleDistributionChart: React.FC<LrgxModuleDistributionChartProps> = ({
  isOpen,
  onClose,
}) => {
  const { settings, placements } = useLrgxBuilding();
  const [chartMode, setChartMode] = useState<'bar' | 'pie'>('bar');
  const [selectedLevel, setSelectedLevel] = useState<number>(0); // 0 = Të gjitha katet

  // Përgatisim seksionet e mureve (outline) për katin e zgjedhur ose totalin
  const wallZones = useMemo(() => {
    const zones = extractLrgxWallSnapZones(settings, selectedLevel > 0 ? selectedLevel - 1 : 0);
    return zones;
  }, [settings, selectedLevel]);

  // Agregimi i të dhënave për secilin mur (wallIndex)
  const wallDistributionData = useMemo(() => {
    const wallMap: Record<number, { wallName: string; lengthCm: number; kitchen: number; wardrobe: number; hallway: number; tvFurniture: number; linkageDoor: number; total: number }> = {};

    (settings.outline ?? []).forEach((_, idx) => {
      const length = wallZones.find((z) => z.wallIndex === idx)?.lengthCm ?? 200;
      wallMap[idx] = {
        wallName: `Muri W${idx}`,
        lengthCm: Math.round(length),
        kitchen: 0,
        wardrobe: 0,
        hallway: 0,
        tvFurniture: 0,
        linkageDoor: 0,
        total: 0,
      };
    });

    Object.values(placements).forEach((pl) => {
      if (selectedLevel > 0 && pl.level !== selectedLevel) return;
      const wIdx = pl.wallIndex !== null && pl.wallIndex >= 0 ? pl.wallIndex : 0;
      if (wallMap[wIdx]) {
        wallMap[wIdx][pl.moduleType] += 1;
        wallMap[wIdx].total += 1;
      }
    });

    return Object.values(wallMap);
  }, [settings.outline, wallZones, placements, selectedLevel]);

  // Agregimi për Pie Chart
  const pieChartData = useMemo(() => {
    const counts: Record<LrgxFurnitureModuleType, number> = {
      kitchen: 0,
      wardrobe: 0,
      hallway: 0,
      tvFurniture: 0,
      linkageDoor: 0,
    };

    Object.values(placements).forEach((pl) => {
      if (selectedLevel > 0 && pl.level !== selectedLevel) return;
      if (counts[pl.moduleType] !== undefined) {
        counts[pl.moduleType] += 1;
      }
    });

    return Object.entries(counts)
      .filter(([_, count]) => count > 0)
      .map(([type, count]) => ({
        name: MODULE_TYPE_LABELS[type as LrgxFurnitureModuleType] || type,
        value: count,
        typeKey: type,
      }));
  }, [placements, selectedLevel]);

  const totalModulesCount = useMemo(() => {
    return Object.values(placements).filter(
      (pl) => selectedLevel === 0 || pl.level === selectedLevel
    ).length;
  }, [placements, selectedLevel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lrgx-chart-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="lrgx-chart-modal-title" className="text-base font-semibold text-slate-100">
                Analiza e Shpërndarjes së Moduleve në Mure (Recharts)
              </h2>
              <p className="text-xs text-slate-400">
                Statistika vizuale për shpërndarjen e moduleve të mobiljeve në seksionet e mureve të ndërtesës
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            title="Mbyll dritaren"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-800 bg-slate-950/50 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700/60">
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  chartMode === 'bar'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Grafiku i Mureve (Bar)</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('pie')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  chartMode === 'pie'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <PieIcon className="w-3.5 h-3.5" />
                <span>Pjesëtimi i Moduleve (Pie)</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-400">Filtro Katin:</span>
              <select
                aria-label="Filtro sipas katit"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(Number(e.target.value))}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-100 text-xs font-medium cursor-pointer"
              >
                <option value={0}>Të gjitha katet ({settings.stories} kate)</option>
                {Array.from({ length: Math.max(1, settings.stories) }, (_, idx) => idx + 1).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Kati {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-slate-300">
            <span className="inline-flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-md border border-slate-700">
              <Building2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Seksione Muresh: {(settings.outline ?? []).length}</span>
            </span>
            <span className="inline-flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-md border border-slate-700">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>Module të Vendosura: {totalModulesCount}</span>
            </span>
          </div>
        </div>

        {/* Chart Body */}
        <div className="p-6 flex-1 min-h-[380px] flex flex-col items-center justify-center bg-slate-950/30 overflow-y-auto">
          {totalModulesCount === 0 && wallDistributionData.every((w) => w.total === 0) ? (
            <div className="text-center py-12 max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-sky-400">
                <Info className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-slate-200">Nuk u gjetën module të vendosura në mure</h3>
              <p className="text-xs text-slate-400">
                Përdorni shiritin e vendosjes së dhomave ose panelet e moduleve për të pozicionuar Kuzhina, Garderoba, Korridore, Mobilje TV ose Dyera Lidhëse përgjatë mureve të ndërtesës LRGX.
              </p>
            </div>
          ) : chartMode === 'bar' ? (
            <div className="w-full h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wallDistributionData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                  <XAxis
                    dataKey="wallName"
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(value: any, name: any) => [
                      value,
                      MODULE_TYPE_LABELS[name as LrgxFurnitureModuleType] || name,
                    ]}
                  />
                  <Legend
                    formatter={(value) => MODULE_TYPE_LABELS[value as LrgxFurnitureModuleType] || value}
                    wrapperStyle={{ paddingTop: '10px', fontSize: '12px', color: '#cbd5e1' }}
                  />
                  <Bar dataKey="kitchen" name="kitchen" stackId="a" fill={MODULE_COLORS.kitchen} />
                  <Bar dataKey="wardrobe" name="wardrobe" stackId="a" fill={MODULE_COLORS.wardrobe} />
                  <Bar dataKey="hallway" name="hallway" stackId="a" fill={MODULE_COLORS.hallway} />
                  <Bar dataKey="tvFurniture" name="tvFurniture" stackId="a" fill={MODULE_COLORS.tvFurniture} />
                  <Bar dataKey="linkageDoor" name="linkageDoor" stackId="a" fill={MODULE_COLORS.linkageDoor} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="w-full h-[400px] flex items-center justify-center">
              {pieChartData.length === 0 ? (
                <p className="text-xs text-slate-400">Nuk ka të dhëna mjaftueshëm për grafikun rrethor.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={140}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ''}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                    >
                      {pieChartData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-900 text-xs text-slate-400">
          <span>Gjeneruar nga engine Recharts e integruar në LRGX Building Context v3.0</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors cursor-pointer"
          >
            Mbyll Panelin
          </button>
        </div>
      </div>
    </div>
  );
};
