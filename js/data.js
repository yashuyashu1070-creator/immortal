// Sample Bengaluru community halls (16 bookable spaces across 5 halls)
// Demonstration data with localStorage persistence for offline bookings & user-added halls.

export const BENGALURU_CENTER = { lat: 12.9716, lng: 77.5946 };

export const INITIAL_HALLS = [
  {
    id: 'indiranagar-community-house',
    name: 'Indiranagar Community House',
    locality: 'Indiranagar 100ft Road',
    city: 'Bengaluru',
    address: '12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
    lat: 12.9784,
    lng: 77.6408,
    verifiedOwner: true,
    rating: 4.8,
    reviewCount: 42,
    opensAt: '07:00',
    closesAt: '22:00',
    photo: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
    amenities: ['AC', 'Acoustic panels', 'Stage', 'Green room', 'Parking (25 cars)', 'Kitchenette'],
    discounts: { weekdayPct: 12, longSessionPct: 8, bookAheadPct: 10 },
    owner: { name: 'Kavitha Deshpande', phone: '+91 98451 22014', email: 'kavitha@indiranagarhall.example' },
    workedExampleSpaceId: 'ich-studio',
    spaces: [
      { id: 'ich-main', name: 'Main Sabha Hall', capacity: 320, sqft: 3400, minHours: 4, ratePerHour: 2400, box: { x: -1.8, z: -0.6, w: 2.6, d: 2.2, h: 1.35, color: '#b85032' } },
      { id: 'ich-mini', name: 'Mini Hall', capacity: 150, sqft: 1650, minHours: 3, ratePerHour: 1400, box: { x: 1.2, z: -0.8, w: 1.8, d: 1.6, h: 1.05, color: '#2b5b4e' } },
      { id: 'ich-studio', name: 'Studio Room', capacity: 60, sqft: 820, minHours: 2, ratePerHour: 900, box: { x: 1.2, z: 1.1, w: 1.8, d: 1.2, h: 0.85, color: '#c88a36' } }
    ]
  },
  {
    id: 'gandhi-bhavan-annexe',
    name: 'Gandhi Bhavan Annexe',
    locality: 'Jayanagar 4th Block',
    city: 'Bengaluru',
    address: '11th Main Road, 4th Block, Jayanagar, Bengaluru 560011',
    lat: 12.9279,
    lng: 77.5838,
    verifiedOwner: true,
    rating: 4.7,
    reviewCount: 38,
    opensAt: '06:30',
    closesAt: '22:00',
    photo: 'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Open courtyard', 'Generator backup', 'Dining area', 'Wheelchair ramp', 'PA system'],
    discounts: { weekdayPct: 10, longSessionPct: 8, bookAheadPct: 9 },
    owner: { name: 'Srinivas Murthy', phone: '+91 98450 77812', email: 'desk@gandhibhavan.example' },
    workedExampleSpaceId: 'gba-courtyard',
    spaces: [
      { id: 'gba-main', name: 'Main Auditorium', capacity: 400, sqft: 4100, minHours: 4, ratePerHour: 2600, box: { x: -1.7, z: -0.7, w: 2.5, d: 2.3, h: 1.45, color: '#b85032' } },
      { id: 'gba-courtyard', name: 'Open Courtyard', capacity: 180, sqft: 2200, minHours: 3, ratePerHour: 1200, box: { x: 1.3, z: -0.5, w: 2.0, d: 2.2, h: 0.45, color: '#4d7c5b' } },
      { id: 'gba-seminar', name: 'Seminar Room', capacity: 70, sqft: 900, minHours: 2, ratePerHour: 950, box: { x: -1.7, z: 1.6, w: 1.7, d: 1.1, h: 0.9, color: '#c88a36' } }
    ]
  },
  {
    id: 'shanti-kuteera',
    name: 'Shanti Kuteera',
    locality: 'Malleshwaram 8th Cross',
    city: 'Bengaluru',
    address: '8th Cross, Sampige Road, Malleshwaram, Bengaluru 560003',
    lat: 13.0031,
    lng: 77.5643,
    verifiedOwner: true,
    rating: 4.9,
    reviewCount: 54,
    opensAt: '07:00',
    closesAt: '21:30',
    photo: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Heritage courtyard', 'Catering kitchen', 'Bridal suite', 'Valet parking', 'CCTV'],
    discounts: { weekdayPct: 12, longSessionPct: 10, bookAheadPct: 8 },
    owner: { name: 'Meenakshi Hegde', phone: '+91 99001 44510', email: 'bookings@shantikuteera.example' },
    workedExampleSpaceId: 'sk-lawn',
    spaces: [
      { id: 'sk-mandap', name: 'Kalyana Mandap', capacity: 450, sqft: 4600, minHours: 4, ratePerHour: 2900, box: { x: -1.8, z: -0.6, w: 2.6, d: 2.4, h: 1.4, color: '#b85032' } },
      { id: 'sk-lawn', name: 'Banyan Lawn', capacity: 220, sqft: 2800, minHours: 3, ratePerHour: 1500, box: { x: 1.3, z: -0.6, w: 2.1, d: 2.4, h: 0.35, color: '#3b7a57' } },
      { id: 'sk-dining', name: 'Dining Hall', capacity: 160, sqft: 1700, minHours: 3, ratePerHour: 1100, box: { x: -0.2, z: 1.8, w: 3.4, d: 1.1, h: 0.85, color: '#7c624c' } }
    ]
  },
  {
    id: 'harmony-convention-centre',
    name: 'Harmony Convention Centre',
    locality: 'HSR Layout Sector 2',
    city: 'Bengaluru',
    address: '27th Main Road, Sector 2, HSR Layout, Bengaluru 560102',
    lat: 12.9121,
    lng: 77.6446,
    verifiedOwner: true,
    rating: 4.6,
    reviewCount: 29,
    opensAt: '08:00',
    closesAt: '23:00',
    photo: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
    amenities: ['Central AC', 'LED wall', 'Projector', 'Basement parking', 'Lift', 'High-speed Wi-Fi'],
    discounts: { weekdayPct: 10, longSessionPct: 10, bookAheadPct: 10 },
    owner: { name: 'Arjun Nair', phone: '+91 98862 31900', email: 'arjun@harmonyhsr.example' },
    workedExampleSpaceId: 'hcc-grand',
    spaces: [
      { id: 'hcc-grand', name: 'Grand Hall', capacity: 600, sqft: 6200, minHours: 4, ratePerHour: 3600, box: { x: -1.6, z: -0.7, w: 2.8, d: 2.4, h: 1.55, color: '#b85032' } },
      { id: 'hcc-board', name: 'Conference Suite', capacity: 90, sqft: 1100, minHours: 2, ratePerHour: 1300, box: { x: 1.5, z: -0.9, w: 1.7, d: 1.3, h: 1.0, color: '#2b5b4e' } },
      { id: 'hcc-terrace', name: 'Sky Terrace', capacity: 180, sqft: 2100, minHours: 3, ratePerHour: 1750, box: { x: 1.5, z: 0.9, w: 1.7, d: 1.6, h: 0.55, color: '#c88a36' } },
      { id: 'hcc-workshop', name: 'Workshop Pod', capacity: 45, sqft: 620, minHours: 2, ratePerHour: 900, box: { x: -1.6, z: 1.8, w: 1.6, d: 1.0, h: 0.85, color: '#6b7280' } }
    ]
  },
  {
    id: 'nava-vista-community-hall',
    name: 'Nava Vista Community Hall',
    locality: 'Whitefield Main Road',
    city: 'Bengaluru',
    address: 'ITPL Main Road, Brookefield, Whitefield, Bengaluru 560066',
    lat: 12.9698,
    lng: 77.7160,
    verifiedOwner: true,
    rating: 4.7,
    reviewCount: 31,
    opensAt: '07:00',
    closesAt: '22:30',
    photo: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
    amenities: ['AC', 'Garden lawn', 'Parking (40 cars)', 'Stage lighting', 'Generator backup'],
    discounts: { weekdayPct: 14, longSessionPct: 8, bookAheadPct: 8 },
    owner: { name: 'Prakash Kulkarni', phone: '+91 97400 88211', email: 'hello@navavista.example' },
    workedExampleSpaceId: 'nv-mini',
    spaces: [
      { id: 'nv-main', name: 'Vista Main Hall', capacity: 350, sqft: 3800, minHours: 4, ratePerHour: 2300, box: { x: -1.6, z: -0.6, w: 2.5, d: 2.2, h: 1.35, color: '#b85032' } },
      { id: 'nv-mini', name: 'Vista Mini Hall', capacity: 120, sqft: 1400, minHours: 3, ratePerHour: 1150, box: { x: 1.3, z: -0.6, w: 1.8, d: 1.5, h: 1.0, color: '#2b5b4e' } },
      { id: 'nv-lawn', name: 'Garden Courtyard', capacity: 200, sqft: 2500, minHours: 3, ratePerHour: 1450, box: { x: 0.0, z: 1.6, w: 3.6, d: 1.2, h: 0.4, color: '#4d7c5b' } }
    ]
  }
];

const HALLS_STORAGE_KEY = 'sabha_custom_halls_v1';
const BOOKINGS_STORAGE_KEY = 'sabha_bookings_v1';

export function getCustomHalls() {
  try {
    const raw = localStorage.getItem(HALLS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomHall(hall) {
  const existing = getCustomHalls();
  const next = [hall, ...existing];
  localStorage.setItem(HALLS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function getAllHalls() {
  return [...getCustomHalls(), ...INITIAL_HALLS];
}

export function getBookings() {
  try {
    const raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveBooking(booking) {
  const existing = getBookings();
  const next = [booking, ...existing];
  localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
