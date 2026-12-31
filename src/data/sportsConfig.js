export const SPORTS = {
  football: {
    id: 'football',
    name: 'Crown League Football',
    gameTitle: 'CROWN FOOTBALL',
    shortName: 'Football',
    packageName: 'com.bigwindynasty.football',
    apkFileName: 'CrownLeagueFootball-S25Ultra.apk',
    emoji: '🏈',
    accent: '#10b981',
    accentBg: 'from-emerald-600 to-teal-900',
    periodLabel: 'QTR',
    totalPeriods: 4,
    positions: ['QB', 'RB', 'WR', 'TE', 'DEF'],
    posNames: {
      QB: 'Quarterback',
      RB: 'Tailback',
      WR: 'Wide Receiver',
      TE: 'Tight End / OL',
      DEF: 'Defensive Capt'
    },
    statLabels: ['ARM/PWR', 'SPD/AGI', 'IQ/CLUTCH'],
    impacts: [
      { id: 'fb_catchme', name: "Can't Catch Me", icon: '💨', tier: 'gold', bonus: 9, pos: 'RB', desc: 'Blazing breakaway speed leaves defenders in the dust for a long gain or TD!' },
      { id: 'fb_softhands', name: 'Soft Hands', icon: '🧤', tier: 'gold', bonus: 9, pos: 'WR', desc: 'Vacuum-grip receiver snags a contested deep pass in traffic!' },
      { id: 'fb_solidgrip', name: 'Solid Grip', icon: '✊', tier: 'silver', bonus: 7, pos: 'RB', desc: 'Zero-fumble ball security & extra yards after first contact!' },
      { id: 'fb_injuryfree', name: 'Injury Free', icon: '➕', tier: 'silver', bonus: 7, pos: 'TE', desc: 'Full-stamina ironman Conditioning powers through heavy hits!' },
      { id: 'fb_darts', name: "Throwin' Darts", icon: '🎯', tier: 'gold', bonus: 10, pos: 'QB', desc: 'Pinpoint 55-yard laser strike threads triple coverage for 6!' },
      { id: 'fb_curtain', name: 'Iron Curtain', icon: '🛡️', tier: 'gold', bonus: 9, pos: 'DEF', desc: 'Crushing blindside blitz forces a drive-stopping strip sack!' },
      { id: 'fb_hawk', name: 'Ball Hawk Pick-6', icon: '🦅', tier: 'legend', bonus: 12, pos: 'DEF', desc: 'Jumps the passing lane and takes the interception to the house!' },
      { id: 'fb_boomer', name: 'Booming Leg', icon: '👟', tier: 'bronze', bonus: 6, pos: 'QB', desc: 'Drills a clutch 58-yard field goal right down the middle!' }
    ],
    legends: [
      { name: 'Cade Stormer', num: 12, pos: 'QB', ovr: 99, stats: [97, 86, 99], vibe: 'Ice-Veined Fourth-Quarter General', look: { skin: '#f1c27d', hair: '#4a3728', acc: 'eyeblack' } },
      { name: 'Rocket Rourke', num: 15, pos: 'QB', ovr: 97, stats: [99, 93, 98], vibe: 'Sidearm Scramble Magician', look: { skin: '#c68642', hair: '#1c1c1c', acc: 'headband' } },
      { name: 'Walt Hartwell', num: 14, pos: 'QB', ovr: 96, stats: [96, 84, 99], vibe: 'Steady Pocket Field General', look: { skin: '#f5cfa0', hair: '#6b4423', acc: 'none' } },
      { name: 'Jet Marlowe', num: 12, pos: 'RB', ovr: 98, stats: [92, 99, 97], vibe: 'Kick-Return Lightning', look: { skin: '#6f4228', hair: '#111', acc: 'visor' } },
      { name: 'Boulder Brandt', num: 34, pos: 'RB', ovr: 96, stats: [99, 99, 91], vibe: 'Freight-Train Bruiser', look: { skin: '#5c3317', hair: '#111', acc: 'eyeblack' } },
      { name: 'Rex Rivers', num: 80, pos: 'WR', ovr: 99, stats: [95, 97, 99], vibe: 'Route-Running Wizard', look: { skin: '#7a4b2a', hair: '#111', acc: 'eyeblack' } },
      { name: 'Sully Crossley', num: 84, pos: 'WR', ovr: 97, stats: [96, 99, 95], vibe: 'Jump-Ball Monarch', look: { skin: '#8d5524', hair: '#111', acc: 'visor' } },
      { name: 'Tank Tollefson', num: 87, pos: 'TE', ovr: 96, stats: [99, 90, 95], vibe: 'Endzone Bulldozer', look: { skin: '#f1c27d', hair: '#5a3e28', acc: 'eyeblack' } },
      { name: 'Theo Seamstone', num: 87, pos: 'TE', ovr: 95, stats: [91, 93, 98], vibe: 'Seam-Route Whisperer', look: { skin: '#f1c27d', hair: '#4a321f', acc: 'beard' } },
      { name: 'Havoc Haskell', num: 56, pos: 'DEF', ovr: 99, stats: [99, 96, 98], vibe: 'Blindside Nightmare', look: { skin: '#5c3317', hair: '#111', acc: 'eyeblack' } },
      { name: 'Lockdown Lennox', num: 21, pos: 'DEF', ovr: 98, stats: [89, 99, 99], vibe: 'Shutdown Island Dweller', look: { skin: '#6f4228', hair: '#111', acc: 'bandana' } },
      { name: 'Rumble Reyes', num: 52, pos: 'DEF', ovr: 97, stats: [99, 93, 99], vibe: 'Midfield Thunderbacker', look: { skin: '#4f2c16', hair: '#111', acc: 'visor' } }
    ],
    rivals: [
      'Crimson Meadow', 'Gaslamp Gridiron', 'Bayou Blitzers', 'Ironbridge Forgers',
      'Prairie Thunder', 'Cobalt Coast Surge', 'Summit Peaks', 'Harbor Hammerheads'
    ]
  },

  basketball: {
    id: 'basketball',
    name: 'Crown League Basketball',
    gameTitle: 'CROWN BASKETBALL',
    shortName: 'Basketball',
    packageName: 'com.bigwindynasty.basketball',
    apkFileName: 'CrownLeagueBasketball-S25Ultra.apk',
    emoji: '🏀',
    accent: '#f97316',
    accentBg: 'from-orange-500 to-amber-900',
    periodLabel: 'QTR',
    totalPeriods: 4,
    positions: ['PG', 'SG', 'SF', 'PF', 'C'],
    posNames: {
      PG: 'Point Guard',
      SG: 'Shooting Guard',
      SF: 'Small Forward',
      PF: 'Power Forward',
      C: 'Center'
    },
    statLabels: ['SHOT/3PT', 'HANDLE/SPD', 'DEF/REB'],
    impacts: [
      { id: 'bb_splash', name: 'Rainmaker 3s', icon: '💦', tier: 'legend', bonus: 12, pos: 'PG', desc: 'Drains back-to-back deep threes from way downtown!' },
      { id: 'bb_swat', name: ' Rim Protector', icon: '🖐️', tier: 'gold', bonus: 9, pos: 'C', desc: 'Swats layup off the glass and ignites a fastbreak slam!' },
      { id: 'bb_ankle', name: 'Ankle Breaker', icon: '⚡', tier: 'gold', bonus: 9, pos: 'SG', desc: 'Lethal crossover drops defender for a wide-open jumper!' },
      { id: 'bb_lob', name: 'Alley-Oop Jam', icon: '🚀', tier: 'silver', bonus: 8, pos: 'PF', desc: 'Sky-high lob finished with a two-handed windmill dunk!' },
      { id: 'bb_mamba', name: 'Sixth Man Clutch', icon: '🐍', tier: 'gold', bonus: 10, pos: 'SF', desc: 'Unstoppable 4th-quarter fadeaway beats the shot clock!' },
      { id: 'bb_glass', name: 'Board Cleaner', icon: '💪', tier: 'silver', bonus: 7, pos: 'C', desc: 'Dominates the paint for an offensive board and putback slam!' },
      { id: 'bb_dime', name: 'No-Look Dime', icon: '🎯', tier: 'silver', bonus: 7, pos: 'PG', desc: 'Threads a laser bounce pass for an easy layup!' },
      { id: 'bb_steal', name: 'Pickpocket', icon: '🦅', tier: 'bronze', bonus: 6, pos: 'SG', desc: 'Strips the ball handler at halfcourt for a breakaway!' }
    ],
    legends: [
      { name: 'Sizzle Sinclair', num: 30, pos: 'PG', ovr: 98, stats: [99, 98, 86], vibe: 'Logo-Range Sniper', look: { skin: '#d9a16c', hair: '#1f1f1f', acc: 'beard' } },
      { name: 'Dime Delacroix', num: 32, pos: 'PG', ovr: 98, stats: [91, 99, 93], vibe: 'No-Look Assist Wizard', look: { skin: '#6f4228', hair: '#111', acc: 'smile' } },
      { name: 'Shifty Shaw', num: 3, pos: 'PG', ovr: 95, stats: [95, 99, 85], vibe: 'Fearless Crossover Scorer', look: { skin: '#6e3f24', hair: '#111', acc: 'headband' } },
      { name: 'Skylar Vance', num: 23, pos: 'SG', ovr: 99, stats: [99, 98, 97], vibe: 'Hangtime Highlight Icon', look: { skin: '#5c3317', hair: '#111', acc: 'bald' } },
      { name: 'Fang Fontaine', num: 24, pos: 'SG', ovr: 98, stats: [99, 96, 95], vibe: 'Footwork Assassin', look: { skin: '#6f4228', hair: '#111', acc: 'none' } },
      { name: 'Monarch Maddox', num: 6, pos: 'SF', ovr: 99, stats: [95, 97, 97], vibe: 'Freight-Train Scorer', look: { skin: '#5c3317', hair: '#111', acc: 'headband' } },
      { name: 'Backwoods Barnes', num: 33, pos: 'SF', ovr: 97, stats: [99, 91, 94], vibe: 'Trash-Talking Deadeye', look: { skin: '#f5cfa0', hair: '#d4af37', acc: 'stache' } },
      { name: 'Old Reliable Rudd', num: 21, pos: 'PF', ovr: 97, stats: [92, 86, 99], vibe: 'Bank-Shot Anchor', look: { skin: '#8d5524', hair: '#111', acc: 'beard' } },
      { name: 'Titan Tomasz', num: 34, pos: 'PF', ovr: 96, stats: [89, 96, 99], vibe: 'Coast-to-Coast Giant', look: { skin: '#6f4228', hair: '#111', acc: 'none' } },
      { name: 'Anvil Okafor', num: 34, pos: 'C', ovr: 98, stats: [96, 84, 99], vibe: 'Rim-Tearing Force', look: { skin: '#4f2c16', hair: '#111', acc: 'bald' } },
      { name: 'Marek Quill', num: 15, pos: 'C', ovr: 97, stats: [97, 94, 96], vibe: 'Triple-Double Passing Savant', look: { skin: '#f5cfa0', hair: '#6b4c35', acc: 'none' } },
      { name: 'Whirl Whitfield', num: 34, pos: 'C', ovr: 97, stats: [94, 92, 99], vibe: 'Baseline Spin Block King', look: { skin: '#522d16', hair: '#111', acc: 'none' } }
    ],
    rivals: [
      'Sunset Stunners', 'Beacon Hill Clovers', 'Lakeshore Longhorns', 'Palm Coast Blaze',
      'Ironworks Rivets', 'Skyline Sparks', 'Redwood Rainmakers', 'Mesa Mustangs'
    ]
  },

  hockey: {
    id: 'hockey',
    name: 'Crown League Hockey',
    gameTitle: 'CROWN HOCKEY',
    shortName: 'Hockey',
    packageName: 'com.bigwindynasty.hockey',
    apkFileName: 'CrownLeagueHockey-S25Ultra.apk',
    emoji: '🏒',
    accent: '#06b6d4',
    accentBg: 'from-cyan-500 to-blue-950',
    periodLabel: 'PER',
    totalPeriods: 3,
    positions: ['LW', 'C', 'RW', 'DEF', 'G'],
    posNames: {
      LW: 'Left Wing',
      C: 'Center',
      RW: 'Right Wing',
      DEF: 'Defenseman',
      G: 'Goaltender'
    },
    statLabels: ['SNIPE/PWR', 'SKATE/DEKE', 'DEF/REFLEX'],
    impacts: [
      { id: 'hk_clapper', name: 'Howitzer Slapshot', icon: '💥', tier: 'legend', bonus: 12, pos: 'LW', desc: '105 MPH one-timer rocket rips top shelf bar-down!' },
      { id: 'hk_glove', name: 'Brick Wall Glove', icon: '🧤', tier: 'gold', bonus: 10, pos: 'G', desc: 'Goalie flashes the leather on a point-blank one-timer!' },
      { id: 'hk_hit', name: 'Bone Crusher', icon: '🪨', tier: 'silver', bonus: 7, pos: 'DEF', desc: 'Earth-shaking open-ice hit sparks a 2-on-1 breakaway!' },
      { id: 'hk_dangle', name: 'Silky Mitts', icon: '🪄', tier: 'gold', bonus: 9, pos: 'C', desc: 'Toe-drag undresses defender and roofs the backhand!' },
      { id: 'hk_pp', name: 'Tape-to-Tape', icon: '⚡', tier: 'silver', bonus: 8, pos: 'RW', desc: 'Crisp tic-tac-toe passing play sets up a backdoor tap-in!' },
      { id: 'hk_pull', name: '6th Attacker Rush', icon: '🚨', tier: 'bronze', bonus: 6, pos: 'C', desc: 'Relentless crease pressure buries a juicy rebound!' }
    ],
    legends: [
      { name: 'Gus Glacier', num: 99, pos: 'C', ovr: 99, stats: [98, 99, 96], vibe: 'Behind-the-Net Genius', look: { skin: '#f5cfa0', hair: '#8b6914', acc: 'visor' } },
      { name: 'Blitz Bergstrom', num: 97, pos: 'C', ovr: 98, stats: [97, 99, 92], vibe: 'Warp-Speed Zone Entry', look: { skin: '#f5cfa0', hair: '#8b4513', acc: 'visor' } },
      { name: 'Lucien Lacasse', num: 66, pos: 'C', ovr: 98, stats: [99, 98, 93], vibe: 'Reach-and-Dangle Icon', look: { skin: '#f1c27d', hair: '#2a1d15', acc: 'none' } },
      { name: 'Kit Kowalski', num: 87, pos: 'C', ovr: 96, stats: [95, 96, 97], vibe: 'Golden-Goal Backhand Maestro', look: { skin: '#f1c27d', hair: '#2a1d15', acc: 'visor' } },
      { name: 'Ivan Thunderfoot', num: 8, pos: 'LW', ovr: 98, stats: [99, 93, 94], vibe: 'Left-Circle Slapper', look: { skin: '#f1c27d', hair: '#4a4a4a', acc: 'tinted' } },
      { name: 'Rocker Ragnar', num: 68, pos: 'RW', ovr: 97, stats: [98, 97, 93], vibe: 'Unshakable Puck-Protect Legend', look: { skin: '#f1c27d', hair: '#1c1c1c', acc: 'mullet' } },
      { name: 'Brawler Bellamy', num: 9, pos: 'RW', ovr: 97, stats: [97, 93, 98], vibe: 'Goal + Assist + Scrap Hat-Trick', look: { skin: '#f1c27d', hair: '#4a3728', acc: 'none' } },
      { name: 'Leap Lindqvist', num: 4, pos: 'DEF', ovr: 99, stats: [96, 99, 98], vibe: 'Flying Blue-Line Rusher', look: { skin: '#f5cfa0', hair: '#6b4423', acc: 'none' } },
      { name: 'Precise Pettersen', num: 5, pos: 'DEF', ovr: 97, stats: [93, 94, 99], vibe: 'Positioning Surgeon', look: { skin: '#f5cfa0', hair: '#b8860b', acc: 'visor' } },
      { name: 'Edge Everhart', num: 8, pos: 'DEF', ovr: 95, stats: [95, 99, 94], vibe: 'Blue-Line Ankle-Snatcher', look: { skin: '#f5cfa0', hair: '#5a3e28', acc: 'visor' } },
      { name: 'Wall Wojcik', num: 39, pos: 'G', ovr: 99, stats: [85, 98, 99], vibe: 'Barrel-Roll Brickwall', look: { skin: '#f1c27d', hair: '#3b2818', acc: 'mask' } },
      { name: 'Padre Paquette', num: 33, pos: 'G', ovr: 98, stats: [84, 96, 99], vibe: 'Butterfly Playoff Legend', look: { skin: '#f1c27d', hair: '#222', acc: 'mask' } }
    ],
    rivals: [
      'Northern Lights Voyageurs', 'Pinecrest Blades', 'Cobblestone Bruisers', 'Prairie Gusher Express',
      'Summit Snowcaps', 'Gearhouse Wings', 'Nordic Frost HC', 'Harbor Seals'
    ]
  },

  baseball: {
    id: 'baseball',
    name: 'Crown League Baseball',
    gameTitle: 'CROWN BASEBALL',
    shortName: 'Baseball',
    packageName: 'com.bigwindynasty.baseball',
    apkFileName: 'CrownLeagueBaseball-S25Ultra.apk',
    emoji: '⚾',
    accent: '#ef4444',
    accentBg: 'from-rose-600 to-red-950',
    periodLabel: 'INN',
    totalPeriods: 9,
    positions: ['ACE', 'SLUG', 'CF', 'SS', 'CLS'],
    posNames: {
      ACE: 'Starting Ace',
      SLUG: 'Cleanup Slugger',
      CF: 'Centerfielder',
      SS: 'Shortstop',
      CLS: 'Closer'
    },
    statLabels: ['PWR/VELO', 'CON/SPD', 'GLV/CTRL'],
    impacts: [
      { id: 'bs_moon', name: 'Grand Slam Power', icon: '☄️', tier: 'legend', bonus: 12, pos: 'SLUG', desc: 'Crushes a hanging pitch into the upper deck for a massive HR!' },
      { id: 'bs_gas', name: '103 MPH Heater', icon: '🔥', tier: 'gold', bonus: 9, pos: 'ACE', desc: 'Unleashes untouchable fastballs to strike out the side!' },
      { id: 'bs_rob', name: 'Gold Glove Rob', icon: '🧤', tier: 'gold', bonus: 9, pos: 'CF', desc: 'Leaps above the outfield wall to rob an extra-base hit!' },
      { id: 'bs_steal', name: 'Base Bandit', icon: '💨', tier: 'silver', bonus: 7, pos: 'CF', desc: 'Blazing speed turns a single into an extra-base scoring rally!' },
      { id: 'bs_dp', name: 'Double Play Turn', icon: '⚡', tier: 'silver', bonus: 7, pos: 'SS', desc: 'Diving stop up the middle turns an inning-ending 6-4-3 DP!' },
      { id: 'bs_walkoff', name: 'Rally Cap Clutch', icon: '🧢', tier: 'gold', bonus: 10, pos: 'CLS', desc: 'Lights-out late-inning magic seals the win!' }
    ],
    legends: [
      { name: 'Dual Daichi', num: 17, pos: 'ACE', ovr: 99, stats: [99, 97, 96], vibe: 'Ace on the Mound, Slugger at the Plate', look: { skin: '#f3cfb3', hair: '#181818', acc: 'cap' } },
      { name: 'Tower Tolliver', num: 51, pos: 'ACE', ovr: 98, stats: [99, 85, 97], vibe: 'Wipeout Slider Giant', look: { skin: '#f5cfa0', hair: '#3b2818', acc: 'mullet' } },
      { name: 'Smokey Sutter', num: 34, pos: 'ACE', ovr: 98, stats: [99, 82, 95], vibe: 'Fireballing Prairie Ace', look: { skin: '#f5cfa0', hair: '#5a3e28', acc: 'cap' } },
      { name: 'Paco Parachute', num: 45, pos: 'ACE', ovr: 98, stats: [97, 90, 99], vibe: 'Unhittable Changeup Artist', look: { skin: '#8d5524', hair: '#111', acc: 'cap' } },
      { name: 'Colossus Callum', num: 3, pos: 'SLUG', ovr: 99, stats: [99, 96, 88], vibe: 'Point-to-Centerfield Crusher', look: { skin: '#f5cfa0', hair: '#2b1d12', acc: 'cap' } },
      { name: 'Hammer Hollis', num: 44, pos: 'SLUG', ovr: 98, stats: [99, 98, 94], vibe: 'Wrist-Snap Home-Run King', look: { skin: '#5c3317', hair: '#111', acc: 'cap' } },
      { name: 'Splash Sorensen', num: 25, pos: 'SLUG', ovr: 98, stats: [99, 99, 92], vibe: 'Splash-Hit Terror', look: { skin: '#6f4228', hair: '#111', acc: 'earring' } },
      { name: 'Sweet-Swing Sawyer', num: 24, pos: 'CF', ovr: 98, stats: [97, 97, 99], vibe: 'Backwards-Cap Lefty Legend', look: { skin: '#7a4b2a', hair: '#111', acc: 'backcap' } },
      { name: 'Ozzie Overshoulder', num: 24, pos: 'CF', ovr: 99, stats: [97, 98, 99], vibe: 'Basket-Catch Highlight Icon', look: { skin: '#5c3317', hair: '#111', acc: 'cap' } },
      { name: 'Clutch Carter', num: 2, pos: 'SS', ovr: 96, stats: [89, 98, 97], vibe: 'Jump-Throw Shortstop Captain', look: { skin: '#c68642', hair: '#111', acc: 'cap' } },
      { name: 'Dash Delgado', num: 24, pos: 'CF', ovr: 96, stats: [86, 99, 93], vibe: 'Stolen-Base Leadoff Terror', look: { skin: '#5c3317', hair: '#111', acc: 'eyeblack' } },
      { name: 'Closer Calloway', num: 42, pos: 'CLS', ovr: 99, stats: [97, 92, 99], vibe: 'Shutdown Ninth-Inning Closer', look: { skin: '#8d5524', hair: '#111', acc: 'cap' } }
    ],
    rivals: [
      'Rivergate Rockets BC', 'Emerald Wall Greens', 'Canyon Ravine Blue', 'Ivywood Nine',
      'Bay Bridge Brewers', 'Archway Aviators', 'Neon Dome Shoguns', 'Evergreen Skippers'
    ]
  }
};

