"use strict";

const Cabin = (() => {
  const airports = [
    ["Seoul", "ICN", 37.46, 126.44], ["Tokyo", "HND", 35.55, 139.78],
    ["Fukuoka", "FUK", 33.58, 130.45], ["Taipei", "TPE", 25.08, 121.23],
    ["Singapore", "SIN", 1.36, 103.99], ["Bangkok", "BKK", 13.69, 100.75],
    ["Berlin", "BER", 52.37, 13.50], ["London", "LHR", 51.47, -0.45],
    ["Paris", "CDG", 49.01, 2.55], ["New York", "JFK", 40.64, -73.78],
    ["Los Angeles", "LAX", 33.94, -118.41], ["Sydney", "SYD", -33.95, 151.18]
  ].map(([name, code, lat, lon]) => ({ name, code, lat, lon }));
  const estimates = { HND: 115, FUK: 80, TPE: 150, SIN: 370 };
  const meals = [
    { minutes: 25, name: "Drinks & snacks", description: "Sparkling water and butter cookies", food: ["🥤", "🍪", "🍪"] },
    { minutes: 50, name: "Lunch service", description: "Chicken bibimbap with fruit", food: ["🍚", "🍗", "🍇"] },
    { minutes: 100, name: "Dinner service", description: "Pasta with a garden salad", food: ["🍝", "🥗", "🥖"] },
    { minutes: 150, name: "Dessert service", description: "Chocolate cake and tea", food: ["🍰", "☕", "🍓"] }
  ];

  // Simplified continent outlines, stored as pairs of longitude and latitude.
  const land = [
    [[-168,65],[-145,72],[-123,70],[-107,73],[-84,76],[-60,67],[-54,52],[-67,44],[-80,26],[-98,18],[-81,8],[-91,13],[-116,32],[-125,49],[-139,58]],
    [[-82,10],[-66,11],[-50,4],[-35,-7],[-42,-22],[-55,-34],[-68,-55],[-76,-42],[-72,-18]],
    [[-55,82],[-23,79],[-29,66],[-47,60],[-60,70]],
    [[-17,37],[9,37],[33,32],[51,11],[43,-13],[32,-29],[18,-35],[11,-22],[-1,4],[-17,14]],
    [[-9,36],[-10,55],[15,72],[42,70],[67,77],[103,76],[139,73],[173,66],[160,54],[140,48],[130,37],[121,25],[105,8],[98,17],[82,7],[72,26],[56,26],[43,14],[35,34],[18,43],[3,42]],
    [[112,-12],[128,-14],[141,-11],[154,-28],[146,-40],[126,-34],[113,-26]],
    [[129,31],[137,35],[143,45],[145,43],[140,35],[132,32]],
    [[95,5],[107,-6],[124,-9],[139,-7],[147,-4],[128,2],[113,2]],
    [[167,-47],[176,-41],[178,-36],[173,-37],[168,-44]],
    [[48,-12],[50,-16],[44,-26],[43,-20]]
  ];
  const rad = Math.PI / 180;
  function vector({ lat, lon }) {
    const a = lat * rad;
    const b = lon * rad;
    return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
  }
  const dot = (a, b) => a.reduce((sum, coordinate, index) => sum + coordinate * b[index], 0);
  const norm = (a) => {
    const length = Math.hypot(...a);
    return a.map((value) => value / length);
  };
  function distanceMiles(from, to) {
    if (!Number.isFinite(from?.lat) || !Number.isFinite(to?.lat)) return null;
    return 3958.76 * Math.acos(Math.max(-1, Math.min(1, dot(vector(from), vector(to)))));
  }

  function estimateMinutes(from, to) {
    const distance = distanceMiles(from, to);
    if (distance === null || from.code === to.code) return null;
    if (from.code === "ICN" && estimates[to.code]) return estimates[to.code];
    return Math.ceil((distance / 500 * 60 + 25) / 5) * 5;
  }

  function awardMiles(from, to, minutes) {
    const estimate = estimateMinutes(from, to);
    if (!estimate) return 0;
    return Math.floor(distanceMiles(from, to) * 0.25 * Math.min(1, minutes / estimate));
  }

  function arc(a, b, fraction) {
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
    if (angle < 0.00001) return a;
    if (Math.PI - angle < 0.00001) {
      const axis = Math.abs(a[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      const side = norm(axis.map((v, i) => v - dot(a, axis) * a[i]));
      return a.map((v, i) => v * Math.cos(Math.PI * fraction) + side[i] * Math.sin(Math.PI * fraction));
    }
    return norm(a.map((value, i) => (value * Math.sin((1 - fraction) * angle) + b[i] * Math.sin(fraction * angle)) / Math.sin(angle)));
  }

  function draw(canvas, from, to, fraction) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = height * 0.45;
    const mapped = Number.isFinite(from.lat) && Number.isFinite(to.lat);
    const start = vector(mapped ? from : { lat: 34, lon: 75 });
    const end = vector(mapped ? to : { lat: 28, lon: 155 });
    const center = arc(start, end, 0.5);
    const lon = Math.atan2(center[1], center[0]);
    const east = [-Math.sin(lon), Math.cos(lon), 0];
    const north = [-center[2] * Math.cos(lon), -center[2] * Math.sin(lon), Math.hypot(center[0], center[1])];
    const project = (point) => [centerX + radius * dot(point, east), centerY - radius * dot(point, north), dot(point, center)];
    ctx.clearRect(0, 0, width, height);
    const ocean = ctx.createRadialGradient(centerX - 45, centerY - 60, 12, centerX, centerY, radius);
    ocean.addColorStop(0, "#2a6b96");
    ocean.addColorStop(1, "#112d53");
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = ocean;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "#81b6d052";
    ctx.lineWidth = 1;
    function grid(points) {
      ctx.beginPath();
      let on = false;
      for (const point of points) {
        const [x, y, front] = project(vector(point));
        if (front >= 0) {
          if (on) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        on = front >= 0;
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) grid(Array.from({ length: 73 }, (_, i) => ({ lat, lon: i * 5 - 180 })));
    for (let longitude = -180; longitude < 180; longitude += 30) grid(Array.from({ length: 37 }, (_, i) => ({ lat: i * 5 - 90, lon: longitude })));

    ctx.fillStyle = "#689c92";
    for (const coast of land) {
      const outline = [];
      for (const [i, [lonA, latA]] of coast.entries()) {
        const [lonB, latB] = coast[(i + 1) % coast.length];
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(lonA - lonB), Math.abs(latA - latB)) / 4));
        for (let j = 0; j < steps; j++) {
          const point = vector({ lon: lonA + (lonB - lonA) * j / steps, lat: latA + (latB - latA) * j / steps });
          outline.push(project(point));
        }
      }
      ctx.beginPath();
      let visible = false;
      for (const [x, y, front] of outline) {
        if (front < 0) continue;
        if (visible) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        visible = true;
      }
      if (visible) { ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
    ctx.strokeStyle = "#83c8ee";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.stroke();

    function drawRoute(until, color, dash) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.setLineDash(dash);
      for (let i = 0; i <= 40; i++) {
        const [x, y] = project(arc(start, end, until * i / 40));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawRoute(1, "#e2eef4", [7, 7]);
    drawRoute(fraction, "#ffca89", []);
    ctx.fillStyle = "#e8f7ff";
    for (const point of [start, end]) {
      const [x, y] = project(point);
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI); ctx.fill();
    }
    const [x, y] = project(arc(start, end, fraction));
    const [x1, y1] = project(arc(start, end, Math.max(0, fraction - 0.02)));
    const [x2, y2] = project(arc(start, end, Math.min(1, fraction + 0.02)));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2);
    ctx.fillStyle = "#ffd7a2";
    ctx.beginPath();
    for (const [i, [px, py]] of [[0,-13],[3,-4],[12,3],[12,6],[3,3],[2,9],[5,11],[5,13],[0,11],[-5,13],[-5,11],[-2,9],[-3,3],[-12,6],[-12,3],[-3,-4]].entries()) {
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  return { airports, estimateMinutes, awardMiles, meals, draw };
})();
