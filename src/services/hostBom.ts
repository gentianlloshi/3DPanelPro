import type { BomReport } from './bomCalculator';
export function parseHostBom(value: unknown): BomReport {
  const b=value as BomReport;
  const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
  if(!b || b.source!=='host-configuration' || b.generatorRevision!=='kitchen-scene-v2' ||
    !(['totalRunLengthCm','baseModulesCount','wallModulesCount','totalBoardAreaM2','totalWorktopAreaM2','totalEdgeBandingM'] as const).every(k=>finite(b[k])) ||
    !Array.isArray(b.cuttingList) || !Array.isArray(b.hardwareList) || !Array.isArray(b.appliancesList) ||
    !b.cuttingList.every(p=>p && typeof p.id==='string' && typeof p.moduleName==='string' && typeof p.partName==='string' &&
      typeof p.material==='string' && typeof p.edgeBanding2mm==='string' && typeof p.notes==='string' &&
      [p.thicknessMm,p.lengthMm,p.widthMm,p.quantity].every(n=>finite(n)&&n>0)) ||
    !b.hardwareList.every(h=>typeof h?.name==='string'&&typeof h.description==='string'&&typeof h.unit==='string'&&finite(h.quantity)))
    throw new Error('Hosti ktheu raport BOM të pavlefshëm.');
  if(!Array.isArray(b.sceneParts)||b.sceneParts.length>10000||!b.sceneParts.every(p=>p&&typeof p.name==='string'&&typeof p.moduleId==='string'&&
      typeof p.material==='string'&&[p.w,p.d,p.h].every(n=>finite(n)&&n>0)&&[p.x,p.y,p.z,p.rotation].every(Number.isFinite)&&
      ((p.vertices===null&&p.faces===null)||(Array.isArray(p.vertices)&&Array.isArray(p.faces)&&p.vertices.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&
      p.faces.every(f=>Array.isArray(f)&&f.length===3&&f.every(i=>Number.isInteger(i)&&i>=1&&i<=p.vertices!.length))))))throw new Error('Gjeometri e pavlefshme nga hosti.');
  return b;
}

