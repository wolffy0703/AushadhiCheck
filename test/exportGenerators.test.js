"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { generateFridgeChartSVG, generateICS } = require("../src/lib/exportGenerators.js");

function assertWellFormedSvg(svg) {
  assert.match(svg, /^<svg\b/);
  assert.match(svg, /<\/svg>$/);
  const tags = svg.match(/<\/?[A-Za-z][\w:-]*\b[^>]*>/g) || [];
  const stack = [];
  for (const tag of tags) {
    const closing = /^<\//.test(tag);
    const name = tag.match(/^<\/?([A-Za-z][\w:-]*)/)[1];
    if (closing) assert.equal(stack.pop(), name, `mismatched closing tag ${name}`);
    else if (!/\/>$/.test(tag)) stack.push(name);
  }
  assert.deepEqual(stack, []);
}

test("fridge chart is well-formed A4 SVG with safety wording, time, and warnings", () => {
  const svg = generateFridgeChartSVG("Caregiver", { slots: [{ localTime: "08:15", medicineName: "Example medicine", doseAmount: 1, doseUnit: "tablet", mealRule: "AFTER_FOOD" }] }, [{ title: "Duplicate Active Salt Alert", ingredientId: "paracetamol" }], [{ medicineName: "Example medicine", projectedStripDepletionDate: "2026-04-09" }], "2026-04-01T07:00:00Z");
  assertWellFormedSvg(svg);
  assert.match(svg, /width="1122" height="794"/);
  assert.match(svg, /not medical advice or clinical approval/i);
  assert.match(svg, /08:15/);
  assert.match(svg, /Duplicate Active Salt Alert/);
  assert.match(svg, /2026-04-09/);
  assert.match(svg, /Generated: 2026-04-01T07:00:00Z/);
  assert.match(svg, /A4 landscape/);
});

test("fridge chart escapes patient and medicine text instead of injecting markup", () => {
  const patient = `Elder <script>alert("x")</script> & 'home'`;
  const medicine = `Medicine <img src=x onerror="run()"> & daily`;
  const svg = generateFridgeChartSVG(patient, { slots: [{ localTime: "20:00", medicineName: medicine, doseAmount: 1, doseUnit: "tablet" }] }, [], [], "2026-04-01T07:00:00Z");
  assertWellFormedSvg(svg);
  assert.ok(svg.includes("&lt;script&gt;"));
  assert.ok(svg.includes("&lt;img src=x onerror=&quot;run()&quot;&gt;"));
  assert.equal(svg.includes("<script>"), false);
  assert.equal(svg.includes("<img"), false);
});

test("fridge chart stays deterministic and tolerates empty or malformed rows", () => {
  const args = ["", { slots: [null] }, [null], null, "2026-04-01T07:00:00Z"];
  const first = generateFridgeChartSVG(...args);
  assertWellFormedSvg(first);
  assert.equal(first, generateFridgeChartSVG(...args));
  assert.match(first, /No alert data supplied; this is not a safety clearance/);
});

test("ICS output has valid calendar and event structure with recurring local reminders", () => {
  const ics = generateICS("Private patient label", { startDate: "2026-04-01", timezone: "Asia/Kolkata", slots: [
    { id: "dose-a", localTime: "08:15", medicineName: "Example medicine", doseAmount: 1, doseUnit: "tablet", mealRule: "AFTER_FOOD" },
    { id: "dose-b", localTime: "20:30", medicineName: "Evening medicine", doseAmount: 0.5, doseUnit: "tablet" }
  ], generatedAt: "2026-04-01T07:00:00Z" }, 7);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /VERSION:2\.0/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.equal((ics.match(/END:VEVENT/g) || []).length, 2);
  assert.match(ics, /DTSTART:20260401T081500/);
  assert.match(ics, /DTSTAMP:20260401T070000Z/);
  assert.match(ics, /RRULE:FREQ=DAILY;COUNT=7/);
  assert.match(ics, /X-WR-TIMEZONE:Asia\/Kolkata/);
  assert.match(ics, /not medical advice/i);
  assert.equal(ics.includes("Private patient label"), false);
});

test("ICS escapes text, folds long lines, omits names by default, and has stable UIDs", () => {
  const slot = { id: "dose-long", localTime: "09:00", medicineName: `Long, medicine; with\\slash ${"x".repeat(80)}`, doseAmount: 1, doseUnit: "capsule" };
  const args = ["Sensitive label", { startDate: "2026-04-01", generatedAt: "2026-04-01T07:00:00Z", slots: [slot] }, 2];
  const ics = generateICS(...args);
  assert.match(ics, /SUMMARY:Long\\, medicine\\; with\\\\slash/);
  assert.equal(ics.includes("Sensitive label"), false);
  assert.match(ics, /\r\n /);
  assert.equal(ics, generateICS(...args));
  for (const line of ics.split("\r\n").filter(Boolean)) assert.ok(Buffer.byteLength(line, "utf8") <= 75, `overlong ICS line: ${line.length} characters`);
});

test("ICS with no explicit start date creates a valid calendar without fabricated events", () => {
  const ics = generateICS("", { slots: [{ localTime: "08:00", medicineName: "Example" }] }, 5);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /END:VCALENDAR/);
  assert.equal(ics.includes("BEGIN:VEVENT"), false);
});

test("ICS rejects malformed dates and timestamps and escapes bare carriage returns", () => {
  const bad = generateICS("", { startDate: "2026-02-31", generatedAt: "2026-02-31T07:00:00Z", slots: [{ localTime: "08:00", medicineName: "A\rB\u0000C" }] }, 5);
  assert.equal(bad.includes("BEGIN:VEVENT"), false);
  const safe = generateICS("", { startDate: "2026-04-01", generatedAt: "2026-04-01T07:00:00Z", slots: [{ localTime: "08:00", medicineName: "A\rB\u0000C" }] }, 5);
  assert.match(safe, /SUMMARY:A\\nB�C/);
});
