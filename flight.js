"use strict";

const Flight = (() => {
  const minute = 60_000;
  const warning = 60 * minute;
  const crash = 120 * minute;
  const rewards = [
    { minutes: 25, title: "Cabin refreshments", detail: "A drink and a snack are ready." },
    { minutes: 50, title: "In-flight meal", detail: "Your first meal has been served." },
    { minutes: 75, title: "Premium economy", detail: "Enjoy a little more room." },
    { minutes: 100, title: "Business class", detail: "Your seat has been upgraded." },
    { minutes: 150, title: "First class", detail: "Your best seat is ready." }
  ];

  function create(route) {
    return {
      route, phase: "ready", deadline: null, idleSince: null,
      segmentStart: null, focused: 0, streak: 0, bestStreak: 0
    };
  }

  function advance(flight, now) {
    if (flight.phase === "focus" && now >= flight.deadline) {
      const end = flight.deadline;
      collect(flight, end);
      flight.phase = "arrived";
      return;
    }
    if (flight.idleSince !== null && now - flight.idleSince >= crash) {
      flight.phase = "crashed";
    }
  }

  function liveTime(flight, now) {
    return flight.phase === "focus"
      ? Math.max(0, Math.min(now, flight.deadline) - flight.segmentStart)
      : 0;
  }

  function collect(flight, now) {
    const elapsed = liveTime(flight, now);
    flight.focused += elapsed;
    flight.streak += elapsed;
    flight.bestStreak = Math.max(flight.bestStreak, flight.streak);
    flight.segmentStart = null;
  }

  function start(flight, now) {
    advance(flight, now);
    if (flight.phase !== "ready") return;
    const remaining = flight.route.minutes * minute - flight.focused;
    flight.phase = "focus";
    flight.segmentStart = now;
    flight.deadline = now + remaining;
    flight.idleSince = null;
  }

  function pause(flight, now) {
    advance(flight, now);
    if (flight.phase !== "focus") return;
    collect(flight, now);
    flight.streak = 0;
    flight.idleSince = now;
    flight.phase = "ready";
  }

  function cancel(flight, now) {
    advance(flight, now);
    if (flight.phase !== "ready" && flight.phase !== "focus") return;
    if (flight.phase === "focus") collect(flight, now);
    flight.phase = "cancelled";
    flight.idleSince = null;
  }

  function health(flight, now) {
    if (flight.phase === "crashed") return "Crashed";
    if (flight.phase === "arrived") return "Arrived";
    if (flight.phase === "cancelled") return "Cancelled";
    if (flight.idleSince !== null && now - flight.idleSince >= warning) return "Turbulence";
    return flight.phase === "focus" ? "In flight" : "On standby";
  }

  return { minute, rewards, create, advance, liveTime, start, pause, cancel, health };
})();

if (typeof module !== "undefined") module.exports = Flight;
