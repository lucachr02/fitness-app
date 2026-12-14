// Wetter zum Lauf über Open-Meteo (kostenlos, ohne Anmeldung)
import { D } from './store.js';
import { dayKey, fromKey, pad } from './util.js';

const CODES = {
  0: ['☀️', 'Klar'], 1: ['🌤️', 'Überwiegend klar'], 2: ['⛅', 'Teils bewölkt'], 3: ['☁️', 'Bewölkt'],
  45: ['🌫️', 'Nebel'], 48: ['🌫️', 'Reifnebel'],
  51: ['🌦️', 'Leichter Niesel'], 53: ['🌦️', 'Niesel'], 55: ['🌧️', 'Starker Niesel'],
  56: ['🌧️', 'Gefrierender Niesel'], 57: ['🌧️', 'Gefrierender Niesel'],
  61: ['🌧️', 'Leichter Regen'], 63: ['🌧️', 'Regen'], 65: ['🌧️', 'Starker Regen'],
  66: ['🌧️', 'Gefrierender Regen'], 67: ['🌧️', 'Gefrierender Regen'],
  71: ['🌨️', 'Leichter Schnee'], 73: ['🌨️', 'Schnee'], 75: ['❄️', 'Starker Schnee'], 77: ['🌨️', 'Schneegriesel'],
  80: ['🌦️', 'Regenschauer'], 81: ['🌧️', 'Regenschauer'], 82: ['⛈️', 'Heftige Schauer'],
  85: ['🌨️', 'Schneeschauer'], 86: ['🌨️', 'Schneeschauer'],
  95: ['⛈️', 'Gewitter'], 96: ['⛈️', 'Gewitter mit Hagel'], 99: ['⛈️', 'Gewitter mit Hagel'],
};

export const weatherOn = () => (D.settings.weather?.mode || 'off') !== 'off';

export function weatherShort(w) {
  if (!w || w.t == null) return '';
  return `${(CODES[w.code] || ['🌡️'])[0]} ${Math.round(w.t)}°`;
}
export function weatherLong(w) {
  if (!w || w.t == null) return '';
  const [ico, txt] = CODES[w.code] || ['🌡️', ''];
  return `${ico} ${txt} · ${Math.round(w.t)} °C${w.wind != null ? ` · Wind ${Math.round(w.wind)} km/h` : ''}${w.hum != null ? ` · ${Math.round(w.hum)} % Luftfeuchte` : ''}`;
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

function position() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Kein Standort verfügbar')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => reject(new Error('Standort nicht freigegeben')),
      { timeout: 10000, maximumAge: 30 * 60 * 1000 },
    );
  });
}

async function location() {
  const s = D.settings.weather || { mode: 'off' };
  if (s.mode === 'city' && s.lat != null) return { lat: s.lat, lon: s.lon };
  if (s.mode === 'gps') return position();
  throw new Error('Kein Ort eingestellt');
}

// Wetter für Datum ("YYYY-MM-DD") und Uhrzeit ("HH:MM")
export async function fetchWeather(date, time) {
  const loc = await location();
  const daysAgo = Math.round((fromKey(dayKey()) - fromKey(date)) / 864e5);
  if (daysAgo < -14) throw new Error('Zu weit in der Zukunft');
  const base = daysAgo > 80 ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  const url = `${base}?latitude=${loc.lat.toFixed(3)}&longitude=${loc.lon.toFixed(3)}`
    + '&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m'
    + `&timezone=auto&start_date=${date}&end_date=${date}`;
  const res = await withTimeout(fetch(url), 10000);
  if (!res.ok) throw new Error('Wetterdienst nicht erreichbar');
  const j = await res.json();
  const h = j.hourly;
  if (!h || !h.time) throw new Error('Keine Wetterdaten');
  const hour = time ? pad(parseInt(time, 10) || 0) : '12';
  let i = h.time.findIndex((t) => t.slice(11, 13) === hour);
  if (i < 0) i = Math.min(12, h.time.length - 1);
  const w = { t: h.temperature_2m?.[i], code: h.weather_code?.[i], wind: h.wind_speed_10m?.[i], hum: h.relative_humidity_2m?.[i] };
  if (w.t == null) throw new Error('Für diesen Tag gibt es noch keine Wetterdaten');
  return w;
}

export async function geocode(q) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=de&format=json`;
  const res = await withTimeout(fetch(url), 10000);
  if (!res.ok) throw new Error('Suche fehlgeschlagen');
  const j = await res.json();
  return (j.results || []).map((r) => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}
