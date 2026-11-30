/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type AiRenderStylePreset =
  | 'project_materials'
  | 'italian_luxury'
  | 'warm_walnut_contrast'
  | 'japandi_minimalist'
  | 'smoked_oak_brass'
  | 'sage_terrazzo'
  | 'obsidian_fluted_walnut'
  | 'mediterranean_travertine'
  | 'industrial_microcement'
  | 'calacatta_gloss_white'
  | 'nordic_ash_blue'
  | 'terracotta_clay_oak';

export interface AiPromptInput {
  vertical: 'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor';
  config: unknown;
  camera?: THREE.Camera;
  controls?: OrbitControls;
  doorsOpen?: boolean;
  customStyle?: AiRenderStylePreset;
  staged?: boolean;
}

export interface CameraPerspectiveInfo {
  isOblique: boolean;
  azimuthDeg: number;
  elevationDeg: number;
  fovDeg: number;
  focalLengthMm: number;
  directive: string;
}

function getCameraFovDeg(camera?: THREE.Camera): number {
  const rawFov =
    camera && 'fov' in camera && typeof (camera as { fov?: unknown }).fov === 'number'
      ? (camera as { fov: number }).fov
      : 45;
  return Math.max(20, Math.min(85, Math.round(rawFov)));
}

function fovToLensMm(fovDeg: number): number {
  const halfRad = (fovDeg * Math.PI) / 360;
  return Math.round(18 / Math.max(0.05, Math.tan(halfRad)));
}

/**
 * Llogarit këndin e shikimit (azimuth & elevation), FOV dhe gjatësinë fokale
 * dhe kthen direktivën e rreptë për kyçjen e perspektivës në modelet e imazheve AI.
 */
export function calculateCameraPerspective(
  camera?: THREE.Camera,
  controls?: OrbitControls
): CameraPerspectiveInfo {
  const fovDeg = getCameraFovDeg(camera);
  const focalLengthMm = fovToLensMm(fovDeg);

  if (!camera) {
    return {
      isOblique: true,
      azimuthDeg: 35,
      elevationDeg: 15,
      fovDeg,
      focalLengthMm,
      directive:
        `CRITICAL CAMERA LOCK: Strictly lock the exact three-quarter oblique perspective vanishing points, camera angle, ` +
        `and ${fovDeg}° vertical FOV (~${focalLengthMm}mm lens compression). Do NOT flatten or rotate the camera into a straight-on front view — the outer receding side panel must remain clearly visible in depth.`,
    };
  }

  const targetX = controls ? controls.target.x : 0;
  const targetY = controls ? controls.target.y : 0;
  const targetZ = controls ? controls.target.z : 0;

  const dx = camera.position.x - targetX;
  const dy = camera.position.y - targetY;
  const dz = camera.position.z - targetZ;

  const distanceH = Math.hypot(dx, dz);
  const azimuthDeg = Math.round(Math.abs((Math.atan2(dx, dz) * 180) / Math.PI));
  const elevationDeg = Math.round((Math.atan2(dy, Math.max(1, distanceH)) * 180) / Math.PI);
  const isOblique = azimuthDeg > 12;

  let directive: string;
  if (isOblique) {
    const side = dx >= 0 ? 'right' : 'left';
    directive =
      `CRITICAL CAMERA LOCK: Strictly lock the exact three-quarter oblique perspective vanishing points and camera angle ` +
      `(${azimuthDeg}° angle from the ${side}, ~${elevationDeg}° eye-level elevation, ${fovDeg}° FOV / ~${focalLengthMm}mm architectural lens). ` +
      `Do NOT flatten or rotate the camera into a straight-on front view — the outer receding side panel must remain clearly visible in depth.`;
  } else {
    directive =
      `CRITICAL CAMERA LOCK: Maintain the strict one-point front elevation perspective (direct frontal view, ~${elevationDeg}° elevation, ${fovDeg}° FOV / ~${focalLengthMm}mm architectural lens). ` +
      `Keep parallel vertical and horizontal architectural lines with zero angular keystoning.`;
  }

  return { isOblique, azimuthDeg, elevationDeg, fovDeg, focalLengthMm, directive };
}

