'use strict';

/* Skyline — city weather explorer.
   Data: Open-Meteo (geocoding + forecast), no API key.
   Everything here is plain JavaScript: one small state object, a few
   render functions, and fetch calls with loading, empty and error states. */

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const RECENT_KEY = 'skyline.recent';
const UNIT_KEY = 'skyline.unit';
const REQUEST_TIMEOUT = 12000;
const MAX_RECENT = 6;

const state = {
  unit: localStorage.getItem(UNIT_KEY) === 'f' ? 'f' : 'c',
  place: null,
  weather: null,
  matches: [],
  recent: readRecent(),
  view: 'idle' // idle | loading | ready | empty | error
};

const el = {
  form: document.getElementById('search-form'),
  input: document.getElementById('city-input'),
  status: document.getElementById('status'),
  recentList: document.getElementById('recent-list'),
  matches: document.getElementById('matches'),
  panel: document.getElementById('panel'),
  emptyState: document.getElementById('empty-state'),
  emptyText: document.getElementById('empty-text'),
  errorState: document.getElementById('error-state'),
  errorText: document.getElementById('error-text'),
  retryBtn: document.getElementById('retry-btn'),
  placeName: document.getElementById('place-name'),
  placeMeta: document.getElementById('place-meta'),
  localTime: document.getElementById('local-time'),
  currentIcon: document.getElementById('current-icon'),
  tempValue: document.getElementById('temp-value'),
  tempUnit: document.getElementById('temp-unit'),
  condition: document.getElementById('condition'),
  feels: document.getElementById('feels'),
  humidity: document.getElementById('humidity'),
  wind: document.getElementById('wind'),
  rain: document.getElementById('rain'),
  canvas: document.getElementById('hourly-chart'),
  chartMin: document.getElementById('chart-min'),
  chartMax: document.getElementById('chart-max'),
  weekList: document.getElementById('week-list'),
  unitButtons: Array.from(document.querySelectorAll('.unit-option'))
};

/* ---------- weather codes ---------- */

const ICONS = {
  sun: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="32" cy="32" r="11" fill="currentColor" stroke="none"/><path d="M32 6v7M32 51v7M6 32h7M51 32h7M13.6 13.6l5 5M45.4 45.4l5 5M50.4 13.6l-5 5M18.6 45.4l-5 5"/></svg>',
  cloudSun: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="24" cy="24" r="9" fill="currentColor" stroke="none" opacity=".9"/><path d="M24 6v5M8 24h5M12.7 12.7l3.5 3.5" opacity=".9"/><path d="M22 50a9 9 0 0 1 1.8-17.8A11 11 0 0 1 45 35.4 8.3 8.3 0 0 1 43.5 50Z" fill="#0b1220"/></svg>',
  cloud: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"><path d="M18 48a10 10 0 0 1 2-19.8A12 12 0 0 1 44 31.6 9 9 0 0 1 43 48Z"/></svg>',
  fog: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 34a9 9 0 0 1 2-17.8A11 11 0 0 1 42 19a8 8 0 0 1 1 15"/><path d="M12 44h40M16 52h32"/></svg>',
  drizzle: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 36a9 9 0 0 1 2-17.8A11 11 0 0 1 42 21a8 8 0 0 1 1 15Z"/><path d="M24 44v4M32 46v4M40 44v4"/></svg>',
  rain: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 34a9 9 0 0 1 2-17.8A11 11 0 0 1 42 19a8 8 0 0 1 1 15Z"/><path d="M24 42l-3 8M34 42l-3 8M44 42l-3 8"/></svg>',
  snow: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 34a9 9 0 0 1 2-17.8A11 11 0 0 1 42 19a8 8 0 0 1 1 15Z"/><path d="M24 43v8M20.5 45l7 4M27.5 45l-7 4M40 43v8M36.5 45l7 4M43.5 45l-7 4"/></svg>',
  storm: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 32a9 9 0 0 1 2-17.8A11 11 0 0 1 42 17a8 8 0 0 1 1 15Z"/><path d="M33 36l-6 10h7l-3 9 10-12h-7l3-7Z" fill="currentColor" stroke="none"/></svg>'
};

