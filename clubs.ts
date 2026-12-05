import { Club, FormationName, PlayerMeta, PlayerPosition, StadiumWeather } from '../types';

export interface FormationSlot {
  position: PlayerPosition;
  x: number; // normalized -1 (left wing) to +1 (right wing)
  z: number; // normalized 0 (own goal) to 1 (attacking goal)
}

export const FORMATIONS_11: Record<FormationName, FormationSlot[]> = {
  '4-3-3': [
    { position: 'GK', x: 0, z: 0.04 },
    { position: 'LB', x: -0.72, z: 0.24 },
    { position: 'CB', x: -0.26, z: 0.21 },
    { position: 'CB', x: 0.26, z: 0.21 },
    { position: 'RB', x: 0.72, z: 0.24 },
    { position: 'CDM', x: 0, z: 0.39 },
    { position: 'CM', x: -0.44, z: 0.5 },
    { position: 'CM', x: 0.44, z: 0.5 },
    { position: 'LW', x: -0.68, z: 0.75 },
    { position: 'ST', x: 0, z: 0.82 },
    { position: 'RW', x: 0.68, z: 0.75 },
  ],
  '4-4-2': [
    { position: 'GK', x: 0, z: 0.04 },
    { position: 'LB', x: -0.72, z: 0.24 },
    { position: 'CB', x: -0.26, z: 0.21 },
    { position: 'CB', x: 0.26, z: 0.21 },
    { position: 'RB', x: 0.72, z: 0.24 },
    { position: 'LW', x: -0.72, z: 0.49 },
    { position: 'CM', x: -0.24, z: 0.46 },
    { position: 'CM', x: 0.24, z: 0.46 },
    { position: 'RW', x: 0.72, z: 0.49 },
    { position: 'ST', x: -0.24, z: 0.79 },
    { position: 'ST', x: 0.24, z: 0.79 },
  ],
  '4-2-3-1': [
    { position: 'GK', x: 0, z: 0.04 },
    { position: 'LB', x: -0.72, z: 0.23 },
    { position: 'CB', x: -0.26, z: 0.2 },
    { position: 'CB', x: 0.26, z: 0.2 },
    { position: 'RB', x: 0.72, z: 0.23 },
    { position: 'CDM', x: -0.28, z: 0.39 },
    { position: 'CDM', x: 0.28, z: 0.39 },
    { position: 'LW', x: -0.64, z: 0.63 },
    { position: 'CAM', x: 0, z: 0.61 },
    { position: 'RW', x: 0.64, z: 0.63 },
    { position: 'ST', x: 0, z: 0.83 },
  ],
  '3-5-2': [
    { position: 'GK', x: 0, z: 0.04 },
    { position: 'CB', x: -0.5, z: 0.22 },
    { position: 'CB', x: 0, z: 0.2 },
    { position: 'CB', x: 0.5, z: 0.22 },
    { position: 'LB', x: -0.76, z: 0.48 },
    { position: 'CDM', x: -0.25, z: 0.42 },
    { position: 'CDM', x: 0.25, z: 0.42 },
    { position: 'CAM', x: 0, z: 0.6 },
    { position: 'RB', x: 0.76, z: 0.48 },
    { position: 'ST', x: -0.25, z: 0.8 },
    { position: 'ST', x: 0.25, z: 0.8 },
  ],
};

export const FORMATIONS_7: Record<FormationName, FormationSlot[]> = {
  '4-3-3': [
    { position: 'GK', x: 0, z: 0.05 },
    { position: 'LB', x: -0.55, z: 0.25 },
    { position: 'RB', x: 0.55, z: 0.25 },
    { position: 'CM', x: -0.35, z: 0.48 },
    { position: 'CM', x: 0.35, z: 0.48 },
    { position: 'LW', x: -0.55, z: 0.74 },
    { position: 'ST', x: 0.15, z: 0.82 },
  ],
  '4-4-2': [
    { position: 'GK', x: 0, z: 0.05 },
    { position: 'CB', x: -0.42, z: 0.24 },
    { position: 'CB', x: 0.42, z: 0.24 },
    { position: 'CM', x: -0.48, z: 0.48 },
    { position: 'CM', x: 0.48, z: 0.48 },
    { position: 'ST', x: -0.26, z: 0.78 },
    { position: 'ST', x: 0.26, z: 0.78 },
  ],
  '4-2-3-1': [
    { position: 'GK', x: 0, z: 0.05 },
    { position: 'CB', x: -0.45, z: 0.23 },
    { position: 'CB', x: 0.45, z: 0.23 },
    { position: 'CDM', x: 0, z: 0.4 },
    { position: 'LW', x: -0.55, z: 0.62 },
    { position: 'RW', x: 0.55, z: 0.62 },
    { position: 'ST', x: 0, z: 0.82 },
  ],
  '3-5-2': [
    { position: 'GK', x: 0, z: 0.05 },
    { position: 'CB', x: 0, z: 0.22 },
    { position: 'LB', x: -0.65, z: 0.44 },
    { position: 'CM', x: 0, z: 0.48 },
    { position: 'RB', x: 0.65, z: 0.44 },
    { position: 'ST', x: -0.28, z: 0.78 },
    { position: 'ST', x: 0.28, z: 0.78 },
  ],
};

