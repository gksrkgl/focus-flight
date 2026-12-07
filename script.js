"use strict";

const storageKey = "focus-flight-v1";
const { minute } = Flight;
const byId = (id) => document.getElementById(id);
const form = byId("route-form");
const select = byId("route");
const origin = byId("origin");
const originName = byId("origin-name");
const cabinView = byId("cabin-view");
const fallbackOrigin = Cabin.airports[0];
let mapKey = "";
let activeMeal = -1;
let crashSince = null;
let crashAcknowledged = false;
let arrivalAcknowledged = false;
const destination = byId("destination");
const duration = byId("duration");
const startButton = byId("start");
const pauseButton = byId("pause");
const changeButton = byId("change-route");
const situations = [
  ["I keep checking my phone", "Put it face down and out of reach. Open one page before you check it again."],
  ["I don’t know where to start", "Find the next deadline and open the file you’ll need for it."],
  ["This feels too hard", "Write down one thing you understand and one question you could ask."],
  ["I’m too tired", "Stand up, stretch, and have some water. Then try reading the first heading."],
  ["I’m behind and panicking", "Pick the one task that matters most today. You can take it one piece at a time."],
  ["My mind keeps wandering", "Write the distracting thought on a scrap of paper and come back to it after the block."],
  ["I’m afraid of getting it wrong", "Try a rough first answer. You can fix it once you have something on the page."],
  ["I’d rather do anything else", "Set the material in front of you and read one sentence. Starting counts."]
];

const upgrades = [
  { title: "Premium economy", cost: 1500 },
  { title: "Business class", cost: 4500 },
  { title: "First class", cost: 9000 }
];
const seatTiers = ["Economy", ...upgrades.map(({ title }) => title)];
const cancelButton = byId("cancel-flight");
let account = { miles: 0, history: [] };
let flight = null;
let renderedHistory = null;
let upgradeFeedback = "";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.version === 2) {
      flight = saved.flight;
      account = saved.account;
    } else if (saved?.route && Number.isFinite(saved.focused)) {
      flight = saved;
      if (flight.phase === "focus") flight.deadline = flight.segmentStart + flight.route.minutes * minute - flight.focused;
      if (flight.phase === "break") flight.phase = "ready";
    }
  } catch {
    // The simulation remains usable without browser storage.
  }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ version: 2, flight, account }));
  } catch {
    // Keep the current session in memory if storage is unavailable.
  }
}

load();

function currentTier(now) {
  if (!flight) return 0;
  const streak = Math.max(flight.bestStreak, flight.streak + Flight.liveTime(flight, now)) / minute;
  const earned = streak >= 150 ? 3 : streak >= 100 ? 2 : streak >= 75 ? 1 : 0;
  return Math.max(earned, flight.paidTier ?? 0);
}

function recordArrival(from, to, now) {
  if (flight.phase !== "arrived" || flight.arrivalRecorded) return;
  const miles = Cabin.awardMiles(from, to, flight.route.minutes);
  flight.arrivalRecorded = true;
  flight.awardedMiles = miles;
  account.miles += miles;
  account.history = [{ from: from.name, to: to.name, miles, date: now }, ...account.history].slice(0, 8);
  save();
}

function renderAccount(now) {
  put("mile-balance", account.miles.toLocaleString() + " miles");
  byId("empty-log").hidden = account.history.length > 0;
  byId("recent-flights").hidden = account.history.length === 0;
  if (renderedHistory !== account.history) {
    byId("recent-flights").replaceChildren(...account.history.map((entry) => {
      const row = document.createElement("li");
      const route = document.createElement("strong");
      const miles = document.createElement("span");
      route.textContent = entry.from + " → " + entry.to;
      miles.textContent = "+" + entry.miles.toLocaleString() + " mi";
      row.append(route, miles);
      return row;
    }));
    renderedHistory = account.history;
  }

  const active = flight && (flight.phase === "ready" || flight.phase === "focus");
  for (const [index, button] of Array.from(byId("upgrade-options").children).entries()) {
    button.disabled = !active || currentTier(now) >= index + 1 || account.miles < upgrades[index].cost;
  }
  put("upgrade-note", upgradeFeedback || (active
    ? "Spend miles on this flight for an instant upgrade."
    : "Board a flight to redeem miles."));
}

function put(id, value) {
  const element = byId(id);
  if (element.textContent !== value) element.textContent = value;
}