function describe(code) {
  if (code === 0) return { label: 'Clear sky', icon: 'sun' };
  if (code === 1) return { label: 'Mainly clear', icon: 'sun' };
  if (code === 2) return { label: 'Partly cloudy', icon: 'cloudSun' };
  if (code === 3) return { label: 'Overcast', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Fog', icon: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: 'drizzle' };
  if (code >= 61 && code <= 67) return { label: 'Rain', icon: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Snow', icon: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Rain showers', icon: 'rain' };
  if (code === 85 || code === 86) return { label: 'Snow showers', icon: 'snow' };
  if (code >= 95) return { label: 'Thunderstorm', icon: 'storm' };
  return { label: 'Unknown', icon: 'cloud' };
}

/* ---------- formatting helpers ---------- */

function toDisplay(celsius) {
  return state.unit === 'f' ? celsius * 9 / 5 + 32 : celsius;
}

function formatTemp(celsius) {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return '—';
  return Math.round(toDisplay(celsius)) + '°';
}

function formatWind(kmh) {
  if (state.unit === 'f') {
    const mph = Math.round(kmh * 0.621371);
    return mph + ' mph';
  }
  return Math.round(kmh) + ' km/h';
}

function placeLabel(place) {
  const parts = [place.name];
  if (place.admin1 && place.admin1 !== place.name) parts.push(place.admin1);
  if (place.country) parts.push(place.country);
  return parts.join(', ');
}

function shortPlace(place) {
  return place.country ? place.name + ', ' + place.country : place.name;
}

/* ---------- recent searches ---------- */

function readRecent() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX_RECENT) : [];
  } catch (error) {
    return [];
  }
}

function rememberPlace(place) {
  const entry = {
    name: place.name,
    admin1: place.admin1 || '',
    country: place.country || '',
    country_code: place.country_code || '',
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone || 'auto'
  };
  state.recent = [entry].concat(
    state.recent.filter(function (item) {
      return !(item.latitude === entry.latitude && item.longitude === entry.longitude);
    })
  ).slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(state.recent));
  } catch (error) {
    /* storage full or blocked: the list just won't persist */
  }
  renderRecent();
}

function renderRecent() {
  el.recentList.innerHTML = '';
  if (!state.recent.length) {
    el.recentList.hidden = true;
    return;
  }
  state.recent.forEach(function (place) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = shortPlace(place);
    button.addEventListener('click', function () {
      loadForecast(place);
    });
    item.appendChild(button);
    el.recentList.appendChild(item);
  });
  el.recentList.hidden = false;
}

/* ---------- view state ---------- */

function setStatus(text, isError) {
  el.status.textContent = text || '';
  el.status.classList.toggle('is-error', Boolean(isError));
}

function showPanel(show) {
  el.panel.hidden = !show;
  if (show) el.panel.classList.remove('skeleton');
}

function setView(view) {
  state.view = view;
  el.emptyState.hidden = view !== 'empty';
  el.errorState.hidden = view !== 'error';
  showPanel(view === 'ready' || view === 'loading');
  if (view === 'loading') el.panel.classList.add('skeleton');
  else el.panel.classList.remove('skeleton');
}

function renderMatches() {
  el.matches.innerHTML = '';
  if (state.matches.length < 2) {
    el.matches.hidden = true;
    return;
  }
  const box = document.createElement('div');
  box.className = 'card matches-inner';
  const label = document.createElement('span');
  label.className = 'matches-label';
  label.textContent = 'Other places called that:';
  box.appendChild(label);

  state.matches.slice(1).forEach(function (place) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = placeLabel(place);
    button.addEventListener('click', function () {
      loadForecast(place);
    });
    box.appendChild(button);
  });
  el.matches.appendChild(box);
  el.matches.hidden = false;
}

/* ---------- data ---------- */

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error('Weather service returned ' + response.status);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function searchCity(query) {
  const name = query.trim();
  if (!name) {
    setStatus('Type a city name first.', true);
    el.input.focus();
    return;
  }

  setStatus('Looking up “' + name + '”…');
  setView('loading');
  el.matches.hidden = true;
  state.place = null;

  let data;
  try {
    const url = GEO_URL + '?name=' + encodeURIComponent(name) + '&count=6&language=en&format=json';
    data = await fetchJson(url);
  } catch (error) {
    showError(error);
    return;
  }

  const results = (data && data.results) || [];
  if (!results.length) {
    state.matches = [];
    el.emptyText.textContent = 'Nothing matches “' + name + '”. Try a different spelling, or add the country: “Alexandria, Egypt”.';
    setStatus('');
    setView('empty');
    return;
  }

  state.matches = results;
  await loadForecast(results[0]);
}

