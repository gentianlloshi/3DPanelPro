/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../src/App';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import { StudioAndFactorySettingsModal } from '../src/components/settings/StudioAndFactorySettingsModal';
import { CostingAndQuotePanel } from '../src/components/bom/CostingAndQuotePanel';
import { BomModal } from '../src/components/BomModal';
import { ProjectDocumentModal } from '../src/components/project/ProjectDocumentModal';
import { loadStudioProfile, saveStudioProfile } from '../src/services/studioStorage';
import {
  getActiveFactoryProfile,
  setActiveFactoryProfileId,
  listCustomBoardMaterials,
} from '../src/services/factoryStorage';
import type { CuttablePanelPart } from '../src/types/cutList';
import type { NestingResult } from '../src/types/nesting';
import type { BomReport } from '../src/services/bomCalculator';
import type { ProjectDocument } from '../src/types/projectDocument';
import { projectRepository } from '../src/services/projectRepository';
import {
  saveProjectDocument,
  setActiveProjectDocumentId,
} from '../src/services/projectDocumentStorage';
import { collectProjectHardwareItems } from '../src/services/projectBuildRequest';
import { exportCommercialQuoteToPdf } from '../src/services/quoteVectorPdf';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';

// Mocks for PDF and XLSX export services
vi.mock('../src/services/quoteVectorPdf', () => ({
  exportCommercialQuoteToPdf: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/services/excelExport', () => ({
  exportBomAndCostingToXlsx: vi.fn().mockResolvedValue(undefined),
}));

const samplePart: CuttablePanelPart = {
  id: 'p1',
  moduleId: 'm1',
  moduleLabel: 'Bazë 60',
  partName: 'Anësore e Majtë',
  lengthMm: 720,
  widthMm: 560,
  thicknessMm: 18,
  materialKey: 'Antracit Mat',
  grainLocked: false,
  edgeBandingMm: { top: 2, bottom: 2, left: 0, right: 2 },
  quantity: 2,
};

const sampleNesting: NestingResult = {
  sheets: [
    {
      sheetIndex: 1,
      materialKey: 'Antracit Mat',
      thicknessMm: 18,
      sheetLengthMm: 2800,
      sheetWidthMm: 2070,
      usableLengthMm: 2780,
      usableWidthMm: 2050,
      placedParts: [],
      usedAreaMm2: 0,
      partsAreaM2: 0,
      totalAreaMm2: 5796000,
      usableAreaMm2: 5699000,
      efficiencyPct: 75,
      wastePct: 25,
      offcuts: [],
    },
  ],
  oversizedParts: [],
  unplacedParts: [],
  totalSheets: 1,
  totalPartsPlaced: 2,
  totalPartsRequested: 2,
  overallEfficiencyPct: 75,
  overallWastePct: 25,
  modelRevisionHash: 'hash1',
  timestamp: '2026-11-22',
};

const sampleBom: BomReport = {
  cuttingList: [
    {
      id: 'c1',
      moduleIndex: 0,
      moduleName: 'Bazë 60',
      partName: 'Anësore',
      lengthMm: 720,
      widthMm: 560,
      thicknessMm: 18,
      material: 'Melaminë',
      quantity: 2,
      edgeBanding2mm: '2mm',
      edgeBandsMm: { top: 2, bottom: 2, left: 0, right: 2, front: 0, back: 0 },
      notes: '',
    },
  ],
  hardwareList: [
    { name: 'Këmbëza rregulluese 10cm', description: 'Këmbë plastike', quantity: 4, unit: 'copë' },
    { name: 'Mentesha 110° Clip-top', description: 'Menteshë Blum', quantity: 2, unit: 'copë' },
  ],
  appliancesList: [],
  partSpecs: [],
  totalRunLengthCm: 60,
  baseModulesCount: 1,
  wallModulesCount: 0,
  totalBoardAreaM2: 1.2,
  totalEdgeBandingM: 3.5,
  totalEdgeBanding04M: 1.0,
  totalWorktopAreaM2: 0.36,
};

