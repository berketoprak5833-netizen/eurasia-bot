# Country Economy

The economy is country-based, not member-based. Each country server has one treasury, income
sources based on in-game assets, scheduled payouts, inventory, and transaction history.

## Setup Order

1. Mark your two control servers:

```text
/management set enabled:true
```

2. Set each country server profile:

```text
/countries set country_code:TR country_name:Turkey display_name:EurAsia Turkey
```

3. Add the in-game income sources the country actually owns:

```text
/economy source_set source:WeaponShop level:1
/economy source_set source:CarShop level:1
/economy source_set source:Spawn level:1
```

4. Check the country treasury:

```text
/economy profile
/economy sources
```

## Payout Balance

Payouts default to every 4 days. You can set 3 or 4 days:

```text
/economy interval days:3
```

Income is calculated from each active source:

```text
base payout * level multiplier * custom multiplier
```

Level scaling is intentionally moderate:

```text
Level 1 = 100%
Level 2 = 155%
Level 3 = 210%
Level 4 = 265%
Level 5 = 320%
```

This keeps a country with Spawn, WeaponShop, and CarShop useful, but not instantly rich.

## Military Shop

Countries can buy assets with treasury money:

```text
/economy shop
/economy buy item:Helicopter quantity:1
/economy inventory
```

Current balance design:

```text
Better Uniforms: 40,000
Better Weapons: 90,000
Drone Unit: 130,000
Logistics Hub: 150,000
Radar System: 160,000
Helicopter: 180,000
Naval Patrol: 220,000
Tank: 280,000
Air Defense: 320,000
Army Base Upgrade: 350,000
Jet: 550,000
```

The strongest items have ownership caps so one country cannot stack unlimited jets or air defense.

## Management Servers

If you run economy commands from a management server, use the country server ID:

```text
/economy profile country_server:123456789012345678
/economy source_set country_server:123456789012345678 source:Oil Field level:2
```

Country admins can manage their own server directly. Global admins can force payouts and manually
adjust balances.
