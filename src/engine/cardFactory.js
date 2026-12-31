import { SPORTS, SPORT_LIST } from '../data/sportsConfig.js';

const FIRST_NAMES = [
  'Jax', 'Colt', 'Trey', 'Dante', 'zane', 'Marcus', 'Leo', 'Vince', 'Brody', 'Malik',
  'Rocco', 'flash', 'Ace', 'duke', 'Gunnar', 'Kobe', 'niko', 'buster', 'Ty', 'Vlad',
  'Kenji', 'Mateo', 'logan', 'cannon', 'brick', 'sonny', 'rex', 'cody', 'dash', 'mitch'
].map((s) => s.charAt(0).toUpperCase() + s.slice(1));

const LAST_NAMES = [
  'Steele', 'Vance', 'thunder', 'Blaze', 'Hawkins', 'Mercer', 'Callahan', 'Frost',
  'Crusher', 'Sterling', 'Montoya', 'Kowalski', 'Lawson', 'Maverick', 'Sato', 'hendrix',
  'ramirez', 'OConnor', 'Lindqvist', 'Bouchard', 'DeLuca', 'banks', ' Wheeler', 'stone'
].map((s) => s.trim().charAt(0).toUpperCase() + s.trim().slice(1));

const SKIN_TONES = ['#f5cfa0', '#f1c27d', '#d9a16c', '#c68642', '#8d5524', '#5c3317'];
const HAIR_COLORS = ['#151515', '#3b2818', '#6b4423', '#b8860b', '#8b2500', '#4a4a4a'];
const ACCESSORIES_BY_SPORT = {
  football: ['eyeblack', 'visor', 'beard', 'bandana', 'none'],
  basketball: ['headband', 'beard', 'bald', 'stache', 'none'],
  hockey: ['visor', 'tinted', 'mullet', 'beard', 'none'],
  baseball: ['cap', 'backcap', 'eyeblack', 'stache', 'beard']
};

export const TIER_META = {
  bronze: { label: 'Bronze', minOvr: 57, maxOvr: 65, contractLen: 5, maxResigns: 2, boostCap: 5, sellCoins: 90 },
  silver: { label: 'Silver', minOvr: 66, maxOvr: 74, contractLen: 6, maxResigns: 3, boostCap: 6, sellCoins: 220 },
  gold: { label: 'Gold', minOvr: 75, maxOvr: 84, contractLen: 7, maxResigns: 4, boostCap: 7, sellCoins: 550 },
  allstar: { label: 'All-Star', minOvr: 85, maxOvr: 92, contractLen: 8, maxResigns: 5, boostCap: 8, sellCoins: 1300 },
  legend: { label: 'HOF Legend', minOvr: 95, maxOvr: 99, contractLen: 10, maxResigns: 6, boostCap: 6, sellCoins: 3200 }
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function uid(prefix = 'card') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function computeCardOvr(card) {
  const baseAvg = Math.round((card.stats[0] + card.stats[1] + card.stats[2]) / 3);
  return Math.min(99, baseAvg + (card.vetBonus || 0));
}

export function generatePlayerCard(sportId, tier = 'silver', forcedPos = null, ownedLegendNames = new Set()) {
  const sport = SPORTS[sportId];
  const meta = TIER_META[tier] || TIER_META.silver;

  if (tier === 'legend') {
    const pool = sport.legends.filter((l) => !ownedLegendNames.has(l.name));
    const chosen = pool.length > 0 ? pick(pool) : pick(sport.legends);
    const card = {
      id: uid('plr'),
      sportId,
      tier: 'legend',
      isLegend: true,
      name: chosen.name,
      jersey: chosen.num,
      pos: chosen.pos,
      stats: [...chosen.stats],
      vibe: chosen.vibe,
      look: { ...chosen.look },
      gamesLeft: meta.contractLen,
      contractLen: meta.contractLen,
      resignsLeft: meta.maxResigns,
      maxResigns: meta.maxResigns,
      boostApplied: 0,
      boostCap: meta.boostCap,
      vetBonus: 0,
      careerGames: 0,
      careerHighlights: 0
    };
    card.ovr = chosen.ovr;
    return card;
  }

  const pos = forcedPos || pick(sport.positions);
  const targetOvr = randInt(meta.minOvr, meta.maxOvr);
  const s1 = Math.min(98, Math.max(45, targetOvr + randInt(-5, 6)));
  const s2 = Math.min(98, Math.max(45, targetOvr + randInt(-5, 6)));
  const s3 = Math.min(98, Math.max(45, targetOvr * 3 - s1 - s2));

  const accPool = pos === 'G' ? ['mask'] : ACCESSORIES_BY_SPORT[sportId];

  const card = {
    id: uid('plr'),
    sportId,
    tier,
    isLegend: false,
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    jersey: randInt(1, 98),
    pos,
    stats: [s1, s2, s3],
    vibe: `${meta.label} ${sport.posNames[pos]}`,
    look: {
      skin: pick(SKIN_TONES),
      hair: pick(HAIR_COLORS),
      acc: pick(accPool)
    },
    gamesLeft: meta.contractLen,
    contractLen: meta.contractLen,
    resignsLeft: meta.maxResigns,
    maxResigns: meta.maxResigns,
    boostApplied: 0,
    boostCap: meta.boostCap,
    vetBonus: 0,
    careerGames: 0,
    careerHighlights: 0
  };
  card.ovr = computeCardOvr(card);
  return card;
}

function rollWeightedTier(weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [tier, w] of entries) {
    r -= w;
    if (r <= 0) return tier;
  }
  return 'silver';
}

