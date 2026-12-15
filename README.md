# Skyline - City Weather Explorer

A small weather app: type a city, get the conditions right now, an hourly temperature curve for the next 24 hours, and a seven-day outlook. Built with plain HTML, CSS and JavaScript - no frameworks, no build step.

**Live:** https://mohamed-esmat-soliman.github.io/skyline-weather/

## Run it locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## What it does

- **Search any city** by name. The geocoding service returns several places, so the app loads the closest match and lists the others ("Cairo, Egypt" / "Cairo, United States") as buttons you can switch to.
- **Current conditions**: temperature, what it feels like, humidity, wind and the chance of rain, with an icon for the weather code.
- **Hourly curve**: the next 24 hours drawn on a `<canvas>` - a line, a soft fill under it, a marker every six hours, and labels for the high and low.
- **Seven days**: high, low, rain chance and an icon per day.
- **°C / °F toggle** that re-renders everything without a new request, and remembers the choice.
- **Recent searches** kept in `localStorage`; click one to load it again.

## The three states that matter

This project was mostly an exercise in handling a network that doesn't always work:

- **Loading** - the results panel shows a shimmering skeleton while the request is in flight, and the search button is disabled.
- **Empty** - a search that matches nothing says so, and suggests adding the country name.
- **Error** - a failed or slow request (12-second timeout via `AbortController`) shows a message and a *Try again* button that re-runs the same search.

## How it works

`app.js` keeps one small `state` object (unit, place, weather, matches, recent, current view). Every user action updates state and calls a render function; nothing reads the DOM to work out what to show.

```js
const state = { unit, place, weather, matches, recent, view };
```

- `searchCity(name)` → geocoding request → `loadForecast(place)` → forecast request → `renderWeather()`.
- `setView('loading' | 'ready' | 'empty' | 'error')` decides which section is visible.
- `drawChart()` reads the hourly arrays, maps temperatures to canvas coordinates and draws with the 2D context. It scales for the device pixel ratio so the line isn't blurry on a phone.

## Data

Weather and geocoding by [Open-Meteo](https://open-meteo.com/). No API key, no sign-up, CORS enabled. Please keep the attribution in the footer if you reuse this.

## Concepts this covers

- `fetch` with query strings, `async`/`await` and `try`/`catch`
- `AbortController` for a request timeout
- three UI states: loading skeleton, empty result, error with retry
- rendering the DOM with `createElement` instead of HTML strings
- drawing on `<canvas>` with the 2D context, and scaling for device pixel ratio
- `localStorage` for the unit choice and recent searches
- reading a JSON API whose shape you did not design

## What I'd add next

- Geolocation ("use my location") with a fallback to search.
- Remember the last city and load it on open.
- A proper multi-day chart instead of the seven-row list.

## Honest note

This is a learning build, written with help while studying. It is practice work, not production code, and I'm not claiming professional experience from it.