/**
 * Përkthen materialet e brendshme të projektit në përshkrime të pasura fotorealiste.
 */
function describeProjectMaterial(matKey?: string): string {
  if (!matKey) return 'refined architectural matte lacquer with smooth micro-texture';
  const k = matKey.toLowerCase();
  if (k.includes('oak') || k.includes('lis')) return 'natural quarter-sawn European light oak with tactile matte grain';
  if (k.includes('walnut') || k.includes('arre') || k.includes('arrë')) return 'warm American canaletto walnut with elegant continuous cathedrals';
  if (k.includes('anthracite') || k.includes('antracit')) return 'ultra-matte anti-fingerprint anthracite Fenix surface';
  if (k.includes('white') || k.includes('bardhe') || k.includes('bardhë')) return 'pure warm white satin architectural lacquer';
  if (k.includes('beige') || k.includes('cashmere') || k.includes('kashmir')) return 'warm cashmere greige velvet-matte lacquer';
  if (k.includes('concrete') || k.includes('beton')) return 'tactile micro-cement concrete with subtle industrial texture';
  if (k.includes('marble') || k.includes('mermer') || k.includes('calacatta')) return 'honed Calacatta gold marble with soft dramatic grey and gold veining';
  return `${matKey} refined architectural cabinetry finish`;
}

/**
 * Ndërton përshkrimin e paletës sipas stilit të zgjedhur.
 */
export function getStylePaletteDescription(
  style: AiRenderStylePreset,
  config?: unknown
): string {
  const cfg = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>;
  const globalMat = (cfg.globalMaterial ?? cfg.material) as string | undefined;

  switch (style) {
    case 'italian_luxury':
      return (
        'PALETTE & FINISHES: Italian Modern Luxury — Ultra-matte cashmere greige cabinet lacquer, ' +
        'brushed champagne bronze metal handles and edge profiles, warm canaletto walnut interior carcass, ' +
        'and integrated warm diffused 3000K LED linear accent lights.'
      );
    case 'warm_walnut_contrast':
      return (
        'PALETTE & FINISHES: Warm Architectural Contrast — Rich natural American canaletto walnut wood veneer ' +
        'with organic continuous grain, paired with contrasting matte anthracite Fenix panels, ' +
        'dark gunmetal hardware, and concealed warm under-cabinet cove lighting.'
      );
    case 'japandi_minimalist':
      return (
        'PALETTE & FINISHES: Japandi Minimalist Serenity — Bleached European white oak cabinetry with subtle organic grain, ' +
        'seamless handleless J-pull/bevel reveals, warm lime-washed plaster walls, and brushed light brass discreet accents.'
      );
    case 'smoked_oak_brass':
      return (
        'PALETTE & FINISHES: Smoked Oak & Brushed Brass — Deep kiln-smoked European oak wood veneer with rich espresso undertones, ' +
        'paired with hand-brushed satin architectural brass profiles, Pietra Grey honed marble worktops, and moody 2700K gallery spotlights.'
      );
    case 'sage_terrazzo':
      return (
        'PALETTE & FINISHES: Sage Green & Venetian Terrazzo — Soft botanical matte sage green lacquer cabinetry with chamfered reveals, ' +
        'honed cream Venetian terrazzo stone slab with natural quartz and marble aggregate, warm ash wood interiors, and satin nickel hardware.'
      );
    case 'obsidian_fluted_walnut':
      return (
        'PALETTE & FINISHES: Obsidian Matte & Fluted Walnut — Ultra-dark obsidian black matte lacquer panels contrasted with tactile CNC vertical fluted dark walnut fronts, ' +
        'smoked bronze tinted display glass, Nero Marquina stone surfaces, and dramatic recessed 3000K LED grazing illumination.'
      );
    case 'mediterranean_travertine':
      return (
        'PALETTE & FINISHES: Mediterranean Travertine & Sand — Natural unfilled ivory Roman travertine stone surfaces with organic porous grain, ' +
        'warm sand-toned matte lacquer millwork, sun-bleached chestnut veneer accents, and warm plaster wall textures.'
      );
    case 'industrial_microcement':
      return (
        'PALETTE & FINISHES: Architectural Microcement & Steel — Hand-troweled concrete grey architectural microcement surfaces, ' +
        'raw matte blackened steel edge trim, reclaimed natural rustic oak inserts, and industrial dark graphite Gola channels.'
      );
    case 'calacatta_gloss_white':
      return (
        'PALETTE & FINISHES: Pure White Gloss & Calacatta Gold — High-reflection architectural mirror-satin warm white lacquer cabinetry, ' +
        'dramatic bookmatched Calacatta Gold Italian marble countertops and backsplash, polished chrome accents, and bright crisp studio daylight.'
      );
    case 'nordic_ash_blue':
      return (
        'PALETTE & FINISHES: Nordic Ash & Midnight Slate Blue — Deep dusty midnight fjord blue velvet-matte cabinet fronts paired with pale natural Nordic ash wood interior boxes, ' +
        'matte white porcelain solid surfaces, and minimalist matte black linear hardware.'
      );
    case 'terracotta_clay_oak':
      return (
        'PALETTE & FINISHES: Terracotta Clay & Natural White Oak — Earthy baked terracotta clay matte lacquer accents combined with warm natural quarter-sawn European white oak cabinetry, ' +
        'warm honed limestone worktop, brushed copper details, and golden afternoon sunbeams.'
      );
    case 'project_materials':
    default: {
      const primaryDesc = describeProjectMaterial(globalMat);
      const worktopDesc = cfg.worktopMaterial ? describeProjectMaterial(String(cfg.worktopMaterial)) : 'honed architectural stone worktop';
      return (
        `PALETTE & FINISHES: Custom Project Specification — Primary facade finished in ${primaryDesc}, ` +
        `countertops and feature surfaces in ${worktopDesc}, complemented by precision hardware and integrated interior LED strip channels.`
      );
    }
  }
}

