// Seed snapshot: the last known build (Ultimate Freyna, recorded 2026-12-02
// 08:37 EST). This is only a first-launch fallback so the app is not empty
// before the first live fetch. The live fetch on open replaces it. Anything
// not recorded here is null so the UI says "not recorded" instead of
// inventing it. Arche Tuning totals are not recorded for the seed because
// Freyna's node list was not captured; the count and Mutant Cell are.
export function seedSnapshot() {
  return {
    kind: 'snapshot',
    source: 'seed',
    fetchedAt: '2026-12-02T13:37:00.000Z',
    userName: 'Baelzebul#9370',
    platformType: 'Xbox',
    masteryRankLevel: 22,
    masteryRankExp: 94024,
    descendant: {
      name: 'Ultimate Freyna',
      level: 40,
      moduleCapacity: 93,
      moduleMaxCapacity: 93,
      // Raw base stats (Nexon descendant.json, Lv 40 Ultimate Freyna).
      // These were previously already-effective values (Max HP 3198, DEF
      // 19623, Skill Crit Rate 5.5, Skill Crit Damage -52); the hero now
      // computes effective stats from raw base + modules, so the seed
      // must hold raw values or the bonuses double-count.
      baseStats: [
        { name: 'Max HP', value: 1516 },
        { name: 'Max Shield', value: 671 },
        { name: 'Max MP', value: 187 },
        { name: 'DEF', value: 2083 },
        { name: 'Shield Recovery Out of Combat', value: 3.96 },
        { name: 'Shield Recovery In Combat', value: 3.3 },
        { name: 'Skill Critical Hit Rate', value: 15 },
        { name: 'Skill Critical Hit Damage', value: 130 },
      ],
      modules: [
        { slotId: 'Skill 1', name: 'Contagion', level: 11, socket: 'Rutile', type: null, tier: 'Tier4', rarity: 'Transcendent' },
        { slotId: 'Main', name: "Dominator's Resolution", level: null, socket: null, type: null, tier: 'Tier4', rarity: 'Transcendent' },
        { slotId: 'Main', name: 'Decimator', level: 6, socket: null, type: 'Arche Tech', tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Focus on Toxic', level: 11, socket: null, type: 'Battle', tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Tech Integration', level: 11, socket: null, type: 'Luck', tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Toxic Amplification', level: 11, socket: null, type: 'Strike', tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Skill Expansion', level: 11, socket: null, type: null, tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Safe Recovery', level: 4, socket: null, type: 'Medical', tier: 'Tier2', rarity: 'Rare' },
        { slotId: 'Main', name: 'Frugal Mindset', level: 6, socket: null, type: 'Resource', tier: 'Tier2', rarity: 'Rare' },
        { slotId: 'Main', name: 'Maximize Range', level: 10, socket: null, type: 'Range', tier: 'Tier3', rarity: 'Ultimate' },
        { slotId: 'Main', name: 'Focus on Tech', level: 10, socket: null, type: 'Attack', tier: 'Tier3', rarity: 'Ultimate' },
      ],
      triggerModule: null,
      transcendentModule: { name: 'Contagion', level: 11 },
      ancestorModule: { name: "Dominator's Resolution", level: null },
    },
    weapons: [
      {
        slotId: '1', name: 'Nightmare Launcher', type: 'Launcher', level: 100,
        rarity: 'Transcendent', isTranscendent: true,
        abilityName: 'Dreadful Dream',
        abilityDescription: 'Increases Toxic Skill Power Amplification Rate while holding a weapon. Toxic Skill hits inflict Purple Nightmare, and firearm hits on afflicted enemies deal additional damage.',
        moduleCapacity: 68, moduleMaxCapacity: 80,
        atkStats: [
          { name: 'Explosive ATK', value: 143523 },
          { name: 'Firearm Critical Hit Rate', value: 52 },
          { name: 'Firearm Critical Hit Damage', value: 158 },
          { name: 'Weak Point Damage', value: 100 },
        ],
        baseStats: [],
        modules: [
          { name: 'Toxic Circulation', level: 1, socket: null },
          { name: 'First-Class Marksman', level: 4, socket: null },
          { name: 'Toxic Conductor', level: 9, socket: null },
          { name: 'Toxic Enhancement', level: 6, socket: null },
          { name: 'Toxic Gunbarrel', level: 1, socket: null },
          { name: 'Rifling Reinforcement', level: 9, socket: null },
          { name: 'Multi-Trigger', level: 6, socket: null },
          { name: 'Multi-Piercing', level: 6, socket: null },
        ],
        quality: null, points: null, split: null,
      },
      {
        slotId: '2', name: 'Dogma 21', type: 'Beam Rifle', level: 100,
        rarity: 'Ultimate', isTranscendent: false,
        abilityName: null, abilityDescription: null,
        moduleCapacity: 33, moduleMaxCapacity: 50,
        atkStats: [
          { name: 'Firearm ATK', value: 24885 },
          { name: 'Firearm Critical Hit Rate', value: 1.02 },
          { name: 'Firearm Critical Hit Damage', value: 150 },
          { name: 'Weak Point Damage', value: 100 },
        ],
        baseStats: [],
        modules: [
          { name: 'Fire Rate UP', level: 1, socket: null },
          { name: 'Vibration Absorption', level: 1, socket: null },
          { name: 'Reload Insight', level: 1, socket: null },
          { name: 'Toxic Gunbarrel', level: 1, socket: null },
          { name: 'Rifling Reinforcement', level: 2, socket: null },
          { name: 'Electric Enhancement', level: 1, socket: null },
        ],
        quality: null, points: null, split: null,
      },
      {
        slotId: '3', name: 'Guardian R4', type: 'Launcher', level: 100,
        rarity: 'Ultimate', isTranscendent: false,
        abilityName: null, abilityDescription: null,
        moduleCapacity: 0, moduleMaxCapacity: 50,
        atkStats: [
          { name: 'Explosive ATK', value: 228410 },
          { name: 'Firearm Critical Hit Rate', value: 50 },
          { name: 'Firearm Critical Hit Damage', value: 200 },
          { name: 'Weak Point Damage', value: 110 },
        ],
        baseStats: [],
        modules: [],
        quality: null, points: null, split: null,
      },
    ],
    reactor: {
      name: 'Toxic Mechanics Reactor',
      level: 100,
      skillPower: 19290.3,
      coefficients: [
        { label: 'Toxic', value: 0.2 },
        { label: 'Tech', value: 0.2 },
      ],
      // NOTE: the live API reports reactor boost-ratio options with
      // operatorType 'Ratio' (additive percentage points), as in the
      // live Bunny reactor ("Fusion Skill Power Boost Ratio", 0.085,
      // 'Ratio'). The seed previously had 'Multiply' here; that was a
      // transcription error — 'Multiply' would scale the module-derived
      // ratio instead of adding to it.
      options: [
        { name: 'Tech Skill Power Boost Ratio', value: 0.07, op: 'Ratio' },
        { name: 'Toxic Skill Power Boost Ratio', value: 0.076, op: 'Ratio' },
      ],
    },
    externalComponents: [
      {
        slot: 'auxiliary-power', name: 'Moving Fortress Auxiliary Power', level: 100,
        baseStats: [{ name: 'DEF', value: 4683 }],
        subOptions: [
          { name: 'Max HP', value: 552, op: 'Add' },
          { name: 'Fire Resistance', value: 3129, op: 'Add' },
        ],
        cores: [
          { coreType: 'Recovery Augmentation', name: 'Max HP', value: 0.375, op: 'Multiply' },
          { coreType: 'Defense Augmentation', name: 'DEF', value: 7500, op: 'Add' },
        ],
        setName: 'Moving Fortress',
        setOptions: [{ setCount: 2, effect: 'DEF +25%' }],
      },
      {
        slot: 'sensor', name: 'Polar Night Sensor', level: 100,
        baseStats: [{ name: 'Max HP', value: 484 }],
        subOptions: [
          { name: 'Character EXP Gain', value: 0.162, op: 'Add' },
          { name: 'HP Recovery Modifier', value: 0.079, op: 'Add' },
        ],
        cores: [
          { coreType: 'Recovery Augmentation', name: 'Max HP', value: 0.375, op: 'Multiply' },
          { coreType: 'Defense Augmentation', name: 'DEF', value: 7500, op: 'Add' },
        ],
        setName: 'Polar Night',
        setOptions: [{ setCount: 2, effect: 'Chill Skill Power Boost Ratio +6.2%' }],
      },
      {
        slot: 'memory', name: 'Moving Fortress Memory', level: 100,
        baseStats: [{ name: 'DEF', value: 4683 }],
        subOptions: [
          { name: 'DEF', value: 4249, op: 'Add' },
          { name: 'Firearm Proficiency Gain Modifier', value: 0.191, op: 'Add' },
        ],
        cores: [
          { coreType: 'Recovery Augmentation', name: 'Max HP', value: 0.375, op: 'Multiply' },
          { coreType: 'Defense Augmentation', name: 'DEF', value: 7500, op: 'Add' },
        ],
        setName: 'Moving Fortress',
        setOptions: [{ setCount: 2, effect: 'DEF +25%' }],
      },
      {
        slot: 'processor', name: 'Polar Night Processor', level: 100,
        baseStats: [{ name: 'Max HP', value: 646 }],
        subOptions: [
          { name: 'Item Acquisition Distance Increase', value: 0.205, op: 'Add' },
          { name: 'Equipment Drop Rate Increase', value: 0.159, op: 'Add' },
        ],
        cores: [
          { coreType: 'Recovery Augmentation', name: 'Max HP', value: 0.375, op: 'Multiply' },
          { coreType: 'Defense Augmentation', name: 'DEF', value: 7500, op: 'Add' },
        ],
        setName: 'Polar Night',
        setOptions: [{ setCount: 2, effect: 'Chill Skill Power Boost Ratio +6.2%' }],
      },
    ],
    archeTuning: {
      boardId: null,
      activeNodeKeys: [],
      activeNodeCount: 39,
      mutantCell: 'Arche Concentration',
      totals: null,
      unmatchedNodeCount: 0,
    },
    notes: 'Seeded from the last known build. The live fetch on open replaces this.',
  };
}