async function loadForecast(place) {
  state.place = place;
  state.matches = state.matches.length ? state.matches : [place];
  setView('loading');
  setStatus('Loading weather for ' + shortPlace(place) + '…');

  const url = FORECAST_URL +
    '?latitude=' + place.latitude +
    '&longitude=' + place.longitude +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code' +
    '&hourly=temperature_2m,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=' + encodeURIComponent(place.timezone || 'auto') +
    '&forecast_days=7';

  let data;
  try {
    data = await fetchJson(url);
  } catch (error) {
    showError(error);
    return;
  }

  if (!data || !data.current || !data.daily) {
    showError(new Error('Unexpected response from the weather service'));
    return;
  }

  state.weather = data;
  rememberPlace(place);
  setView('ready'); // show the panel first, so the canvas knows its real width
  renderWeather();
  renderMatches();
  setStatus('');
}

function showError(error) {
  const message = error && error.name === 'AbortError'
    ? 'The weather service took too long to answer. Try again.'
    : 'The weather service didn’t answer. Check your connection and try again.';
  el.errorText.textContent = message;
  setStatus(message, true);
  setView('error');
}

/* ---------- render ---------- */

function renderWeather() {
  const weather = state.weather;
  const place = state.place;
  const current = weather.current;
  const now = describe(current.weather_code);

  el.placeName.textContent = place.name;
  el.placeMeta.textContent = placeLabel(place).replace(place.name + ', ', '');
  el.localTime.textContent = 'Local time ' + current.time.slice(11, 16);
  el.currentIcon.innerHTML = ICONS[now.icon];
  el.tempValue.textContent = Math.round(toDisplay(current.temperature_2m));
  el.tempUnit.textContent = state.unit === 'f' ? '°F' : '°C';
  el.condition.textContent = now.label;
  el.feels.textContent = formatTemp(current.apparent_temperature);
  el.humidity.textContent = Math.round(current.relative_humidity_2m) + '%';
  el.wind.textContent = formatWind(current.wind_speed_10m);
  el.rain.textContent = rainChanceToday() + '%';

  renderWeek();
  drawChart();
}

function rainChanceToday() {
  const chances = state.weather.daily.precipitation_probability_max;
  return chances && chances.length ? Math.round(chances[0]) : 0;
}

function renderWeek() {
  const daily = state.weather.daily;
  el.weekList.innerHTML = '';

  daily.time.forEach(function (iso, index) {
    const date = new Date(iso + 'T12:00:00');
    const code = describe(daily.weather_code[index]);
    const rain = daily.precipitation_probability_max[index];

    const row = document.createElement('li');
    row.className = 'week-row';

    const day = document.createElement('span');
    day.className = 'week-day';
    day.textContent = index === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' });

    const icon = document.createElement('span');
    icon.className = 'week-icon';
    icon.innerHTML = ICONS[code.icon];
    icon.setAttribute('aria-hidden', 'true');
    icon.title = code.label;

    const rainEl = document.createElement('span');
    rainEl.className = 'week-rain';
    rainEl.textContent = rain === null || rain === undefined ? '' : rain + '%';

    const temps = document.createElement('span');
    temps.className = 'week-temps';
    const high = Math.round(toDisplay(daily.temperature_2m_max[index]));
    const low = Math.round(toDisplay(daily.temperature_2m_min[index]));
    temps.innerHTML = '<span class="hi">' + high + '°</span> <span class="lo">' + low + '°</span>';

    row.append(day, icon, rainEl, temps);
    el.weekList.appendChild(row);
  });
}

function hourlySlice() {
  const weather = state.weather;
  const times = weather.hourly.time;
  const start = new Date(weather.current.time);
  start.setMinutes(0, 0, 0);

  let index = times.findIndex(function (iso) {
    return new Date(iso) >= start;
  });
  if (index < 0) index = 0;

  return {
    labels: times.slice(index, index + 24),
    values: weather.hourly.temperature_2m.slice(index, index + 24)
  };
}

