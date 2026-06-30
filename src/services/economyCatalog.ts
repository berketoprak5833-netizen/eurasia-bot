export interface EconomyIncomeSourceDefinition {
  readonly basePayout: number;
  readonly description: string;
  readonly key: string;
  readonly maxLevel: number;
  readonly name: string;
}

export interface EconomyShopItem {
  readonly category: string;
  readonly description: string;
  readonly key: string;
  readonly maxQuantity: number;
  readonly name: string;
  readonly price: number;
}

export const economyIncomeSources: readonly EconomyIncomeSourceDefinition[] = [
  {
    basePayout: 8_000,
    description: 'Main spawn or safezone. Low but stable income.',
    key: 'SPAWN',
    maxLevel: 5,
    name: 'Spawn',
  },
  {
    basePayout: 12_000,
    description: 'WeaponShop income from legal weapon sales.',
    key: 'WEAPON_SHOP',
    maxLevel: 5,
    name: 'WeaponShop',
  },
  {
    basePayout: 10_000,
    description: 'CarShop income from civilian vehicle sales.',
    key: 'CAR_SHOP',
    maxLevel: 5,
    name: 'CarShop',
  },
  {
    basePayout: 7_000,
    description: 'Fuel station income. Small but useful.',
    key: 'FUEL_STATION',
    maxLevel: 5,
    name: 'Fuel Station',
  },
  {
    basePayout: 15_000,
    description: 'Bank or tax office income.',
    key: 'BANK',
    maxLevel: 5,
    name: 'Bank',
  },
  {
    basePayout: 18_000,
    description: 'Factory or industrial zone income.',
    key: 'FACTORY',
    maxLevel: 5,
    name: 'Factory',
  },
  {
    basePayout: 16_000,
    description: 'Port income from trade and shipping.',
    key: 'PORT',
    maxLevel: 5,
    name: 'Port',
  },
  {
    basePayout: 17_000,
    description: 'Airport income from aviation and customs.',
    key: 'AIRPORT',
    maxLevel: 5,
    name: 'Airport',
  },
  {
    basePayout: 22_000,
    description: 'Oil field income. Strong but should be rare.',
    key: 'OIL_FIELD',
    maxLevel: 5,
    name: 'Oil Field',
  },
  {
    basePayout: 9_000,
    description: 'Training camp income from military services.',
    key: 'TRAINING_CAMP',
    maxLevel: 5,
    name: 'Training Camp',
  },
  {
    basePayout: 14_000,
    description: 'Technology center income from research and contracts.',
    key: 'TECH_CENTER',
    maxLevel: 5,
    name: 'Technology Center',
  },
];

export const economyShopItems: readonly EconomyShopItem[] = [
  {
    category: 'Army',
    description: 'Better uniforms for the army. Cheap starter upgrade.',
    key: 'BETTER_UNIFORMS',
    maxQuantity: 1,
    name: 'Better Uniforms',
    price: 40_000,
  },
  {
    category: 'Army',
    description: 'Better infantry weapons for soldiers.',
    key: 'BETTER_WEAPONS',
    maxQuantity: 1,
    name: 'Better Weapons',
    price: 90_000,
  },
  {
    category: 'Logistics',
    description: 'Improves transport and army movement.',
    key: 'LOGISTICS_HUB',
    maxQuantity: 2,
    name: 'Logistics Hub',
    price: 150_000,
  },
  {
    category: 'Air',
    description: 'Light helicopter for army bases and transport.',
    key: 'HELICOPTER',
    maxQuantity: 6,
    name: 'Helicopter',
    price: 180_000,
  },
  {
    category: 'Ground',
    description: 'Heavy armored ground vehicle.',
    key: 'TANK',
    maxQuantity: 8,
    name: 'Tank',
    price: 280_000,
  },
  {
    category: 'Defense',
    description: 'Protects against aircraft and missile pressure.',
    key: 'AIR_DEFENSE',
    maxQuantity: 4,
    name: 'Air Defense',
    price: 320_000,
  },
  {
    category: 'Base',
    description: 'Improved army base infrastructure.',
    key: 'ARMY_BASE_UPGRADE',
    maxQuantity: 3,
    name: 'Army Base Upgrade',
    price: 350_000,
  },
  {
    category: 'Air',
    description: 'High-end air power. Very expensive on purpose.',
    key: 'JET',
    maxQuantity: 3,
    name: 'Jet',
    price: 550_000,
  },
  {
    category: 'Defense',
    description: 'Advanced radar for airspace awareness.',
    key: 'RADAR_SYSTEM',
    maxQuantity: 3,
    name: 'Radar System',
    price: 160_000,
  },
  {
    category: 'Special',
    description: 'Drone unit for scouting and support.',
    key: 'DRONE_UNIT',
    maxQuantity: 5,
    name: 'Drone Unit',
    price: 130_000,
  },
  {
    category: 'Navy',
    description: 'Small navy patrol asset for countries with ports.',
    key: 'NAVAL_PATROL',
    maxQuantity: 4,
    name: 'Naval Patrol',
    price: 220_000,
  },
  {
    category: 'Defense',
    description: 'Cyber defense capability for modern conflicts.',
    key: 'CYBER_DEFENSE',
    maxQuantity: 2,
    name: 'Cyber Defense',
    price: 200_000,
  },
];

export function getIncomeSourceDefinition(
  sourceKey: string,
): EconomyIncomeSourceDefinition | undefined {
  return economyIncomeSources.find((source) => source.key === sourceKey);
}

export function getShopItem(itemKey: string): EconomyShopItem | undefined {
  return economyShopItems.find((item) => item.key === itemKey);
}

export function calculateSourcePayout(input: {
  readonly basePayout: number;
  readonly level: number;
  readonly multiplier: number;
}): number {
  const levelMultiplier = 1 + (Math.max(1, input.level) - 1) * 0.55;

  return Math.round(input.basePayout * levelMultiplier * input.multiplier);
}
