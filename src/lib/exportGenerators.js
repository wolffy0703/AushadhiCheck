(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiExportGenerators = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function esc(value) {
    return [...String(value == null ? "" : value)].map((character) => {
      const code = character.codePointAt(0);
      if (!(code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff))) return "\uFFFD";
      return character.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    }).join("");
  }
  function scheduleSlots(result) { return Array.isArray(result) ? result : Array.isArray(result?.slots) ? result.slots : []; }
  function alertItems(alerts) { return (Array.isArray(alerts) ? alerts : Array.isArray(alerts?.alerts) ? alerts.alerts : []).filter((item) => item && typeof item === "object"); }
  function stockItems(statuses) { return (Array.isArray(statuses) ? statuses : statuses ? [statuses] : []).filter((item) => item && typeof item === "object"); }
  function generateFridgeChartSVG(patientName, scheduleResult, alerts, stockStatuses, generatedAt = null) {
    const slots = scheduleSlots(scheduleResult).filter((slot) => slot && typeof slot === "object");
    const groups = { Morning: [], Afternoon: [], Evening: [], Night: [] };
    for (const slot of slots) {
      const time = String(slot.localTime || "--:--");
      const hour = Number(time.slice(0, 2));
      const group = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : hour < 21 ? "Evening" : "Night";
      groups[group].push(slot);
    }
    const cellX = [24, 300, 576, 852];
    const headings = Object.keys(groups);
    const grid = headings.map((heading, index) => {
      const rows = groups[heading].slice(0, 7).map((slot, row) => {
        const y = 198 + row * 68;
        const food = slot.mealRule && slot.mealRule !== "ANYTIME" ? ` • ${String(slot.mealRule).replace(/_/g, " ")}` : "";
        return `<text x="${cellX[index] + 16}" y="${y}" font-size="16" font-weight="700">${esc(slot.localTime || "Time unresolved")}</text><text x="${cellX[index] + 16}" y="${y + 22}" font-size="14">${esc(slot.medicineName || slot.displayName || "Medicine")}</text><text x="${cellX[index] + 16}" y="${y + 42}" font-size="12">${esc([slot.doseAmount, slot.doseUnit].filter(Boolean).join(" ") || "Dose as prescribed")}${esc(food)}</text>`;
      }).join("");
      return `<rect x="${cellX[index]}" y="132" width="246" height="526" rx="12" fill="#fff" stroke="#567286" stroke-width="2"/><text x="${cellX[index] + 16}" y="166" font-size="20" font-weight="700">${heading}</text>${rows || `<text x="${cellX[index] + 16}" y="205" font-size="14">No entered slots</text>`}${groups[heading].length > 7 ? `<text x="${cellX[index] + 16}" y="630" font-size="12">Additional slots omitted: use full schedule.</text>` : ""}`;
    }).join("");
    const alertText = alertItems(alerts).slice(0, 3).map((item) => `${item.title || item.kind || "Review alert"}: ${item.ingredientId || "verify details"}`).join("; ") || "No alert data supplied; this is not a safety clearance.";
    const stockText = stockItems(stockStatuses).slice(0, 3).map((item) => `${item.medicineName || item.medicineEntryId || "Medicine"}: refill estimate ${item.projectedStripDepletionDate || item.projectedDepletionDate || "unresolved"}`).join("; ") || "No stock estimate supplied.";
    const safeName = patientName ? esc(patientName) : "Household medicine plan";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1122" height="794" viewBox="0 0 1122 794" role="img" aria-labelledby="chartTitle chartDesc"><title id="chartTitle">Caregiver Fridge Chart</title><desc id="chartDesc">User-entered medicine schedule and review notes. Verify the prescription and package.</desc><style>@page{size:A4 landscape;margin:0}</style><rect width="1122" height="794" fill="#f5f8fa"/><text x="28" y="42" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#17354a">Caregiver Fridge Chart</text><text x="28" y="72" font-family="Arial, sans-serif" font-size="18" fill="#263f50">${safeName}</text><text x="28" y="103" font-family="Arial, sans-serif" font-size="13" fill="#263f50">User-entered plan • check the prescription and medicine pack before use</text><g font-family="Arial, sans-serif" fill="#17354a">${grid}</g><rect x="24" y="676" width="1074" height="46" rx="8" fill="#fff4dc" stroke="#9d6a18"/><text x="38" y="697" font-family="Arial, sans-serif" font-size="13" font-weight="700">Alerts: ${esc(alertText)}</text><text x="38" y="714" font-family="Arial, sans-serif" font-size="12">Stock: ${esc(stockText)}</text><text x="28" y="748" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#7d2222">Informational organizer only — not medical advice or clinical approval. Follow the prescriber’s instructions; confirm uncertainty with a qualified professional. Do not use this chart to change treatment.</text><text x="28" y="775" font-family="Arial, sans-serif" font-size="12" fill="#263f50">Reminder events do not confirm that a dose was taken. Generated: ${esc(generatedAt || "time not supplied")}. Local printout may become outdated.</text></svg>`;
  }
  function stableHash(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }
  function icsEscape(value) { return [...String(value == null ? "" : value)].map((character) => { const code = character.codePointAt(0); return code < 0x20 && code !== 0x0a && code !== 0x0d ? "\uFFFD" : character; }).join("").replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function timestampUtc(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
    if (!validDate(value.slice(0, 10)) || Number(value.slice(11, 13)) > 23 || Number(value.slice(14, 16)) > 59 || Number(value.slice(17, 19)) > 59) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  function foldLine(line) {
    const chunks = [];
    let current = "";
    for (const char of line) {
      if (new TextEncoder().encode(current + char).length > 73) { chunks.push(current); current = ` ${char}`; }
      else current += char;
    }
    chunks.push(current);
    return chunks.join("\r\n");
  }
  function generateICS(patientName, scheduleResult, daysCount) {
    const slots = scheduleSlots(scheduleResult).filter((slot) => slot && typeof slot === "object");
    const count = Number.isInteger(daysCount) && daysCount > 0 ? Math.min(daysCount, 366) : 0;
    const startDate = scheduleResult?.startDate || scheduleResult?.localDate || slots.find((slot) => slot.localDate)?.localDate || null;
    const stamp = timestampUtc(scheduleResult?.generatedAt);
    const timezone = scheduleResult?.timezone || slots[0]?.timezone || "Asia/Kolkata";
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AushadhiCheck//Offline Household Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-TIMEZONE:${icsEscape(timezone)}`, "X-WR-CALNAME:AushadhiCheck Reminders"];
    if (count && validDate(startDate) && stamp) {
      for (const [index, slot] of slots.entries()) {
        const time = String(slot.localTime || "");
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) continue;
        const [year, month, day] = startDate.split("-");
        const compactDate = `${year}${month}${day}`;
        const compactTime = `${time.replace(":", "")}00`;
        const medicineName = slot.medicineName || slot.displayName || "Medicine reminder";
        const amount = [slot.doseAmount, slot.doseUnit].filter(Boolean).join(" ");
        const name = patientName && scheduleResult?.includePatientName === true ? `${medicineName} — ${patientName}` : medicineName;
        const uid = `${stableHash(`${slot.id || index}|${medicineName}|${time}`)}@aushadhicheck.local`;
        const description = `Floating local-time reminder for ${timezone}, based on user-entered prescription information${amount ? `; entered dose: ${amount}` : ""}${slot.mealRule ? `; meal note: ${slot.mealRule}` : ""}. Not medical advice. Follow the prescriber’s instructions; confirm uncertainties with a qualified professional. Calendar reminders may not fire offline and do not confirm administration.`;
        lines.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART:${compactDate}T${compactTime}`, `DURATION:PT5M`, `RRULE:FREQ=DAILY;COUNT=${count}`, `SUMMARY:${icsEscape(name)}`, `DESCRIPTION:${icsEscape(description)}`, "STATUS:CONFIRMED", "END:VEVENT");
      }
    }
    lines.push("END:VCALENDAR");
    return `${lines.map(foldLine).join("\r\n")}\r\n`;
  }
  return { generateFridgeChartSVG, generateICS };
});