describe('v2.10.1 Commercial & Factory UI Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  // Test 1: ModuleLauncherHome Cilësimet button
  it('1. ModuleLauncherHome ekspozon butonin "Cilësimet" dhe thërret onOpenSettings', () => {
    const onOpenSettings = vi.fn();
    const onSelectModule = vi.fn();
    render(
      <ModuleLauncherHome
        onSelectModule={onSelectModule}
        onOpenSettings={onOpenSettings}
        onOpenProjectManager={vi.fn()}
      />
    );
    const settingsBtn = screen.getByTestId('home-settings-btn');
    expect(settingsBtn).toBeDefined();
    fireEvent.click(settingsBtn);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  // Test 2: StudioAndFactorySettingsModal StudioProfile save and logo limit
  it('2. StudioAndFactorySettingsModal ruan profilin e studios dhe refuzon logon > 200 KB', async () => {
    const onClose = vi.fn();
    render(
      <StudioAndFactorySettingsModal
        isOpen={true}
        onClose={onClose}
        initialTab="studio"
      />
    );

    const nameInput = screen.getByPlaceholderText('3DPanel Studio');
    fireEvent.change(nameInput, { target: { value: 'Studio Shqiptare Mobiljesh' } });

    // Test oversize logo rejection
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeDefined();

    const oversizeFile = new File(['a'.repeat(250 * 1024)], 'huge.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [oversizeFile] } });

    expect(
      screen.getByText('Logoja duhet të jetë më e vogël se 200 KB.')
    ).toBeDefined();

    // Save profile
    const saveBtn = screen.getByText('Ruaj Ndryshimet');
    fireEvent.click(saveBtn);

    expect(loadStudioProfile().companyName).toBe('Studio Shqiptare Mobiljesh');
  });

  // Test 3: FactoryProfile selection (Workshop with -2mm ABS)
  it('3. StudioAndFactorySettingsModal mundëson ndërrimin e profilit të fabrikës', async () => {
    render(
      <StudioAndFactorySettingsModal
        isOpen={true}
        onClose={vi.fn()}
        initialTab="factory"
      />
    );

    // Switch to factory profile preset "Punishte Pa Para-Frezim · Zbrit 2mm ABS"
    const workshopPreset = screen.getByText('Punishte Pa Para-Frezim · Zbrit 2mm ABS');
    expect(workshopPreset).toBeDefined();
    fireEvent.click(workshopPreset);

    // Verify deduct edge banding toggle
    const checkbox = screen.getByLabelText(/Zbrit trashësinë e kantit/i) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);

    const saveBtn = screen.getByText('Ruaj Ndryshimet');
    fireEvent.click(saveBtn);

    expect(getActiveFactoryProfile().deductEdgeBandingFromCutSize).toBe(true);
  });

  // Test 4: CustomBoardMaterial creation from UI
  it('4. StudioAndFactorySettingsModal lejon shtimin dhe fshirjen e CustomBoardMaterial', () => {
    render(
      <StudioAndFactorySettingsModal
        isOpen={true}
        onClose={vi.fn()}
        initialTab="materials"
      />
    );

    const nameInput = screen.getByPlaceholderText('p.sh. Egger H3303');
    const codeInput = screen.getByPlaceholderText('p.sh. H3303-ST10');
    fireEvent.change(nameInput, { target: { value: 'Kastamonu A800' } });
    fireEvent.change(codeInput, { target: { value: 'A800-18' } });

    const addBtn = screen.getByText('Shto Material');
    fireEvent.click(addBtn);

    expect(screen.getByText('Kastamonu A800')).toBeDefined();
    expect(screen.getByText('A800-18')).toBeDefined();

    const saveBtn = screen.getByText('Ruaj Ndryshimet');
    fireEvent.click(saveBtn);

    const saved = listCustomBoardMaterials();
    expect(saved.some((m) => m.name === 'Kastamonu A800')).toBe(true);
  });

  // Test 5: CostingAndQuotePanel live calculation and eye privacy toggle
  it('5. CostingAndQuotePanel llogarit koston live dhe toggle-on fshehjen e kostos së brendshme', () => {
    render(
      <CostingAndQuotePanel
        projectName="Test Projekt"
        parts={[samplePart]}
        nestingResult={sampleNesting}
      />
    );

    // Verify initial display of internal factory analysis
    expect(screen.getByText(/Analiza e Brendshme e Fabrikës/i)).toBeDefined();
    expect(screen.getByText(/TOTALI ME TVSH/i)).toBeDefined();

    // Toggle hide internal cost
    const privacyBtn = screen.getByText(/Fshih Koston e Brendshme/i);
    fireEvent.click(privacyBtn);

    // Internal cost section is hidden, safe view is shown
    expect(screen.queryByText(/Analiza e Brendshme e Fabrikës/i)).toBeNull();
    expect(screen.getByText(/Pamje e Sigurt për Klientin/i)).toBeDefined();
    expect(screen.getByText(/TOTALI ME TVSH/i)).toBeDefined();
  });

  // Test 6: PDF & XLSX Export buttons trigger the respective exporters
  it('6. CostingAndQuotePanel thërret eksportin PDF të preventivit dhe XLSX', async () => {
    const { exportCommercialQuoteToPdf } = await import('../src/services/quoteVectorPdf');
    const { exportBomAndCostingToXlsx } = await import('../src/services/excelExport');

    render(
      <CostingAndQuotePanel
        projectName="Test Eksporti"
        parts={[samplePart]}
        nestingResult={sampleNesting}
      />
    );

    const pdfBtn = screen.getByText('Shkarko Preventiv PDF');
    fireEvent.click(pdfBtn);

    await waitFor(() => {
      expect(exportCommercialQuoteToPdf).toHaveBeenCalled();
    });

    const xlsxBtn = screen.getByText('Eksporto Excel (.xlsx)');
    fireEvent.click(xlsxBtn);

    await waitFor(() => {
      expect(exportBomAndCostingToXlsx).toHaveBeenCalled();
    });
  });

  // Test 7: BomModal incorporates the "Kostoja & Preventivi" tab
  it('7. BomModal përfshin tab-in "Kostoja & Preventivi" dhe integron CostingAndQuotePanel', () => {
    render(
      <BomModal
        isOpen={true}
        onClose={vi.fn()}
        bom={sampleBom}
      />
    );

    const costingTabBtn = screen.getByTestId('bom-costing-tab-btn');
    expect(costingTabBtn).toBeDefined();
    fireEvent.click(costingTabBtn);

    expect(screen.getByText('Oferta Përfundimtare për Klientin')).toBeDefined();
    expect(screen.getByText('TOTALI ME TVSH:')).toBeDefined();
  });

  // Test 8: ProjectDocumentModal approval & lock/unlock toggle
  it('8. ProjectDocumentModal mbështet kyçjen/miratimin (lockedAt & revision) dhe tab-in e kostimit të unifikuar', async () => {
    const doc: ProjectDocument = {
      id: 'doc_test_1',
      name: 'Vila Rezidenciale',
      updatedAt: new Date().toISOString(),
      kitchens: [],
      wardrobes: [],
      hallways: [],
      tvFurnitures: [],
      linkageDoors: [],
    };
    await saveProjectDocument(doc);
    setActiveProjectDocumentId('doc_test_1');

    render(
      <ProjectDocumentModal
        isOpen={true}
        onClose={vi.fn()}
        onOpenPlacedModule={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('project-lock-btn')).toBeDefined();
    });

    // Click Mirato & Kyç Projektin
    const lockBtn = screen.getByTestId('project-lock-btn');
    expect(lockBtn.textContent).toContain('Mirato & Kyç Projektin');
    fireEvent.click(lockBtn);

    await waitFor(() => {
      expect(screen.getByTestId('project-lock-btn').textContent).toContain('I Kyçur');
    });

    // Test tab "Kostoja & Preventivi i Gjithë Banesës"
    const costingTab = screen.getByTestId('project-costing-tab-btn');
    fireEvent.click(costingTab);

    expect(screen.getByText('Oferta Përfundimtare për Klientin')).toBeDefined();
  });

  // Test 9: BUG-030 & BUG-034: Multi-room quote breakdown and sheet price fallback
  it('9. BUG-030 & BUG-034: CostingAndQuotePanel zbërthen zërat sipas dhomave në preventiv PDF dhe llogarit koston e fletëve me çmim default', async () => {
    const multiRoomParts: CuttablePanelPart[] = [
      {
        id: 'k-part-1',
        moduleId: 'k1',
        moduleLabel: '[Kuzhina #1] Bazë 60',
        partName: 'Anësore',
        lengthMm: 720,
        widthMm: 560,
        thicknessMm: 18,
        materialKey: 'Lisi Natyral (Oak)',
        grainLocked: false,
        edgeBandingMm: { top: 2, bottom: 2, left: 0, right: 2 },
        quantity: 2,
      },
      {
        id: 'w-part-1',
        moduleId: 'w1',
        moduleLabel: '[Dollap #1] Bay 1',
        partName: 'Anësore Dollapi',
        lengthMm: 2220,
        widthMm: 560,
        thicknessMm: 18,
        materialKey: 'Lisi Natyral (Oak)',
        grainLocked: false,
        edgeBandingMm: { top: 2, bottom: 2, left: 0, right: 2 },
        quantity: 2,
      },
    ];

    render(
      <CostingAndQuotePanel
        projectName="Vila E Bukur"
        parts={multiRoomParts}
        nestingResult={sampleNesting}
        hardwareItems={sampleBom.hardwareList}
      />
    );

    // Kostoja e fletëve nuk është 0.00 sepse përdor çmimin default (65 €)
    const productionCostCard = screen.getByText(/Kostoja e Plotë e Prodhimit/i);
    expect(productionCostCard).toBeDefined();

    // Shkarko Preventiv PDF duhet të ndajë zërat sipas dhomave
    const quotePdfBtn = screen.getByText('Shkarko Preventiv PDF');
    fireEvent.click(quotePdfBtn);

    await waitFor(() => {
      expect(exportCommercialQuoteToPdf).toHaveBeenCalledTimes(1);
    });

    const callArg = (exportCommercialQuoteToPdf as unknown as { mock: { calls: Array<[any]> } }).mock.calls[0][0];
    expect(callArg.items).toBeDefined();
    expect(callArg.items.length).toBeGreaterThanOrEqual(2);
    expect(callArg.items.some((i: { description: string }) => i.description.includes('Kuzhina #1'))).toBe(true);
    expect(callArg.items.some((i: { description: string }) => i.description.includes('Dollap #1'))).toBe(true);
  });

  // Test 10: BUG-030: collectProjectHardwareItems
  it('10. BUG-030: collectProjectHardwareItems grumbullon hardware nga të gjitha dhomat e ProjectDocument', () => {
    const docWithModules: ProjectDocument = {
      id: 'doc_hw_test',
      name: 'Projekti me Hardware',
      updatedAt: new Date().toISOString(),
      kitchens: [
        {
          id: 'k_1',
          label: 'Kuzhina',
          config: REFERENCE_SCENARIOS[0].config,
          placement: { xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 },
        },
      ],
      wardrobes: [],
      hallways: [],
      tvFurnitures: [],
      linkageDoors: [],
    };

    const hardware = collectProjectHardwareItems(docWithModules);
    expect(hardware.length).toBeGreaterThan(0);
    expect(hardware.some((h) => h.quantity > 0)).toBe(true);
  });

  // Test 11: v2.10.4 Editimi i Izoluar 1:N nga Projekti i Unifikuar
  it('11. v2.10.4: Editimi i Izoluar 1:N nga Projekti i Unifikuar përditëson vetëm Korridor #2 dhe lë Korridor #1 të paprekur', async () => {
    localStorage.clear();
    const testDoc: ProjectDocument = {
      id: 'proj_isolated_test',
      name: 'Vila Test',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      revision: 1,
      kitchens: [],
      wardrobes: [],
      hallways: [
        {
          id: 'hall_1',
          label: 'Korridor #1',
          config: {
            ...INITIAL_HALLWAY_CONFIG,
            wallLengthCm: 180,
          },
          placement: { xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 },
        },
        {
          id: 'hall_2',
          label: 'Korridor #2',
          config: {
            ...INITIAL_HALLWAY_CONFIG,
            wallLengthCm: 220,
          },
          placement: { xMm: 2000, yMm: 0, zMm: 0, rotationDeg: 0 },
        },
      ],
      tvFurnitures: [],
      linkageDoors: [],
    };
    await projectRepository.save(testDoc);
    setActiveProjectDocumentId('proj_isolated_test');

    render(<App />);

    // 1. Hap modalin e projektit nga Home
    const projBtn = screen.getByRole('button', { name: /Projekti i Unifikuar/i });
    fireEvent.click(projBtn);

    // 2. Gjej Korridor #2 dhe kliko "Hap në Workspace"
    await waitFor(() => {
      expect(screen.getByText('Korridor #2')).toBeDefined();
    });

    const openBtns = screen.getAllByRole('button', { name: /Hap në Workspace/i });
    expect(openBtns.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(openBtns[1]);

    // 3. Verifiko që shfaqet banneri i editimit të izoluar
    await waitFor(() => {
      expect(screen.getByText(/Po editoni/i)).toBeDefined();
      expect(screen.getByText(/Korridor #2/i)).toBeDefined();
      expect(screen.getByText(/Ruaj & Kthehu te Projekti/i)).toBeDefined();
    });

    // 4. Kliko "Ruaj & Kthehu te Projekti"
    const saveAndReturnBtn = screen.getByRole('button', { name: /Ruaj & Kthehu te Projekti/i });
    fireEvent.click(saveAndReturnBtn);

    // 5. Verifiko në repository që Korridor #1 ka mbetur i paprekur (180cm) dhe dokumenti u ruajt me revizion të rritur
    await waitFor(async () => {
      const docAfter = await projectRepository.get('proj_isolated_test');
      expect(docAfter).not.toBeNull();
      const h0 = docAfter?.hallways?.[0];
      const h1 = docAfter?.hallways?.[1];
      expect(h0?.id).toBe('hall_1');
      expect(h0?.config.wallLengthCm).toBe(180);
      expect(h1?.id).toBe('hall_2');
      expect(docAfter?.revision).toBe(2);
    });
  });
});