/**
 * Përshkrimi gjeometrik i konfigurimit të Dollapit.
 */
function describeWardrobeGeometry(cfg: Record<string, unknown>, doorsOpen: boolean): string {
  const modules = Array.isArray(cfg.modules) ? cfg.modules : [];
  const moduleCount = modules.length || 3;
  const widthCm = typeof cfg.wallLengthCm === 'number' ? cfg.wallLengthCm : moduleCount * 80;
  const heightCm = typeof cfg.roomHeightCm === 'number' ? cfg.roomHeightCm : 240;
  const doorSystem = String(cfg.globalDoorSystem ?? 'Hinged');
  const handleType = String(cfg.globalHandle ?? 'LongVerticalBar');

  if (doorsOpen) {
    return (
      `FURNITURE GEOMETRY & STATE: Modern built-in wardrobe (${widthCm} cm wide × ${heightCm} cm high, ${moduleCount} modular sections, ${doorSystem} system). ` +
      `ALL WARDROBE DOORS ARE FULLY OPEN (90° swing), proudly revealing the complete illuminated custom interior: ` +
      `full-height hanging zones with illuminated metal wardrobe rods, upper luggage storage compartments, multiple adjustable shelves, ` +
      `and a central chest of 4 internal drawers with soft-close reveals. Recessed 3000K LED vertical channels illuminate each interior bay.`
    );
  }

  return (
    `FURNITURE GEOMETRY & STATE: Modern floor-to-ceiling custom wardrobe (${widthCm} cm wide × ${heightCm} cm high, ${moduleCount} symmetrical modular sections). ` +
    `All doors are completely closed, presenting monolithic architectural vertical panels with crisp 2mm shadow reveals between doors. ` +
    `Equipped with elegant ${handleType} handles mounted cleanly, grounded on an integrated recessed plinth base.`
  );
}

/**
 * Përshkrimi gjeometrik i konfigurimit të Kuzhinës.
 */