function timeText(ms, rounding = Math.ceil) {
  const seconds = rounding(Math.max(0, ms) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const tail = String(minutes).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  return hours ? hours + ":" + tail : tail;
}

function minutesText(total) {
  const hours = Math.floor(total / 60);
  return hours ? hours + "h " + (total % 60) + "m" : total + "m";
}

function buildCards() {
  for (const [title, advice] of situations) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "flip";
    card.setAttribute("aria-pressed", "false");
    const front = document.createElement("span");
    front.className = "face front";
    front.textContent = title;
    const back = document.createElement("span");
    back.className = "face back";
    back.textContent = advice;
    back.setAttribute("aria-hidden", "true");
    card.append(front, back);
    card.addEventListener("click", () => {
      const flipped = card.classList.toggle("flipped");
      front.setAttribute("aria-hidden", String(flipped));
      back.setAttribute("aria-hidden", String(!flipped));
      card.setAttribute("aria-pressed", String(flipped));
    });
    byId("cards").append(card);
  }
}

function renderRewards(streakMinutes) {
  const unlocked = Flight.rewards.filter((reward) => streakMinutes >= reward.minutes);
  const nextMeal = Cabin.meals.find((meal) => meal.minutes > streakMinutes);
  put("next-meal", nextMeal ? nextMeal.name + " · " + nextMeal.minutes + " focus min" : "All meals served");
  for (const [index, row] of Array.from(byId("rewards").children).entries()) {
    const reward = Flight.rewards[index];
    const open = index < unlocked.length;
    row.classList.toggle("earned", open);
    row.lastElementChild.textContent = open ? reward.detail : "Unlocks at " + reward.minutes + " min";
  }
  put("reward-count", unlocked.length + " unlocked");

}

function setPageTheme(theme) {
  const root = document.documentElement;
  if (root.dataset.cabinClass !== theme) root.dataset.cabinClass = theme;
}

function render(now = Date.now()) {
  const localTime = new Date(now);
  const minutes = localTime.getMinutes() + localTime.getSeconds() / 60;
  byId("clock-hand").style.transform = "rotate(" + minutes * 6 + "deg)";
  byId("hour-hand").style.transform = "rotate(" + ((localTime.getHours() % 12) * 30 + minutes / 2) + "deg)";
  form.hidden = flight !== null;
  byId("flight-info").hidden = flight === null;
  if (!flight) {
    setPageTheme("economy");
    mapKey = "";
    activeMeal = -1;
    crashSince = null;
    crashAcknowledged = false;
    arrivalAcknowledged = false;
    cabinView.classList.remove("turbulence", "descending", "crashed", "business-cabin", "first-cabin");
    byId("tray").hidden = true;
    byId("crash-message").hidden = true;
    byId("arrival-message").hidden = true;
    put("flight-status", "At the gate");
    put("timer-mode", "At the gate");
    put("timer-note", "Board a flight to start studying.");
    put("timer-unit", "Remaining · —");
    put("time", "00:00");
    startButton.disabled = true;
    pauseButton.hidden = true;
    renderRewards(0);
    renderAccount(now);
    return;
  }

  const previousPhase = flight.phase;
  Flight.advance(flight, now);
  if (previousPhase !== flight.phase) {
    if (flight.phase === "crashed") crashSince = now;
    save();
  }
  const { phase, route, idleSince } = flight;
  const live = Flight.liveTime(flight, now);
  const logged = flight.focused + live;
  const remaining = Math.max(0, route.minutes * minute - logged);
  const percent = Math.min(100, Math.floor(100 * logged / (route.minutes * minute)));
  const state = Flight.health(flight, now);
  const downtime = idleSince === null ? 0 : Math.floor((now - idleSince) / minute);
  const unstarted = phase === "ready" && idleSince === null;
  const finished = phase === "arrived" || phase === "crashed" || phase === "cancelled";
  cancelButton.hidden = finished;
  put("flight-status", unstarted ? "At the gate" : state);
  byId("flight-status").classList.toggle("warning", state === "Turbulence" || state === "Crashed");
  const from = route.from ?? fallbackOrigin;
  const to = route.to ?? Cabin.airports.find((airport) => airport.code === route.code) ?? route;
  recordArrival(from, to, now);
  renderAccount(now);
  put("airports", from.name + " → " + to.name);
  put("map-from", from.code || from.name);
  put("map-to", to.code || to.name);
  const fraction = Math.min(1, logged / (route.minutes * minute));
  const nextMapKey = from.name + "|" + to.name + "|" + Math.round(fraction * 2000);
  if (mapKey !== nextMapKey) {
    Cabin.draw(byId("globe"), from, to, fraction);
    mapKey = nextMapKey;
  }
  put("logged", minutesText(Math.floor(logged / minute)));
  put("remaining", minutesText(Math.ceil(remaining / minute)));
  const streakMinutes = Math.max(flight.bestStreak, flight.streak + live) / minute;
  renderRewards(streakMinutes);
  const seat = seatTiers[currentTier(now)];
  put("seat", seat);
  setPageTheme(seat.toLowerCase().split(" ")[0]);
  cabinView.classList.toggle("business-cabin", seat === "Business class");
  cabinView.classList.toggle("first-cabin", seat === "First class");
  const arrived = phase === "arrived";
  if (arrived) {
    put("arrival-title", "You’ve arrived in " + to.name + "!");
    put("arrival-copy", "Nice work! You stayed focused for " + minutesText(route.minutes) + " and made it to your destination. +" + flight.awardedMiles.toLocaleString() + " miles.");
  }
  byId("arrival-message").hidden = !arrived || arrivalAcknowledged;
  renderMeal(streakMinutes, now, phase === "crashed" || phase === "cancelled");
  put("fuel-label", "Fuel earned · " + minutesText(Math.floor(logged / minute)) + " / " + minutesText(route.minutes) + " (" + percent + "%)");
  byId("fuel").value = percent;
  put("cabin-clock", timeText(remaining));
  renderCabinAlert(state, now);

  let flightMessage = "Only focus time moves your plane. One minute of focus covers one minute of flight.";
  if (state === "Turbulence") flightMessage = "Turbulence after " + downtime + " min away. Resume focus before the two-hour mark to recover.";
  if (phase === "crashed") flightMessage = "Flight crashed after two hours away. Your logged study stays visible until you plan a new flight.";
  if (phase === "cancelled") flightMessage = "Flight cancelled. No miles were earned.";
  if (phase === "arrived") flightMessage = "Welcome to " + route.name + "! You focused for the full flight.";
  put("flight-message", flightMessage);
  changeButton.hidden = !finished && !unstarted;
  changeButton.textContent = finished ? "Plan another flight" : "Change destination";

  put("timer-mode", unstarted ? "At the gate" : state);
  put("timer-unit", "Remaining · " + timeText(remaining));
  put("time", timeText(logged, Math.floor));
  startButton.disabled = phase !== "ready";
  startButton.hidden = phase === "focus" || finished;
  startButton.textContent = idleSince !== null ? "Resume focus" : "Start focus";
  pauseButton.hidden = phase !== "focus";
  put("timer-note", phase === "focus" ? "Your plane is moving. Pause whenever you need a break."
    : finished ? flightMessage
    : state === "Turbulence" ? "Resume focus to steady the flight."
    : idleSince !== null ? "Flight paused. Resume when you’re ready."
    : "Start focusing to take off.");
}