export function openPack(packDef, sportChoice, currentSave) {
  const ownedLegends = new Set();
  for (const sp of SPORT_LIST) {
    for (const p of currentSave.franchises[sp.id].roster) {
      if (p.isLegend) ownedLegends.add(p.name);
    }
  }

  const pickSport = () => (sportChoice === 'all' ? pick(SPORT_LIST).id : sportChoice);
  const pulledCards = [];

  const playerCount = packDef.cardCount >= 5 ? 3 : 2;

  for (let i = 0; i < playerCount; i++) {
    const sId = pickSport();
    let tier = rollWeightedTier(packDef.weights);
    if (i === 0 && packDef.guaranteedLegend) tier = 'legend';
    else if (i === 0 && packDef.id === 'premium' && (tier === 'gold' || tier === 'silver')) tier = 'allstar';
    else if (i === 0 && packDef.id === 'gold' && tier === 'silver') tier = 'gold';

    const plr = generatePlayerCard(sId, tier, null, ownedLegends);
    if (plr.isLegend) ownedLegends.add(plr.name);
    pulledCards.push({ kind: 'player', card: plr });
  }

  // Add 1 Clutch Card
  const impSport = pickSport();
  const impDef = pick(SPORTS[impSport].impacts);
  pulledCards.push({
    kind: 'impact',
    sportId: impSport,
    impact: { ...impDef, instanceId: uid('imp') }
  });

  // Remaining slots: Contract & Stat Boost Consumables!
  while (pulledCards.length < packDef.cardCount) {
    if (Math.random() < 0.52) {
      const qty = packDef.id === 'mythic' || packDef.id === 'premium' ? 2 : 1;
      pulledCards.push({
        kind: 'contract',
        qty,
        title: `+${qty} Pro Contract Extension${qty > 1 ? 's' : ''}`,
        tier: qty > 1 ? 'gold' : 'silver'
      });
    } else {
      const pts = packDef.id === 'mythic' || packDef.id === 'premium' ? 2 : 1;
      pulledCards.push({
        kind: 'boost',
        qty: pts,
        title: `+${pts} Skill Training Boost${pts > 1 ? 's' : ''}`,
        tier: pts > 1 ? 'gold' : 'silver'
      });
    }
  }

  return pulledCards;
}