function describeKitchenGeometry(cfg: Record<string, unknown>, doorsOpen: boolean): string {
  const shape = String(cfg.layoutShape ?? 'Straight');
  const handle = String(cfg.globalHandle ?? 'GolaProfile');
  const worktop = String(cfg.worktopMaterial ?? 'CalacattaMarble');
  const backsplash = String(cfg.backsplashMaterial ?? 'MatchingWorktop');

  const baseDesc =
    `FURNITURE GEOMETRY & STATE: Custom modular kitchen layout in a refined ${shape} configuration. ` +
    `Features a continuous seamlessly fabricated ${describeProjectMaterial(worktop)} worktop with a matching ${describeProjectMaterial(backsplash)} backsplash. ` +
    `Includes base cabinetry, integrated cooktop with induction hob, undermount sink with minimalist gooseneck faucet, ` +
    `tall appliance housing tower for oven and built-in refrigerator, and upper wall cabinets. ` +
    (handle === 'GolaProfile' ? 'Features continuous seamless horizontal and vertical aluminum Gola recessed profiles.' : `Features contemporary ${handle} handles.`);

  if (doorsOpen) {
    return (
      `${baseDesc} Several lower deep pan drawers are smoothly pulled out in soft-close staggered extension, ` +
      `and two upper bifold/lift-up cabinet doors are opened upwards, showcasing organized internal dividers and warm interior downlighting.`
    );
  }

  return `${baseDesc} All cabinet fronts and drawers are cleanly closed with perfectly aligned architectural 2mm shadow gaps.`;
}

/**
 * Përshkrimi gjeometrik i Mobiljes TV.
 */
function describeTvFurnitureGeometry(cfg: Record<string, unknown>, doorsOpen: boolean): string {
  const widthCm = typeof cfg.widthCm === 'number' ? cfg.widthCm : 280;
  const heightCm = typeof cfg.heightCm === 'number' ? cfg.heightCm : 220;
  const tvSize = typeof cfg.tvScreenSizeInch === 'number' ? cfg.tvScreenSizeInch : 65;
  const hasSlats = cfg.hasAcousticSlats !== false;
  const hasUpper = cfg.hasUpperCabinets !== false;

  const slatsDesc = hasSlats
    ? 'The backdrop features a full-height precision acoustic wall clad in vertical real-wood fluted slats with dark acoustic felt backing. '
    : '';
  const upperDesc = hasUpper
    ? 'Above the television is a horizontal run of minimalist upper cabinets and a tinted glass vitrine display cabinet with warm integrated LED shelf lighting. '
    : '';

  const baseDesc =
    `FURNITURE GEOMETRY & STATE: High-end custom architectural TV media wall console (${widthCm} cm wide × ${heightCm} cm high). ` +
    `A low-profile floating / plinth media lowboard unit spans the base. ` +
    `${slatsDesc}A flush wall-mounted ${tvSize}" OLED TV is centered on the wall with soft ambient backlighting (cove bias light). ` +
    `${upperDesc}`;

  if (doorsOpen) {
    return (
      `${baseDesc} The lowboard central drawers and drop-down acoustic flap doors are slightly open, revealing cable-managed media component compartments.`
    );
  }

  return `${baseDesc} All cabinetry fronts are closed with razor-sharp 2mm shadow reveals.`;
}

/**
 * Përshkrimi gjeometrik i Garderobës së Korridorit.
 */
function describeHallwayGeometry(cfg: Record<string, unknown>, doorsOpen: boolean): string {
  const widthCm = typeof cfg.wallLengthCm === 'number' ? cfg.wallLengthCm : 240;
  const heightCm = typeof cfg.roomHeightCm === 'number' ? cfg.roomHeightCm : 240;

  const baseDesc =
    `FURNITURE GEOMETRY & STATE: Custom entryway hallway joinery system (${widthCm} cm wide × ${heightCm} cm high). ` +
    `Combines a comfortable upholstered entryway seat bench, decorative vertical slatted wooden coat rack panel with brushed metal hooks, ` +
    `a tall full-length illuminated LED mirror panel, a lower ventilated shoe cabinet, and a tall enclosed coat wardrobe.`;

  if (doorsOpen) {
    return (
      `${baseDesc} The tall wardrobe door is swung open 90° displaying organized coat hangers, and the lower shoe drawers are open showing shoe storage racks.`
    );
  }

  return `${baseDesc} All cabinet fronts are closed with flush seams and precision modern hardware.`;
}

