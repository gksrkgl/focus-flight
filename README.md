# Focus Flight

An English-language study timer that turns focused time into progress on a simulated flight.

## How it works

1. Choose departure and arrival airports. The app fills an editable estimated duration for any pair in the list. Enter your own duration for custom cities.
2. Board and select **Start focus**. The analog clock shows local time. The main digital display shows elapsed focus time, with the remaining flight time underneath.
3. Study continuously or pause whenever needed. After 60 minutes paused, the cabin warns of turbulence. After 120 minutes, the flight ends with a descent and crash message. **Cancel flight** ends an active or paused flight after confirmation.
4. Focus streaks unlock meals at 25, 50, 100, and 150 minutes and seat upgrades at 75, 100, and 150 minutes. Pausing starts a new streak on resumption. The cabin and dashboard change colors when the seat is upgraded.
5. Arrivals earn up to 25% of the approximate great-circle distance in miles. Shortening the flight below its estimate reduces the award proportionally. Cancelled and crashed flights and custom routes without coordinates earn zero miles.
6. Expand Recent arrivals to scroll through the latest eight arrivals, newest first. Redeem 1,500 miles for Premium Economy, 4,500 for Business, or 9,000 for First on the current flight. Redemptions apply immediately and are not refunded upon cancellation.

Routes, times, awards, and prices are part of the simulation. The basic route duration model uses a 500 mph cruise estimate plus 25 minutes, rounded up to five minutes. Some routes from Incheon use preset estimates. A running flight can reach its destination while the page is closed. The current flight and mileage account are saved in the same browser.

## Local run

Open `index.html` from the extracted folder, or run `python3 -m http.server 8000` from that folder and visit http://localhost:8000. No dependencies or build command are required.

## Source files

- `index.html` — dashboard layout
- `style.css` — cabin animations, class themes, and responsive layout
- `flight.js` — flight timer and state transitions
- `cabin.js` — airports, estimates, mileage calculations, meals, and canvas globe
- `script.js` — controls, rendering, and browser storage

## References

- [Tokyo route estimate](https://www.flightconnections.com/flights-from-icn-to-hnd)
- [Incheon route estimates](https://www.flightsfrom.com/ICN/destinations)
- [Example of distance-based accrual rates](https://www.singaporeair.com/content/dam/sia/web-assets/pdfs/ppsclub-krisflyer/charts/KFOALLevels_2Jun2026version.pdf)

## Deployment

Vercel deployment URL: https://focus-flight-livid.vercel.app