export function calculateTeamOvr(franchise) {
  const sport = SPORTS[franchise.sportId];
  let sum = 0;
  for (const pos of sport.positions) {
    const plr = franchise.roster.find((c) => c.id === franchise.lineup[pos]);
    if (!plr) sum += 52;
    else if (plr.gamesLeft <= 0) sum += Math.max(50, plr.ovr - 18); // Expired contract penalty!
    else sum += plr.ovr;
  }
  return Math.round(sum / sport.positions.length);
}

export function createDailyBowlLeague(sportId, userTeamName, userOvr) {
  const sport = SPORTS[sportId];
  const teams = [
    {
      id: 'user',
      name: userTeamName,
      isUser: true,
      ovr: userOvr,
      wins: 0,
      losses: 0,
      pf: 0,
      pa: 0,
      pts: 0
    }
  ];

  sport.rivals.forEach((rName, idx) => {
    const variance = [-5, -3, -2, 0, 1, 2, 4, 6][idx] || 0;
    teams.push({
      id: `riv_${sportId}_${idx}`,
      name: rName.trim(),
      isUser: false,
      ovr: Math.max(58, Math.min(97, userOvr + variance)),
      wins: 0,
      losses: 0,
      pf: 0,
      pa: 0,
      pts: 0
    });
  });

  return {
    seasonNumber: 1,
    gamesPlayed: 0,
    maxGames: 12,
    completedRewardClaimed: false,
    teams
  };
}

export function buildStarterFranchise(sportId, teamCityName) {
  const sport = SPORTS[sportId];
  const roster = [];
  const lineup = {};

  // Give 3 Silvers, 1 Bronze, and 1 Gold Captain to start!
  const starterTiers = ['gold', 'silver', 'silver', 'silver', 'bronze'];
  sport.positions.forEach((pos, idx) => {
    const card = generatePlayerCard(sportId, starterTiers[idx], pos);
    roster.push(card);
    lineup[pos] = card.id;
  });

  // Give 2 bench backups
  roster.push(generatePlayerCard(sportId, 'bronze', sport.positions[0]));
  roster.push(generatePlayerCard(sportId, 'silver', sport.positions[2]));

  // Starter Clutch Deck (4 starter impact cards)
  const impactDeck = [
    { ...sport.impacts[0], instanceId: uid('imp') },
    { ...sport.impacts[1], instanceId: uid('imp') },
    { ...sport.impacts[2], instanceId: uid('imp') },
    { ...sport.impacts[5], instanceId: uid('imp') }
  ];

  const franchise = {
    sportId,
    teamName: `${teamCityName} ${
      sportId === 'football'
        ? 'Titans'
        : sportId === 'basketball'
          ? 'Hoops'
          : sportId === 'hockey'
            ? 'Blades'
            : 'Sluggers'
    }`,
    roster,
    lineup,
    impactDeck,
    selectedImpactIds: impactDeck.slice(0, 3).map((i) => i.instanceId),
    trophies: 0,
    record: { wins: 0, losses: 0 }
  };

  const ovr = calculateTeamOvr(franchise);
  franchise.dailyBowl = createDailyBowlLeague(sportId, franchise.teamName, ovr);
  return franchise;
}

export function createInitialSaveState() {
  const city = 'Crown City';
  const franchises = {};
  for (const sp of SPORT_LIST) {
    franchises[sp.id] = buildStarterFranchise(sp.id, city);
  }

  return {
    version: 1,
    gmName: 'GM Dynasty',
    cityName: city,
    coins: 3200,
    bigBucks: 135,
    contracts: 6,
    boosts: 6,
    gmXp: 0,
    gmLevel: 1,
    dynastyCups: 0,
    hallOfFame: [], // Retired 78+ OVR stars & HOF legends!
    activeSport: 'football',
    franchises
  };
}
