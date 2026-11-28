/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GenericHardwareId =
  | 'HW_STAY_LIFT_COMPACT'
  | 'HW_LIFT_BIFOLD_UPPER'
  | 'HW_ELEVATOR_PULLDOWN'
  | 'HW_ELECTRIC_DROP_RACK'
  | 'HW_SPICE_DROPDOWN'
  | 'HW_CORNER_MAGIC'
  | 'HW_CORNER_LAZY_SUSAN'
  | 'HW_LARDER_TRAYS_7'
  | 'HW_LARDER_CAROUSEL_360'
  | 'HW_TANDEM_DOOR_BASKETS'
  | 'HW_SLIDE_HEAVY_COFFEE'
  | 'HW_DRAWER_IN_DRAWER';

export interface GenericHardwareMeta {
  id: GenericHardwareId;
  name: string;
  spec: string;
  appliesTo: string;
  defaultUnitPriceEur: number;
}

export const GENERIC_HARDWARE_REGISTRY: Record<GenericHardwareId, GenericHardwareMeta> = {
  HW_STAY_LIFT_COMPACT: {
    id: 'HW_STAY_LIFT_COMPACT',
    name: 'Krah Ngritës Kompakt (Stay-Lift) + Push-to-Open',
    spec: 'Palë majtas/djathtas, hapje lart deri 90°',
    appliesTo: 'HiddenBacksplashNiche',
    defaultUnitPriceEur: 48,
  },
  HW_LIFT_BIFOLD_UPPER: {
    id: 'HW_LIFT_BIFOLD_UPPER',
    name: 'Mekanizëm Palosës Lart (Bi-Fold Lift)',
    spec: 'Krahë teleskopikë + mentesha qendrore, Soft-Close',
    appliesTo: 'BiFoldLiftWall',
    defaultUnitPriceEur: 95,
  },
  HW_ELEVATOR_PULLDOWN: {
    id: 'HW_ELEVATOR_PULLDOWN',
    name: 'Kosh Ashensor Zbritës (2 ose 3 kate)',
    spec: 'Krahë paralelë të balancuar, Soft-Return',
    appliesTo: 'UpperPullDownElevator',
    defaultUnitPriceEur: 145,
  },
  HW_ELECTRIC_DROP_RACK: {
    id: 'HW_ELECTRIC_DROP_RACK',
    name: 'Ashensor Elektrik Kabineti / Banaku + LED',
    spec: '24V DC, sensor me prekje, lëvizje vertikale',
    appliesTo: 'ElectricLiftWall / PopUpCountertop',
    defaultUnitPriceEur: 420,
  },
  HW_SPICE_DROPDOWN: {
    id: 'HW_SPICE_DROPDOWN',
    name: 'Raft Erëzash Nën-Kabinet (Drop-Down)',
    spec: 'Menteshë rrotulluese me amortizator gazi',
    appliesTo: 'UnderCabinetSpiceRack',
    defaultUnitPriceEur: 68,
  },
  HW_CORNER_MAGIC: {
    id: 'HW_CORNER_MAGIC',
    name: 'Mekanizëm Këndor i Lidhur (Magic Corner)',
    spec: '4 kosha me shina të lidhura, derë ≥ 400 mm',
    appliesTo: 'BaseBlindCorner',
    defaultUnitPriceEur: 260,
  },
  HW_CORNER_LAZY_SUSAN: {
    id: 'HW_CORNER_LAZY_SUSAN',
    name: 'Karusel Këndor 360° (Lazy Susan)',
    spec: 'Shtyllë qendrore + 2 tabaka rrethore',
    appliesTo: 'BaseCornerBiFold / Diagonal',
    defaultUnitPriceEur: 135,
  },
  HW_LARDER_TRAYS_7: {
    id: 'HW_LARDER_TRAYS_7',
    name: 'Sistem Kolone me 7 Tabaka Tërheqëse',
    spec: '7 palë binarë teleskopikë full-extension',
    appliesTo: 'TallPantryTrays (60–90 cm)',
    defaultUnitPriceEur: 310,
  },
  HW_LARDER_CAROUSEL_360: {
    id: 'HW_LARDER_CAROUSEL_360',
    name: 'Kolonë e Ngushtë Tërheqëse + Karusel 360°',
    spec: 'Binar i rëndë poshtë/lart + 4 kate + LED',
    appliesTo: 'NarrowPullOutLarder (30–40 cm)',
    defaultUnitPriceEur: 280,
  },
  HW_TANDEM_DOOR_BASKETS: {
    id: 'HW_TANDEM_DOOR_BASKETS',
    name: 'Sistem Tandem (Kosha në Derë + të Brendshëm)',
    spec: 'Kornizë dere 3-katëshe + 3 kosha të brendshëm',
    appliesTo: 'TallTandemPantry (80–100 cm)',
    defaultUnitPriceEur: 340,
  },
  HW_SLIDE_HEAVY_COFFEE: {
    id: 'HW_SLIDE_HEAVY_COFFEE',
    name: 'Binarë Anësorë Heavy-Duty për Tabaka Pajisjesh',
    spec: 'Kapacitet ≥ 45 kg, me bllokim hapjeje',
    appliesTo: 'PullOutCoffeeShelf',
    defaultUnitPriceEur: 75,
  },
  HW_DRAWER_IN_DRAWER: {
    id: 'HW_DRAWER_IN_DRAWER',
    name: 'Sistem Drawer-in-Drawer + Ndarës Pjatash',
    spec: 'Sirtar i brendshëm me kapëse/pegboard',
    appliesTo: 'DrawerPack (opsion)',
    defaultUnitPriceEur: 110,
  },
};

export function resolveHardwareDisplayName(
  id: GenericHardwareId,
  vendorSkuMap?: Record<string, string>
): string {
  const meta = GENERIC_HARDWARE_REGISTRY[id];
  const sku = vendorSkuMap?.[id]?.trim();
  return sku ? `${meta.name} [${sku}]` : meta.name;
}