function drawChart() {
  const canvas = el.canvas;
  const context = canvas.getContext('2d');
  if (!context) return;

  const slice = hourlySlice();
  const values = slice.values.filter(function (value) { return typeof value === 'number'; });
  if (!values.length) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssWidth = canvas.clientWidth;

  // if the panel is still hidden the canvas has no width yet: draw next frame
  if (cssWidth < 40) {
    window.requestAnimationFrame(drawChart);
    return;
  }
  const cssHeight = 180;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, cssWidth, cssHeight);

  const padTop = 26;
  const padBottom = 26;
  const padX = 10;
  const plotHeight = cssHeight - padTop - padBottom;
  const min = Math.min.apply(null, values);
  const max = Math.max.apply(null, values);
  const span = Math.max(max - min, 1);

  const points = values.map(function (value, index) {
    const x = padX + (index / Math.max(values.length - 1, 1)) * (cssWidth - padX * 2);
    const y = padTop + (1 - (value - min) / span) * plotHeight;
    return { x: x, y: y, value: value };
  });

  // soft area under the curve
  const gradient = context.createLinearGradient(0, padTop, 0, padTop + plotHeight);
  gradient.addColorStop(0, 'rgba(124, 196, 255, 0.32)');
  gradient.addColorStop(1, 'rgba(124, 196, 255, 0)');
  context.beginPath();
  context.moveTo(points[0].x, padTop + plotHeight);
  points.forEach(function (point) { context.lineTo(point.x, point.y); });
  context.lineTo(points[points.length - 1].x, padTop + plotHeight);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  // the line
  context.beginPath();
  points.forEach(function (point, index) {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.lineWidth = 2.4;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = '#7cc4ff';
  context.stroke();

  // a marker every six hours, with hour labels only where they fit
  context.font = '600 11px ui-sans-serif, system-ui, sans-serif';
  context.textAlign = 'center';
  let lastLabelX = -Infinity;
  points.forEach(function (point, index) {
    if (index % 6 !== 0) return;

    context.beginPath();
    context.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
    context.fillStyle = '#7cc4ff';
    context.fill();

    const label = slice.labels[index].slice(11, 16);
    const labelX = Math.min(Math.max(point.x, 22), cssWidth - 22);
    if (labelX - lastLabelX < 52) return;
    lastLabelX = labelX;
    context.fillStyle = '#9fb0c9';
    context.fillText(label, labelX, padTop + plotHeight + 18);
  });

  // label the high point inside the chart (the low is in the legend below),
  // on a small dark pill so it stays readable over the fill
  const hottest = points.reduce(function (best, point) { return point.value > best.value ? point : best; }, points[0]);
  const peakLabel = formatTemp(hottest.value);
  const peakX = Math.min(Math.max(hottest.x, 26), cssWidth - 26);
  const peakY = Math.max(hottest.y - 12, 14);
  const pillWidth = context.measureText(peakLabel).width + 14;

  context.fillStyle = 'rgba(11, 18, 32, 0.8)';
  context.beginPath();
  if (typeof context.roundRect === 'function') {
    context.roundRect(peakX - pillWidth / 2, peakY - 13, pillWidth, 18, 9);
  } else {
    context.rect(peakX - pillWidth / 2, peakY - 13, pillWidth, 18);
  }
  context.fill();

  context.fillStyle = '#eef4ff';
  context.fillText(peakLabel, peakX, peakY);

  el.chartMin.textContent = 'Low ' + formatTemp(min);
  el.chartMax.textContent = 'High ' + formatTemp(max);
}

/* ---------- units ---------- */

function setUnit(unit) {
  state.unit = unit;
  localStorage.setItem(UNIT_KEY, unit);
  el.unitButtons.forEach(function (button) {
    button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
  });
  if (state.weather) {
    renderWeather();
  }
}

/* ---------- events ---------- */

el.form.addEventListener('submit', function (event) {
  event.preventDefault();
  searchCity(el.input.value);
});

el.retryBtn.addEventListener('click', function () {
  if (state.place) loadForecast(state.place);
  else searchCity(el.input.value);
});

el.unitButtons.forEach(function (button) {
  button.addEventListener('click', function () {
    setUnit(button.dataset.unit);
  });
});

let resizeTimer = null;
window.addEventListener('resize', function () {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    if (state.weather) drawChart();
  }, 150);
});

/* ---------- start ---------- */

setUnit(state.unit);
renderRecent();
el.input.value = '';
setStatus('');
setView('idle');
el.panel.hidden = true;