function renderMeal(streakMinutes, now, crashed) {
  let earned = -1;
  for (const [index, meal] of Cabin.meals.entries()) {
    if (streakMinutes >= meal.minutes) earned = index;
  }
  if (flight.mealIndex === undefined) {
    flight.mealIndex = earned;
    if (earned >= 0) save();
  } else if (earned > flight.mealIndex && !crashed) {
    flight.mealIndex = earned;
    flight.mealUntil = now + 25_000;
    save();
  }
  const served = !crashed && flight.mealUntil > now ? flight.mealIndex : -1;
  const tray = byId("tray");
  if (served === activeMeal && tray.hidden === (served < 0)) return;
  activeMeal = served;
  tray.hidden = served < 0;
  if (served < 0) return;
  const meal = Cabin.meals[served];
  put("meal-name", meal.name);
  put("meal-description", meal.description);
  byId("meal-art").replaceChildren(...meal.food.map((item) => {
    const dish = document.createElement("span");
    dish.textContent = item;
    return dish;
  }));
}

function renderCabinAlert(state, now) {
  const crashed = state === "Crashed";
  const warning = state === "Turbulence";
  const descending = crashed && crashSince !== null && now - crashSince < 2200
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  cabinView.classList.toggle("turbulence", warning);
  cabinView.classList.toggle("descending", descending);
  cabinView.classList.toggle("crashed", crashed && !descending);
  byId("screen-alert").hidden = !warning && !crashed;
  put("screen-alert", warning ? "TURBULENCE · Resume focus to recover"
    : descending ? "WARNING · Rapid descent" : crashed ? "FLIGHT ENDED" : "");
  byId("crash-message").hidden = !crashed || descending || crashAcknowledged;
}

function updateRouteFields() {
  const fromCustom = origin.value === "custom";
  const toCustom = select.value === "custom";
  byId("custom-fields").hidden = !fromCustom && !toCustom;
  byId("origin-name-field").hidden = !fromCustom;
  byId("destination-name-field").hidden = !toCustom;
  originName.required = fromCustom;
  destination.required = toCustom;
  const estimate = Cabin.estimateMinutes(selectedAirport(origin, originName), selectedAirport(select, destination));
  duration.value = estimate ?? "";
  put("route-help", estimate
    ? "An estimated direct flight time is prefilled. You can adjust it."
    : fromCustom || toCustom ? "Enter your flight duration. Custom cities use an illustrative route." : "Choose different departure and arrival cities.");
}