const SKIN_TONES = ['#f2c9a6', '#d9a17b', '#a87049', '#6e452b', '#e5b893'];
const HAIR_COLORS = ['#1d1917', '#3a281d', '#5c4028', '#b88b4a', '#111111'];

function buildRoster(prefix: string, baseRating: number, names: string[]): PlayerMeta[] {
  const positions: PlayerPosition[] = ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'ST', 'RW'];
  const numbers = [1, 3, 4, 5, 2, 6, 8, 10, 11, 9, 7];
  return names.map((name, i) => {
    const pos = positions[i];
    const isAttacker = pos === 'ST' || pos === 'LW' || pos === 'RW';
    const isMid = pos === 'CM' || pos === 'CDM' || pos === 'CAM';
    const isDef = pos === 'CB' || pos === 'LB' || pos === 'RB';
    return {
      id: `${prefix}_${i}`,
      name,
      number: numbers[i],
      position: pos,
      rating: baseRating + (i === 9 || i === 7 ? 3 : i === 0 ? 1 : 0),
      pace: baseRating + (isAttacker ? 6 : isDef ? 0 : 2),
      shooting: baseRating + (isAttacker ? 7 : isMid ? 1 : -12),
      passing: baseRating + (isMid ? 6 : isAttacker ? 2 : -2),
      dribbling: baseRating + (isAttacker ? 6 : isMid ? 4 : -6),
      defending: baseRating + (isDef ? 7 : pos === 'CDM' ? 5 : -20),
      skinTone: SKIN_TONES[(i * 3 + prefix.charCodeAt(0)) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(i * 2 + prefix.charCodeAt(1)) % HAIR_COLORS.length],
    };
  });
}