export const SPORT_LIST = Object.values(SPORTS);

/**
 * Resolves which standalone Big Win sport game this build/window is running!
 * Supports:
 *  - Compile-time env `import.meta.env.VITE_SPORT_ID` (used by the 4 separate APKs)
 *  - Runtime `window.__BIG_WIN_SPORT__` or `?sport=football|basketball|hockey|baseball`
 */
export function getStandaloneSportId() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const qSport = params.get('sport');
    if (qSport && SPORTS[qSport]) return qSport;
    if (window.__BIG_WIN_SPORT__ && SPORTS[window.__BIG_WIN_SPORT__]) {
      return window.__BIG_WIN_SPORT__;
    }
  }
  const envSport = typeof import.meta !== 'undefined' && import.meta.env?.VITE_SPORT_ID;
  if (envSport && SPORTS[envSport]) return envSport;
  return null;
}

export const PACK_CATALOG = [
  {
    id: 'bronze',
    name: 'Bronze Rookie Pack',
    subtitle: '3 Cards • Roster Depth + Contracts & Boosts',
    costCoins: 400,
    costBucks: 0,
    gradient: 'from-[#78350f] via-[#572408] to-[#291205]',
    border: 'border-amber-700',
    badge: 'STARTER',
    cardCount: 3,
    weights: { bronze: 62, silver: 30, gold: 7, allstar: 1, legend: 0 }
  },
  {
    id: 'silver',
    name: 'Silver Contender Pack',
    subtitle: '4 Cards • Guaranteed Silver+ Star & Clutch',
    costCoins: 1100,
    costBucks: 0,
    gradient: 'from-[#334155] via-[#1e293b] to-[#0f172a]',
    border: 'border-slate-500',
    badge: 'VALUE',
    cardCount: 4,
    weights: { bronze: 15, silver: 58, gold: 22, allstar: 4, legend: 1 }
  },
  {
    id: 'gold',
    name: 'Gold Franchise Pack',
    subtitle: '5 Cards • Guaranteed 75+ Gold Star & Clutch',
    costCoins: 2600,
    costBucks: 25,
    gradient: 'from-[#92400e] via-[#78350f] to-[#451a03]',
    border: 'border-amber-500',
    badge: 'POPULAR',
    cardCount: 5,
    weights: { bronze: 0, silver: 25, gold: 54, allstar: 16, legend: 5 }
  },
  {
    id: 'premium',
    name: 'Crown All-Star Pack',
    subtitle: '5 Cards • Guaranteed 85+ All-Star • High HOF Odds!',
    costCoins: 6200,
    costBucks: 55,
    gradient: 'from-[#1e40af] via-[#1e3a8a] to-[#0f172a]',
    border: 'border-blue-500',
    badge: 'ELITE',
    cardCount: 5,
    weights: { bronze: 0, silver: 0, gold: 32, allstar: 48, legend: 20 }
  },
  {
    id: 'mythic',
    name: 'HOF Legends Vault',
    subtitle: '5 Cards • GUARANTEED 95–99 OVR Parody Hall-of-Famer!',
    costCoins: 0,
    costBucks: 120,
    gradient: 'from-[#6b21a8] via-[#4c1d95] to-[#1e1b4b]',
    border: 'border-purple-400',
    badge: 'MYTHIC HOF',
    cardCount: 5,
    guaranteedLegend: true,
    weights: { bronze: 0, silver: 0, gold: 15, allstar: 35, legend: 50 }
  }
];