for (const control of [origin, select]) {
  for (const airport of Cabin.airports) {
    const option = document.createElement("option");
    option.value = airport.code;
    option.textContent = airport.name + " (" + airport.code + ")";
    control.append(option);
  }
  const custom = document.createElement("option");
  custom.value = "custom";
  custom.textContent = "Custom city";
  control.append(custom);
  control.addEventListener("change", updateRouteFields);
}
origin.value = "ICN";
select.value = "HND";
updateRouteFields();

function selectedAirport(control, nameInput) {
  return control.value === "custom"
    ? { name: nameInput.value.trim(), code: "" }
    : Cabin.airports.find((airport) => airport.code === control.value);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (flight) return;
  const from = selectedAirport(origin, originName);
  const to = selectedAirport(select, destination);
  const minutes = Number(duration.value);
  if (!from?.name || !to?.name || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return;
  if (from.name.toLowerCase() === to.name.toLowerCase()) {
    put("route-help", "Choose different departure and arrival cities.");
    select.focus();
    return;
  }
  upgradeFeedback = "";
  flight = Flight.create({ name: to.name, code: to.code, minutes, from, to });
  flight.mealIndex = -1;
  save();
  render();
  startButton.focus();
});

cancelButton.addEventListener("click", () => {
  if (!flight) return;
  const extra = flight.paidTier ? " Miles already spent on this flight are not refunded." : "";
  if (!window.confirm("Cancel this flight? No miles are earned for incomplete flights." + extra)) return;
  Flight.cancel(flight, Date.now());
  upgradeFeedback = "";
  save();
  setExpanded(false);
  render();
  changeButton.focus();
});

for (const [index, upgrade] of upgrades.entries()) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  button.textContent = upgrade.title + " · " + upgrade.cost.toLocaleString() + " mi";
  button.addEventListener("click", () => {
    if (!flight) return;
    const now = Date.now();
    Flight.advance(flight, now);
    if ((flight.phase !== "ready" && flight.phase !== "focus") ||
        currentTier(now) >= index + 1 || account.miles < upgrade.cost) {
      render(now);
      return;
    }
    if (!window.confirm("Spend " + upgrade.cost.toLocaleString() + " miles for " + upgrade.title + " on this flight?")) return;
    account.miles -= upgrade.cost;
    flight.paidTier = index + 1;
    upgradeFeedback = "Upgraded to " + upgrade.title + " for this flight.";
    save();
    render();
  });
  byId("upgrade-options").append(button);
}

byId("clear-tray").addEventListener("click", () => {
  if (!flight) return;
  flight.mealUntil = 0;
  save();
  render();
});

byId("arrival-continue").addEventListener("click", () => {
  arrivalAcknowledged = true;
  setExpanded(false);
  render();
  changeButton.focus();
});

byId("crash-continue").addEventListener("click", () => {
  crashAcknowledged = true;
  setExpanded(false);
  render();
  changeButton.focus();
});

function setExpanded(expanded) {
  cabinView.classList.toggle("expanded", expanded);
  document.body.classList.toggle("cabin-open", expanded);
  const button = byId("expand-cabin");
  button.setAttribute("aria-pressed", String(expanded));
  button.textContent = expanded ? "Exit cabin view" : "Expand cabin";
}

byId("expand-cabin").addEventListener("click", () => setExpanded(!cabinView.classList.contains("expanded")));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setExpanded(false);
});

startButton.addEventListener("click", () => {
  if (!flight) return;
  Flight.start(flight, Date.now());
  save();
  render();
  if (!pauseButton.hidden) pauseButton.focus();
});

pauseButton.addEventListener("click", () => {
  if (!flight) return;
  Flight.pause(flight, Date.now());
  save();
  render();
  if (!startButton.disabled) startButton.focus();
});

changeButton.addEventListener("click", () => {
  flight = null;
  upgradeFeedback = "";
  setExpanded(false);
  save();
  startButton.hidden = false;
  render();
  select.focus();
});

for (const reward of Flight.rewards) {
  const row = document.createElement("li");
  const title = document.createElement("strong");
  title.textContent = reward.title;
  row.append(title, document.createElement("span"));
  byId("rewards").append(row);
}
byId("recent-arrivals").addEventListener("toggle", () => {
  if (byId("recent-arrivals").open) byId("recent-flights").scrollTop = 0;
});
buildCards();
render();
setInterval(render, 250);
document.addEventListener("visibilitychange", () => render());

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey) return;
  load();
  upgradeFeedback = "";
  render();
});
