/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useDialog } from '../../hooks/useDialog';
import {
  X,
  Building2,
  Factory,
  Layers,
  Palette,
  Check,
  AlertCircle,
  Upload,
  Trash2,
  Plus,
  Info,
} from 'lucide-react';
import {
  loadStudioProfile,
  saveStudioProfile,
  MAX_STUDIO_LOGO_BYTES,
} from '../../services/studioStorage';
import {
  loadMaterialPresets,
  saveMaterialPresets,
  type MaterialPreset,
} from '../../services/materialPresetsStorage';
import {
  GENERIC_HARDWARE_REGISTRY,
  type GenericHardwareId,
} from '../../config/hardwareRegistry';
import type { CurvedPanelMethod } from '../../types/factory';
import {
  listFactoryProfiles,
  saveFactoryProfiles,
  getActiveFactoryProfileId,
  setActiveFactoryProfileId,
  listCustomBoardMaterials,
  saveCustomBoardMaterials,
  type CustomBoardMaterial,
} from '../../services/factoryStorage';
import type { StudioProfile, StudioCurrency } from '../../types/studio';
import type { FactoryProfile } from '../../types/factory';

interface StudioAndFactorySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
  initialTab?: 'studio' | 'factory' | 'materials' | 'presets';
}

export const StudioAndFactorySettingsModal: React.FC<StudioAndFactorySettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  initialTab = 'studio',
}) => {
  const [activeTab, setActiveTab] = useState<'studio' | 'factory' | 'materials' | 'presets'>(initialTab);
  const [studio, setStudio] = useState<StudioProfile>(loadStudioProfile);
  const [profiles, setProfiles] = useState<FactoryProfile[]>(listFactoryProfiles);
  const [activeProfileId, setActiveProfileIdState] = useState<string>(getActiveFactoryProfileId);
  const [customMaterials, setCustomMaterials] = useState<CustomBoardMaterial[]>(listCustomBoardMaterials);
  const [materialPresets, setMaterialPresets] = useState<MaterialPreset[]>(loadMaterialPresets);

  // New custom material input state
  const [newMatName, setNewMatName] = useState('');
  const [newMatCode, setNewMatCode] = useState('');
  const [newMatThickness, setNewMatThickness] = useState(18);
  const [newMatLength, setNewMatLength] = useState(2800);
  const [newMatWidth, setNewMatWidth] = useState(2070);
  const [newMatGrainLocked, setNewMatGrainLocked] = useState(false);
  const [newMatPrice, setNewMatPrice] = useState(65);
  const [newMatCurrency, setNewMatCurrency] = useState<'EUR' | 'ALL'>('EUR');

  // New preset input state
  const [presetName, setPresetName] = useState('');
  const [presetFrontStyle, setPresetFrontStyle] = useState('Flat');
  const [presetFrontMaterial, setPresetFrontMaterial] = useState('WhiteMatte');
  const [presetCarcassMaterial, setPresetCarcassMaterial] = useState('WhiteMelamine');
  const [presetHandle, setPresetHandle] = useState('LinearBar');
  const [presetWorktopMaterial, setPresetWorktopMaterial] = useState('stone');

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(isOpen, onClose, dialogRef);

  useEffect(() => {
    if (isOpen) {
      setStudio(loadStudioProfile());
      setProfiles(listFactoryProfiles());
      setActiveProfileIdState(getActiveFactoryProfileId());
      setCustomMaterials(listCustomBoardMaterials());
      setMaterialPresets(loadMaterialPresets());
      setStatusMsg(null);
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setStatusMsg({ type: 'error', text: 'Logoja duhet të jetë në format PNG ose JPEG.' });
      return;
    }

    if (file.size > MAX_STUDIO_LOGO_BYTES) {
      setStatusMsg({
        type: 'error',
        text: 'Logoja duhet të jetë më e vogël se 200 KB.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        if (result.length > MAX_STUDIO_LOGO_BYTES) {
          setStatusMsg({
            type: 'error',
            text: 'Logoja duhet të jetë më e vogël se 200 KB.',
          });
          return;
        }
        setStudio((prev) => ({ ...prev, logoDataUrl: result }));
        setStatusMsg({ type: 'success', text: 'Logoja u ngarkua me sukses (shfaqet parapamja).' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setStudio((prev) => ({ ...prev, logoDataUrl: undefined }));
    setStatusMsg({ type: 'success', text: 'Logoja u hoq.' });
  };

  const handleAddCustomMaterial = () => {
    if (!newMatName.trim() || !newMatCode.trim()) {
      setStatusMsg({ type: 'error', text: 'Ju lutem shënoni emrin dhe kodin e materialit.' });
      return;
    }
    const newMat: CustomBoardMaterial = {
      id: `mat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: newMatName.trim(),
      code: newMatCode.trim(),
      thicknessMm: Number(newMatThickness) || 18,
      sheetLengthMm: Number(newMatLength) || 2800,
      sheetWidthMm: Number(newMatWidth) || 2070,
      grainLocked: Boolean(newMatGrainLocked),
      pricePerSheet: Number(newMatPrice) || 0,
      currency: newMatCurrency,
    };
    const updated = [...customMaterials, newMat];
    setCustomMaterials(updated);
    setNewMatName('');
    setNewMatCode('');
    setStatusMsg({ type: 'success', text: `Materiali "${newMat.name}" u shtua me sukses.` });
  };

  const handleDeleteCustomMaterial = (id: string) => {
    const updated = customMaterials.filter((m) => m.id !== id);
    setCustomMaterials(updated);
    setStatusMsg({ type: 'success', text: 'Materiali u fshi.' });
  };

  const handleSaveAll = () => {
    try {
      saveStudioProfile(studio);
      saveFactoryProfiles(profiles);
      setActiveFactoryProfileId(activeProfileId);
      saveCustomBoardMaterials(customMaterials);
      saveMaterialPresets(materialPresets);
      setStatusMsg({ type: 'success', text: 'Cilësimet u ruajtën me sukses!' });
      onSaved?.();
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ndodhi një gabim gjatë ruajtjes.';
      setStatusMsg({ type: 'error', text: message });
    }
  };

  const handleAddPreset = () => {
    if (!presetName.trim()) {
      setStatusMsg({ type: 'error', text: 'Ju lutem shënoni emrin e presetit të materialeve.' });
      return;
    }
    const newPreset: MaterialPreset = {
      id: `preset_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: presetName.trim(),
      frontStyle: presetFrontStyle,
      frontMaterial: presetFrontMaterial,
      carcassMaterial: presetCarcassMaterial,
      handle: presetHandle,
      worktopMaterial: presetWorktopMaterial,
      createdAt: new Date().toISOString(),
    };
    const updated = [...materialPresets, newPreset];
    setMaterialPresets(updated);
    setPresetName('');
    setStatusMsg({ type: 'success', text: `Preset-i "${newPreset.name}" u shtua me sukses.` });
  };

  const handleDeletePreset = (id: string) => {
    const updated = materialPresets.filter((p) => p.id !== id);
    setMaterialPresets(updated);
    setStatusMsg({ type: 'success', text: 'Preset-i u fshi.' });
  };

  const activeFactory = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  const updateActiveProfile = (partial: Partial<FactoryProfile>) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfileId ? { ...p, ...partial } : p))
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-3xl max-h-[90vh] bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100 focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-950/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-base font-bold text-zinc-100">
                Cilësimet e Studios &amp; Fabrikës
              </h2>
              <p className="text-xs text-zinc-400">
                Konfiguroni të dhënat e studios, logot në PDF, profilet e nestingut dhe materialet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Mbyll cilësimet"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-zinc-800 bg-zinc-950/40 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'studio'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Studio &amp; Branding</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('factory')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'factory'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Factory className="w-3.5 h-3.5" />
            <span>Profili i Fabrikës</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('materials')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'materials'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Materiale Custom</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('presets')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'presets'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Preset-et e Materialeve</span>
          </button>
        </div>

        {/* Status Alert */}
        {statusMsg && (
          <div
            className={`mx-5 mt-3 px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 shrink-0 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/60 border border-red-500/40 text-red-200'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Tab Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: STUDIO & BRANDING */}
          {activeTab === 'studio' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Emri i Kompanisë / Studios:
                  </label>
                  <input
                    type="text"
                    value={studio.companyName}
                    onChange={(e) => setStudio({ ...studio, companyName: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    placeholder="3DPanel Studio"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    NIPT / Tax ID:
                  </label>
                  <input
                    type="text"
                    value={studio.taxId}
                    onChange={(e) => setStudio({ ...studio, taxId: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    placeholder="p.sh. M12345678A"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Telefoni:
                  </label>
                  <input
                    type="text"
                    value={studio.phone}
                    onChange={(e) => setStudio({ ...studio, phone: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    placeholder="+355 69 ..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Email:
                  </label>
                  <input
                    type="email"
                    value={studio.email}
                    onChange={(e) => setStudio({ ...studio, email: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    placeholder="info@studio.al"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Adresa:
                  </label>
                  <input
                    type="text"
                    value={studio.address}
                    onChange={(e) => setStudio({ ...studio, address: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    placeholder="Rruga ..., Tiranë, Shqipëri"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Monedha e Paracaktuar:
                  </label>
                  <select
                    value={studio.currency}
                    onChange={(e) =>
                      setStudio({ ...studio, currency: e.target.value as StudioCurrency })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="EUR">Euro (€ EUR)</option>
                    <option value="ALL">Lekë Shqiptare (ALL)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Logoja e Studios (PNG / JPEG &le; 200 KB):
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-medium cursor-pointer border border-zinc-700 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Zgjidh skedarin...</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/jpg"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {studio.logoDataUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-red-950/60 hover:bg-red-900/80 text-red-300 rounded-lg text-xs border border-red-700/50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hiq Logon</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Logo Preview */}
              {studio.logoDataUrl && (
                <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 flex items-center gap-4">
                  <div className="w-24 h-16 bg-zinc-900 rounded-lg border border-zinc-700 flex items-center justify-center p-1.5 overflow-hidden">
                    <img
                      src={studio.logoDataUrl}
                      alt="Parapamje e logos"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-200">Parapamja e Logos:</span>
                    <p className="mt-0.5">
                      Kjo logo do të vendoset automatikisht në kokën e të gjitha fletëve PDF të
                      Preventivit dhe BOM-it.
                    </p>
                  </div>
                </div>
              )}

              {/* Quote Footer Note */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Shënimi Fundor i Preventivit (Kushtet e Pagesës &amp; Garancisë):
                </label>
                <textarea
                  rows={2}
                  value={studio.quoteFooterNote}
                  onChange={(e) => setStudio({ ...studio, quoteFooterNote: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                  placeholder="p.sh. Pagesa: 50% paradhënie, 50% pas montimit. Garancia: 2 vite për mekanizmat."
                />
              </div>
            </div>
          )}

          {/* TAB 2: FACTORY PROFILES */}
          {activeTab === 'factory' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-2">
                  Zgjidhni Profilin Aktiv të Fabrikës / Punishtes:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {profiles.map((p) => {
                    const isSelected = p.id === activeProfileId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveProfileIdState(p.id)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-950/40 border-blue-500 text-blue-100 shadow-md ring-1 ring-blue-500/50'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{p.name}</div>
                        <div className="text-[11px] text-zinc-400 mt-1">
                          {p.sheetLengthMm} &times; {p.sheetWidthMm} mm
                        </div>
                        <div className="mt-2 text-[10px] font-medium inline-block px-1.5 py-0.5 rounded bg-zinc-800">
                          {p.deductEdgeBandingFromCutSize ? 'Zbrit 2mm ABS' : 'Pa zbritje kanti'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Profile Details & Editable Overrides */}
              {activeFactory && (
                <div className="p-4 bg-zinc-950/70 border border-zinc-800 rounded-xl space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                    <span className="text-xs font-bold text-zinc-200">
                      Parametrat e Profilit: {activeFactory.name}
                    </span>
                    <span className="text-[11px] text-blue-400 font-mono">ID: {activeFactory.id}</span>
                  </div>

                  {/* Deduct Edge Banding Toggle */}
                  <div className="p-3 bg-zinc-900/90 rounded-lg border border-zinc-700/80 flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="deduct-edge-checkbox"
                      checked={activeFactory.deductEdgeBandingFromCutSize}
                      onChange={(e) =>
                        updateActiveProfile({ deductEdgeBandingFromCutSize: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 rounded text-blue-600 bg-zinc-800 border-zinc-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="deduct-edge-checkbox" className="text-xs cursor-pointer select-none">
                      <span className="font-semibold text-zinc-100 block">
                        Zbrit trashësinë e kantit (&ge; 2 mm) nga përmasa e prerjes së fletës
                      </span>
                      <span className="text-zinc-400 text-[11px] block mt-0.5">
                        Aktivizojeni këtë opsion nëse makina e kantimit në punishte nuk ka grup
                        para-frezimi (pre-milling), në mënyrë që paneli i prerë të zbritet me -2 mm për çdo anë me kant 2 mm.
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-zinc-400 mb-1">Gjatësia e Fletës (mm):</label>
                      <input
                        type="number"
                        value={activeFactory.sheetLengthMm}
                        onChange={(e) =>
                          updateActiveProfile({ sheetLengthMm: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Gjerësia e Fletës (mm):</label>
                      <input
                        type="number"
                        value={activeFactory.sheetWidthMm}
                        onChange={(e) =>
                          updateActiveProfile({ sheetWidthMm: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Gjerësia e Sharrit (Kerf mm):</label>
                      <input
                        type="number"
                        value={activeFactory.sawKerfMm}
                        onChange={(e) =>
                          updateActiveProfile({ sawKerfMm: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Kufiri i Pastrimit (Trim mm):</label>
                      <input
                        type="number"
                        value={activeFactory.trimMarginMm}
                        onChange={(e) =>
                          updateActiveProfile({ trimMarginMm: Number(e.target.value) || 0 })
                        }
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-zinc-100"
                      />
                    </div>
                  </div>

                  {/* v3.0.0: Metoda e Kurbave & Mapimi i SKU-ve të Hardware-it */}
                  <div className="pt-3 border-t border-zinc-800 space-y-3">
                    <div>
                      <label htmlFor="curved-method-select" className="block text-xs font-semibold text-zinc-200 mb-1">
                        Metoda e Preferuar e Prodhimit për Kurbat (R15–R50 cm):
                      </label>
                      <select
                        id="curved-method-select"
                        value={activeFactory.preferredCurvedMethod ?? 'kerf_mdf_18'}
                        onChange={(e) =>
                          updateActiveProfile({ preferredCurvedMethod: e.target.value as CurvedPanelMethod })
                        }
                        className="w-full sm:w-80 bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1.5 text-xs text-zinc-100"
                      >
                        <option value="kerf_mdf_18">Prerje Kerf mbi MDF 18 mm (Default · Nesting 2D)</option>
                        <option value="flex_mdf_2x8">MDF Fleksibël 2 × 8 mm + 3 Brinjë 18 mm</option>
                      </select>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-zinc-200 mb-1.5">
                        Mapimi i Kodeve të Furnitorëve (SKU Map — Opsionale):
                      </span>
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/60 divide-y divide-zinc-800/70">
                        {(Object.keys(GENERIC_HARDWARE_REGISTRY) as GenericHardwareId[]).map((hwId) => {
                          const meta = GENERIC_HARDWARE_REGISTRY[hwId];
                          const currentSku = activeFactory.vendorSkuMap?.[hwId] ?? '';
                          return (
                            <div key={hwId} className="grid grid-cols-12 items-center gap-2 px-2.5 py-1.5 text-[11px]">
                              <div className="col-span-7 min-w-0">
                                <div className="font-medium text-zinc-200 truncate">{meta.name}</div>
                                <div className="text-[10px] font-mono text-zinc-500">{hwId}</div>
                              </div>
                              <div className="col-span-5">
                                <input
                                  type="text"
                                  value={currentSku}
                                  placeholder="p.sh. BLUM / HAFELE SKU"
                                  onChange={(e) =>
                                    updateActiveProfile({
                                      vendorSkuMap: {
                                        ...(activeFactory.vendorSkuMap ?? {}),
                                        [hwId]: e.target.value,
                                      },
                                    })
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] font-mono text-zinc-100"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM MATERIALS */}
          {activeTab === 'materials' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-zinc-950/70 border border-zinc-800 rounded-xl">
                <span className="text-xs font-bold text-zinc-200 block mb-2">
                  Shto Pllakë / Material të Personalizuar (Custom Board):
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Emri:</label>
                    <input
                      type="text"
                      value={newMatName}
                      onChange={(e) => setNewMatName(e.target.value)}
                      placeholder="p.sh. Egger H3303"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Kodi:</label>
                    <input
                      type="text"
                      value={newMatCode}
                      onChange={(e) => setNewMatCode(e.target.value)}
                      placeholder="p.sh. H3303-ST10"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Trashësia (mm):</label>
                    <input
                      type="number"
                      value={newMatThickness}
                      onChange={(e) => setNewMatThickness(Number(e.target.value) || 18)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Çmimi/Fletë:</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={newMatPrice}
                        onChange={(e) => setNewMatPrice(Number(e.target.value) || 0)}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                      />
                      <select
                        value={newMatCurrency}
                        onChange={(e) => setNewMatCurrency(e.target.value as 'EUR' | 'ALL')}
                        className="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-zinc-200 text-xs"
                      >
                        <option value="EUR">€</option>
                        <option value="ALL">L</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Gjatësia (mm):</label>
                    <input
                      type="number"
                      value={newMatLength}
                      onChange={(e) => setNewMatLength(Number(e.target.value) || 2800)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-0.5">Gjerësia (mm):</label>
                    <input
                      type="number"
                      value={newMatWidth}
                      onChange={(e) => setNewMatWidth(Number(e.target.value) || 2070)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                    />
                  </div>
                  <div className="flex items-center pt-4">
                    <label className="flex items-center gap-1.5 text-zinc-300 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newMatGrainLocked}
                        onChange={(e) => setNewMatGrainLocked(e.target.checked)}
                        className="rounded text-blue-600 bg-zinc-800 border-zinc-600"
                      />
                      <span>Fija e Bllokuar (Grain)</span>
                    </label>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleAddCustomMaterial}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded font-semibold text-xs transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Shto Material</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Table of Custom Materials */}
              <div className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-zinc-400 border-b border-zinc-800">
                    <tr>
                      <th className="py-2 px-3">Emri</th>
                      <th className="py-2 px-3">Kodi</th>
                      <th className="py-2 px-3">Trashësi</th>
                      <th className="py-2 px-3">Përmasa L &times; W</th>
                      <th className="py-2 px-3">Çmimi/Fletë</th>
                      <th className="py-2 px-3 text-right">Veprime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {customMaterials.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-zinc-500">
                          Nuk keni shtuar ende materiale custom. Mund të shtoni më lart.
                        </td>
                      </tr>
                    ) : (
                      customMaterials.map((m) => (
                        <tr key={m.id} className="hover:bg-zinc-900/40">
                          <td className="py-2 px-3 font-semibold text-zinc-200">{m.name}</td>
                          <td className="py-2 px-3 font-mono text-zinc-400">{m.code}</td>
                          <td className="py-2 px-3">{m.thicknessMm} mm</td>
                          <td className="py-2 px-3 text-zinc-300">
                            {m.sheetLengthMm} &times; {m.sheetWidthMm} mm
                          </td>
                          <td className="py-2 px-3 font-semibold text-emerald-400">
                            {m.pricePerSheet} {m.currency}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomMaterial(m.id)}
                              className="p-1 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                              title="Fshi materialin"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MATERIAL PRESETS */}
          {activeTab === 'presets' && (
            <div className="space-y-5">
              <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-2">
                  <Palette className="w-4 h-4 text-blue-400" />
                  <span>Krijo ose Ruaj Preset të Ri Materialesh</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Emri i Presetit:
                    </label>
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="p.sh. Luks Oqean & Drurë"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Stili i Frontit:
                    </label>
                    <select
                      value={presetFrontStyle}
                      onChange={(e) => setPresetFrontStyle(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value="Flat">Flat (Slab)</option>
                      <option value="Fluted">Fluted (Kaneluar)</option>
                      <option value="Glass">Glass (Xham)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Materiali i Frontit:
                    </label>
                    <input
                      type="text"
                      value={presetFrontMaterial}
                      onChange={(e) => setPresetFrontMaterial(e.target.value)}
                      placeholder="WhiteMatte, Oak, Anthracite..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Materiali i Karkasës:
                    </label>
                    <input
                      type="text"
                      value={presetCarcassMaterial}
                      onChange={(e) => setPresetCarcassMaterial(e.target.value)}
                      placeholder="WhiteMelamine, Anthracite..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Doreza:
                    </label>
                    <input
                      type="text"
                      value={presetHandle}
                      onChange={(e) => setPresetHandle(e.target.value)}
                      placeholder="LinearBar, ProfileIncaso, Gola..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Banak (Worktop):
                    </label>
                    <input
                      type="text"
                      value={presetWorktopMaterial}
                      onChange={(e) => setPresetWorktopMaterial(e.target.value)}
                      placeholder="stone, wood, concrete..."
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddPreset}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Shto Preset në Listë</span>
                  </button>
                </div>
              </div>

              {/* Presets Table */}
              <div className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/40">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-zinc-400 font-semibold border-b border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3">Emri i Presetit</th>
                      <th className="py-2.5 px-3">Fronti & Stili</th>
                      <th className="py-2.5 px-3">Karkasa</th>
                      <th className="py-2.5 px-3">Doreza</th>
                      <th className="py-2.5 px-3">Banak</th>
                      <th className="py-2.5 px-3 text-right">Veprime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {materialPresets.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-zinc-500">
                          Nuk keni ruajtur asnjë preset materialesh.
                        </td>
                      </tr>
                    ) : (
                      materialPresets.map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-900/40">
                          <td className="py-2.5 px-3 font-semibold text-zinc-100">{p.name}</td>
                          <td className="py-2.5 px-3 text-zinc-300">
                            {p.frontStyle} ({p.frontMaterial})
                          </td>
                          <td className="py-2.5 px-3 text-zinc-400 font-mono">{p.carcassMaterial}</td>
                          <td className="py-2.5 px-3 text-zinc-300 font-mono">{p.handle}</td>
                          <td className="py-2.5 px-3 text-blue-400 font-mono">{p.worktopMaterial || 'N/A'}</td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(p.id)}
                              className="p-1 text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                              title="Fshi presetin"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/80 shrink-0">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>Ndryshimet ruhen lokalisht dhe aplikohen automatikisht në të gjithë sistemin.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Anulo
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Ruaj Ndryshimet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
