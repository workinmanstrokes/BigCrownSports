// Old legend names -> new names. Applied once to saves made before the rebrand.
export const LEGEND_RENAMES = {
  "Dom Grady": "Cade Stormer",
  "Maverick Homes": "Rocket Rourke",
  "Rich Henderson": "Walt Hartwell",
  "Ron Hurley": "Jet Marlowe",
  "Bo Blaster": "Boulder Brandt",
  "Terry Slice": "Rex Rivers",
  "Sandy Cross": "Sully Crossley",
  "Robbie Spike": "Tank Tollefson",
  "Travis Swift-Catch": "Theo Seamstone",
  "Blitzing Bates": "Havoc Haskell",
  "Prime Time Shine": "Lockdown Lennox",
  "Ray Ruckus": "Rumble Reyes",
  "Chef Splash": "Sizzle Sinclair",
  "Showtime Earvin": "Dime Delacroix",
  "CrossOver Answer": "Shifty Shaw",
  "Airness Vaughn": "Skylar Vance",
  "Viper Cole": "Fang Fontaine",
  "King Jameson": "Monarch Maddox",
  "Hicksville Hawk": "Backwoods Barnes",
  "Big Fundamental": "Old Reliable Rudd",
  "Greek Titan": "Titan Tomasz",
  "Diesel Dunk": "Anvil Okafor",
  "Joker Sombor": "Marek Quill",
  "Dream Shake": "Whirl Whitfield",
  "Wayne Greatness": "Gus Glacier",
  "Connor Mach-Nine": "Blitz Bergstrom",
  "Super Mario-Luc": "Lucien Lacasse",
  "Sidney Kid": "Kit Kowalski",
  "Alexei Cannon": "Ivan Thunderfoot",
  "Mullet Jagr-Wolf": "Rocker Ragnar",
  "Gordie Elbows": "Brawler Bellamy",
  "Robby Soar": "Leap Lindqvist",
  "Nick Perfect": "Precise Pettersen",
  "Cale Edge-Work": "Edge Everhart",
  "Dominator Czech": "Wall Wojcik",
  "Saint Patrick": "Padre Paquette",
  "Sho-Time Two-Way": "Dual Daichi",
  "Big Unit Crane": "Tower Tolliver",
  "Express Nolan": "Smokey Sutter",
  "Pedro El Grande": "Paco Parachute",
  "Sultan Swat": "Colossus Callum",
  "Hammerin Hankster": "Hammer Hollis",
  "Barry Bondsman": "Splash Sorensen",
  "The Kid Swing": "Sweet-Swing Sawyer",
  "Say-Hey Catch": "Ozzie Overshoulder",
  "Captain October": "Clutch Carter",
  "Swipe Maestro": "Dash Delgado",
  "Sandman Cutter": "Closer Calloway"
};

// Old rival team names -> new names.
export const RIVAL_RENAMES = {
  "Spirit": "Crimson Meadow",
  "Gotham Gridiron": "Gaslamp Gridiron",
  "Steel Valley Forge": "Ironbridge Forgers",
  "Lone Star Outlaws": "Prairie Thunder",
  "Pacific Surge": "Cobalt Coast Surge",
  "Frozen Tundra": "Summit Peaks",
  "Harbor Sharks": "Harbor Hammerheads",
  "Sunset Showtime": "Sunset Stunners",
  "BeanTown Clover": "Beacon Hill Clovers",
  "Windy City Bulls-Eye": "Lakeshore Longhorns",
  "South Beach Heatwave": "Palm Coast Blaze",
  "Motor City BadBoys": "Ironworks Rivets",
  "Empire Knicks-Up": "Skyline Sparks",
  "Golden Gate Splash": "Redwood Rainmakers",
  "Alamo Spurs-Up": "Mesa Mustangs",
  "Montreal Voyageurs": "Northern Lights Voyageurs",
  "Original Six Blades": "Pinecrest Blades",
  "Broad Street Bruisers": "Cobblestone Bruisers",
  "Oil Country Express": "Prairie Gusher Express",
  "Rocky Mountain Avs": "Summit Snowcaps",
  "Motor Wing Dynasty": "Gearhouse Wings",
  "Harbor Islanders": "Harbor Seals",
  "Bronx Bombers BC": "Rivergate Rockets BC",
  "Fenway GreenSox": "Emerald Wall Greens",
  "Chavez Ravine Blue": "Canyon Ravine Blue",
  "Wrigley Ivy Nine": "Ivywood Nine",
  "Bay Bridge Giants": "Bay Bridge Brewers",
  "Gateway Redbirds": "Archway Aviators",
  "Tokyo Dome Samurai": "Neon Dome Shoguns",
  "Emerald City Mariners": "Evergreen Skippers"
};

/** Returns a copy of a loaded save with pre-rebrand legend and rival names replaced. */
export function migrateRenamedNames(value) {
  if (Array.isArray(value)) return value.map(migrateRenamedNames);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] =
        k === 'name' && typeof v === 'string'
          ? LEGEND_RENAMES[v] || RIVAL_RENAMES[v] || v
          : migrateRenamedNames(v);
    }
    return out;
  }
  return value;
}