export const CLUBS: Club[] = [
  {
    id: 'real_madrid_royal',
    name: 'Madrid Royal',
    shortName: 'MAD',
    city: 'Madrid',
    league: 'European Champions League',
    attack: 91,
    midfield: 89,
    defense: 87,
    overall: 89,
    defaultFormation: '4-3-3',
    homeKit: {
      primary: '#f5f6f8',
      secondary: '#d4af37',
      shorts: '#eef0f4',
      socks: '#f5f6f8',
      gkPrimary: '#16a34a',
      gkSecondary: '#0f172a',
    },
    awayKit: {
      primary: '#1e293b',
      secondary: '#f59e0b',
      shorts: '#0f172a',
      socks: '#1e293b',
      gkPrimary: '#ea580c',
      gkSecondary: '#111827',
    },
    roster: buildRoster('mad', 86, [
      'Courtois', 'Mendy', 'Rudiger', 'Militao', 'Carvajal',
      'Tchouameni', 'Valverde', 'Bellingham', 'Vinicius', 'Mbappe', 'Rodrygo',
    ]),
  },
  {
    id: 'manchester_sky',
    name: 'Manchester Sky',
    shortName: 'MCI',
    city: 'Manchester',
    league: 'Premier Super League',
    attack: 90,
    midfield: 91,
    defense: 87,
    overall: 89,
    defaultFormation: '4-2-3-1',
    homeKit: {
      primary: '#6cabdd',
      secondary: '#ffffff',
      shorts: '#f8fafc',
      socks: '#6cabdd',
      gkPrimary: '#f59e0b',
      gkSecondary: '#1e293b',
    },
    awayKit: {
      primary: '#1f2937',
      secondary: '#38bdf8',
      shorts: '#111827',
      socks: '#1f2937',
      gkPrimary: '#10b981',
      gkSecondary: '#0f172a',
    },
    roster: buildRoster('mci', 86, [
      'Ederson', 'Gvardiol', 'Dias', 'Stones', 'Walker',
      'Rodri', 'Kovacic', 'De Bruyne', 'Foden', 'Haaland', 'Silva',
    ]),
  },
  {
    id: 'bayern_munich_red',
    name: 'Munich Red',
    shortName: 'MUN',
    city: 'Munich',
    league: 'Bundesliga Elite',
    attack: 89,
    midfield: 87,
    defense: 86,
    overall: 87,
    defaultFormation: '4-2-3-1',
    homeKit: {
      primary: '#dc2626',
      secondary: '#ffffff',
      shorts: '#b91c1c',
      socks: '#dc2626',
      gkPrimary: '#2563eb',
      gkSecondary: '#0f172a',
    },
    awayKit: {
      primary: '#111827',
      secondary: '#ef4444',
      shorts: '#090d14',
      socks: '#111827',
      gkPrimary: '#facc15',
      gkSecondary: '#111827',
    },
    roster: buildRoster('mun', 85, [
      'Neuer', 'Davies', 'Kim', 'Upamecano', 'Laimer',
      'Kimmich', 'Pavlovic', 'Musiala', 'Coman', 'Kane', 'Olise',
    ]),
  },
  {
    id: 'barcelona_blau',
    name: 'Catalonia Blau',
    shortName: 'CAT',
    city: 'Barcelona',
    league: 'Iberian Primera',
    attack: 88,
    midfield: 88,
    defense: 85,
    overall: 87,
    defaultFormation: '4-3-3',
    homeKit: {
      primary: '#1d4ed8',
      secondary: '#be123c',
      shorts: '#1e3a8a',
      socks: '#1d4ed8',
      gkPrimary: '#eab308',
      gkSecondary: '#111827',
    },
    awayKit: {
      primary: '#0f172a',
      secondary: '#f43f5e',
      shorts: '#090d14',
      socks: '#0f172a',
      gkPrimary: '#06b6d4',
      gkSecondary: '#0f172a',
    },
    roster: buildRoster('cat', 85, [
      'Ter Stegen', 'Balde', 'Araujo', 'Cubarsi', 'Kounde',
      'De Jong', 'Pedri', 'Gavi', 'Raphinha', 'Lewandowski', 'Yamal',
    ]),
  },
  {
    id: 'liverpool_crimson',
    name: 'Mersey Crimson',
    shortName: 'MER',
    city: 'Liverpool',
    league: 'Premier Super League',
    attack: 88,
    midfield: 86,
    defense: 87,
    overall: 87,
    defaultFormation: '4-3-3',
    homeKit: {
      primary: '#b91c1c',
      secondary: '#fbbf24',
      shorts: '#b91c1c',
      socks: '#b91c1c',
      gkPrimary: '#059669',
      gkSecondary: '#0f172a',
    },
    awayKit: {
      primary: '#f1f5f9',
      secondary: '#0f766e',
      shorts: '#1e293b',
      socks: '#f1f5f9',
      gkPrimary: '#7c3aed',
      gkSecondary: '#111827',
    },
    roster: buildRoster('mer', 85, [
      'Alisson', 'Robertson', 'Van Dijk', 'Konate', 'Arnold',
      'Gravenberch', 'Mac Allister', 'Szoboszlai', 'Diaz', 'Nunez', 'Salah',
    ]),
  },
  {
    id: 'paris_metro',
    name: 'Paris Metro',
    shortName: 'PAR',
    city: 'Paris',
    league: 'Ligue Nationale',
    attack: 87,
    midfield: 86,
    defense: 84,
    overall: 86,
    defaultFormation: '4-3-3',
    homeKit: {
      primary: '#172554',
      secondary: '#e11d48',
      shorts: '#172554',
      socks: '#172554',
      gkPrimary: '#f97316',
      gkSecondary: '#111827',
    },
    awayKit: {
      primary: '#f8fafc',
      secondary: '#1d4ed8',
      shorts: '#f8fafc',
      socks: '#f8fafc',
      gkPrimary: '#16a34a',
      gkSecondary: '#0f172a',
    },
    roster: buildRoster('par', 84, [
      'Donnarumma', 'Mendes', 'Marquinhos', 'Pacho', 'Hakimi',
      'Vitinha', 'Neves', 'Ruiz', 'Barcola', 'Ramos', 'Dembele',
    ]),
  },
  {
    id: 'milan_nero',
    name: 'Milano Nerazzurri',
    shortName: 'MIL',
    city: 'Milan',
    league: 'Serie Calcio',
    attack: 86,
    midfield: 86,
    defense: 87,
    overall: 86,
    defaultFormation: '3-5-2',
    homeKit: {
      primary: '#0284c7',
      secondary: '#0f172a',
      shorts: '#0f172a',
      socks: '#0f172a',
      gkPrimary: '#facc15',
      gkSecondary: '#111827',
    },
    awayKit: {
      primary: '#f8fafc',
      secondary: '#0284c7',
      shorts: '#f8fafc',
      socks: '#f8fafc',
      gkPrimary: '#dc2626',
      gkSecondary: '#111827',
    },
    roster: buildRoster('mil', 84, [
      'Sommer', 'Bastoni', 'Acerbi', 'Pavard', 'Dimarco',
      'Calhanoglu', 'Barella', 'Mkhitaryan', 'Dumfries', 'Martinez', 'Thuram',
    ]),
  },
  {
    id: 'london_north',
    name: 'North London FC',
    shortName: 'NLD',
    city: 'London',
    league: 'Premier Super League',
    attack: 86,
    midfield: 87,
    defense: 87,
    overall: 87,
    defaultFormation: '4-3-3',
    homeKit: {
      primary: '#e11d48',
      secondary: '#f8fafc',
      shorts: '#f8fafc',
      socks: '#e11d48',
      gkPrimary: '#0ea5e9',
      gkSecondary: '#0f172a',
    },
    awayKit: {
      primary: '#0f172a',
      secondary: '#22c55e',
      shorts: '#090d14',
      socks: '#0f172a',
      gkPrimary: '#f59e0b',
      gkSecondary: '#111827',
    },
    roster: buildRoster('nld', 84, [
      'Raya', 'Calafiori', 'Gabriel', 'Saliba', 'White',
      'Rice', 'Merino', 'Odegaard', 'Martinelli', 'Havertz', 'Saka',
    ]),
  },
];