/**
 * Përshkrimi gjeometrik i Dyer me Xhep (Linkage Pocket Doors).
 */
function describeLinkageDoorGeometry(cfg: Record<string, unknown>, doorsOpen: boolean): string {
  const clearW = typeof cfg.L_clear === 'number' ? cfg.L_clear : 2400;
  const openH = typeof cfg.H_opening === 'number' ? cfg.H_opening : 2700;
  const isPocket = cfg.isPocketMode !== false;

  const pocketDesc = isPocket
    ? 'sliding into a concealed wooden pocket casing with an optional pivot-and-slide flush wooden cover door'
    : 'sliding along an overhead architectural ceiling track';

  if (doorsOpen) {
    return (
      `FURNITURE GEOMETRY & STATE: High-end architectural synchronized telescopic sliding pocket door partition (${clearW} mm span × ${openH} mm ceiling height). ` +
      `Features slimline black anodized aluminum frames (20mm face) glazed with 8mm tempered fluted / smoked glass. ` +
      `THE DOORS ARE SLID OPEN (telescoped 75% into the wall pocket), creating a seamless open-concept opening between living areas, ` +
      `with the recessed top ceiling track flush with the plasterwork.`
    );
  }

  return (
    `FURNITURE GEOMETRY & STATE: High-end architectural synchronized telescopic sliding pocket door partition (${clearW} mm span × ${openH} mm ceiling height). ` +
    `Features slimline black anodized aluminum frames (20mm face) glazed with 8mm tempered smoked acoustic glass, ` +
    `flush minimalist integrated pull handles, and a completely trackless floor threshold with concealed ceiling guide. ` +
    `The doors are closed, separating the rooms with sophisticated transparency and architectural privacy.`
  );
}

/**
 * Udhëzimet e staging-ut të brendshëm sipas modulit.
 */
function getStagingDescription(vertical: AiPromptInput['vertical'], doorsOpen: boolean): string {
  if (!doorsOpen) {
    return (
      'INTERIOR STAGING: Minimalist high-end architectural scene — uncluttered surface, subtle artistic sculptural ceramic vessel, ' +
      'warm organic ambient surroundings, zero visual clutter.'
    );
  }

  switch (vertical) {
    case 'wardrobe':
      return (
        'INTERIOR STAGING: Curated luxury boutique wardrobe styling — neatly organized monochromatic linen and tailored shirts on dark wooden and brass hangers, ' +
        'cashmere sweaters neatly folded on shelves, organized leather belts and accessories in drawer trays, boutique hotel level organization.'
      );
    case 'kitchen':
      return (
        'INTERIOR STAGING: Refined culinary staging — handcrafted artisan ceramic plates in open drawers, a sculptural end-grain walnut cutting board, ' +
        'a minimalist ceramic cruet bottle, and a small potted rosemary herb plant with natural morning dew.'
      );
    case 'tvFurniture':
      return (
        'INTERIOR STAGING: Contemporary gallery styling — two thick hardcover architectural monograph books stacked neatly, a matte beige stoneware bowl, ' +
        'and discreet minimal cable management.'
      );
    case 'hallway':
      return (
        'INTERIOR STAGING: Elegant entryway styling — a tailored wool coat hanging from one hook, an artisanal leather handbag resting on the bouclé cushion, ' +
        'and designer house slippers placed neatly below.'
      );
    case 'linkageDoor':
      return (
        'INTERIOR STAGING: Through the opening and fluted glass, glimpse a softly lit Scandinavian dining room with a curved oak dining table and sculptural paper pendant lamp.'
      );
  }
}

/**
 * Përcakton kontekstin arkitekturor të dhomës.
 */