export const STADIUM_PRESETS: {
  id: StadiumWeather;
  name: string;
  description: string;
  skyColor: string;
  fogColor: string;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}[] = [
  {
    id: 'night_floodlights',
    name: 'Olympic Arena — Night',
    description: 'High-contrast stadium floodlights under a crisp midnight sky.',
    skyColor: '#0c1628',
    fogColor: '#0c1628',
    keyColor: '#fff7e8',
    keyIntensity: 2.35,
    hemiSky: '#6b94cc',
    hemiGround: '#1a3822',
    hemiIntensity: 0.95,
  },
  {
    id: 'golden_sunset',
    name: 'Metropolitan Bowl — Dusk',
    description: 'Warm golden-hour sunlight slicing across the striped turf.',
    skyColor: '#2d2238',
    fogColor: '#3a2c40',
    keyColor: '#ffd09c',
    keyIntensity: 2.45,
    hemiSky: '#a896c8',
    hemiGround: '#243a20',
    hemiIntensity: 1.0,
  },
  {
    id: 'daylight',
    name: 'Grand National — Afternoon',
    description: 'Bright afternoon sunlight with crisp natural shadows.',
    skyColor: '#5c95d4',
    fogColor: '#76a7db',
    keyColor: '#fffaf0',
    keyIntensity: 2.6,
    hemiSky: '#b7d7f8',
    hemiGround: '#294b28',
    hemiIntensity: 1.1,
  },
  {
    id: 'overcast',
    name: 'Crown Park — Overcast',
    description: 'Cool diffused matchday sky for balanced tactical visibility.',
    skyColor: '#3f4c5e',
    fogColor: '#4a5768',
    keyColor: '#e4ecf7',
    keyIntensity: 1.95,
    hemiSky: '#90a3ba',
    hemiGround: '#1f3623',
    hemiIntensity: 1.15,
  },
];

export function getClubById(id: string): Club {
  return CLUBS.find((c) => c.id === id) ?? CLUBS[0];
}