function getRoomContext(vertical: AiPromptInput['vertical']): string {
  switch (vertical) {
    case 'wardrobe':
      return 'ROOM ENVIRONMENT: Sophisticated contemporary master bedroom suite with natural herringbone European oak parquet flooring, warm neutral lime-wash walls, and floor-to-ceiling sheer linen curtains with soft diffused morning light.';
    case 'kitchen':
      return 'ROOM ENVIRONMENT: Open-concept luxury penthouse kitchen and dining space with large floor-to-ceiling windows, soft daylight reflections, honed micro-cement flooring, and warm minimalist architectural detailing.';
    case 'tvFurniture':
      return 'ROOM ENVIRONMENT: Modern high-end living room with an open lounge floor plan, wide plank light oak flooring, natural sunlight grazing the wall texture from the side, and a soft warm atmosphere.';
    case 'hallway':
      return 'ROOM ENVIRONMENT: Welcoming contemporary residential foyer and entryway with terrazzo tile flooring, recessed plaster perimeter lighting, and architectural shadow gap baseboards.';
    case 'linkageDoor':
      return 'ROOM ENVIRONMENT: Seamless architectural transition between living and dining areas in a luxury contemporary residence, with continuous floor material across the threshold.';
  }
}

/**
 * Funksioni kryesor deterministik që gjeneron prompt-in e plotë fotorealist për AI.
 */
export function buildAiRenderPrompt(input: AiPromptInput): string {
  const {
    vertical,
    config,
    camera,
    controls,
    doorsOpen = false,
    customStyle = 'project_materials',
    staged = true,
  } = input;

  const cfg = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>;

  // 1. Perspective & Camera Lock
  const cameraInfo = calculateCameraPerspective(camera, controls);

  // 2. Geometry & State
  let geomDescription: string;
  switch (vertical) {
    case 'wardrobe':
      geomDescription = describeWardrobeGeometry(cfg, doorsOpen);
      break;
    case 'kitchen':
      geomDescription = describeKitchenGeometry(cfg, doorsOpen);
      break;
    case 'tvFurniture':
      geomDescription = describeTvFurnitureGeometry(cfg, doorsOpen);
      break;
    case 'hallway':
      geomDescription = describeHallwayGeometry(cfg, doorsOpen);
      break;
    case 'linkageDoor':
      geomDescription = describeLinkageDoorGeometry(cfg, doorsOpen);
      break;
  }

  // 3. Materials Palette
  const paletteDescription = getStylePaletteDescription(customStyle, config);

  // 4. Room Environment
  const roomDescription = getRoomContext(vertical);

  // 5. Staging
  const stagingDescription = staged ? getStagingDescription(vertical, doorsOpen) : '';

  // 6. Wireframe Removal & Quality Directives
  const cleanRenderDirective =
    'CRITICAL CLEAN RENDERING: Erase and eliminate all CAD wireframe outlines, green/black polygon lines, and UI artifacts from the input reference. ' +
    'Convert all panel edges into ultra-realistic 2mm shadow gap reveals (fuga) with natural contact ambient occlusion shadows and soft corner radii.';

  const qualityTail =
    'RENDERING QUALITY: Photorealistic architectural interior visualization, 8k resolution, masterclass V-Ray / Corona / Unreal Engine 5 rendering, ' +
    'physically based rendering (PBR) materials, balanced natural daylight with warm 3000K interior accent lighting, crisp tactile surface micro-textures, ' +
    `~${cameraInfo.focalLengthMm}mm architectural lens (${cameraInfo.fovDeg}° FOV), cinematic composition.`;

  // Build the complete prompt cleanly with section blocks
  const sections = [
    `Masterpiece architectural photograph of a custom ${vertical} millwork installation.`,
    cameraInfo.directive,
    geomDescription,
    paletteDescription,
    roomDescription,
    cleanRenderDirective,
  ];

  if (stagingDescription) {
    sections.push(stagingDescription);
  }

  sections.push(qualityTail);

  return sections.join('\n\n');
}
