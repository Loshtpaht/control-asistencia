import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { changeTypes, views } from "./attendance.js";

const palettes = {
  "marino-nude": ["1e3a5f", "faf1eb", "e8b4a0"],
  "rojo-blanco": ["bd2937", "fff7f7", "fbe1e3"],
};

function color(hex) {
  return rgb(...hex.match(/../g).map(channel => parseInt(channel, 16) / 255));
}

const white = rgb(1, 1, 1);
const ink = color("1d2635");

function periodName(view, period) {
  if (view === "permisos") return period;
  const label = new Intl.DateTimeFormat("es-SV", {month: "long", year: "numeric", timeZone: "UTC"})
    .format(new Date(period + "-01T12:00:00Z"));
  return label[0].toUpperCase() + label.slice(1);
}

function displayDate(date) {
  return date.split("-").reverse().join("/");
}

function tableData(view, data, summary) {
  if (view === "tardanzas") {
    const days = Array.from({length: data.days}, (_, i) => i + 1);
    const minutes = new Map(data.rows.map(r => [r.person_id + "|" + Number(r.start.slice(-2)), r.minutes]));
    const totals = days.map(() => 0);
    const rows = data.people.map(p => {
      const values = days.map((day, i) => {
        const value = minutes.get(p.id + "|" + day) || 0;
        totals[i] += value;
        return value;
      });
      return [p.name, ...values.map(n => n || ""), values.reduce((a, b) => a+b, 0)];
    });
    rows.push(["Total general", ...totals, totals.reduce((a, b) => a+b, 0)]);
    return {head: ["Persona", ...days, "Total"], widths: [145, ...days.map(() => 18), 46], rows, numeric: 1, total: true};
  }
  if (summary && view === "permisos") {
    return {head: ["Persona", "Cargo", "Días con goce", "Días sin goce", "Disponibles con goce"],
      widths: [245, 125, 115, 115, 145], numeric: 2,
      rows: data.people.map(p => [p.name, p.role, p.paid, p.unpaid, p.paid_remaining])};
  }
  if (summary && view === "olvidos") {
    return {head: ["Persona", "Cargo", "Usados", "Disponibles", "Exceso"], widths: [245, 125, 115, 115, 145], numeric: 2,
      rows: data.people.map(p => [p.name, p.role, p.missed, p.missed_remaining, Math.max(0, p.missed - 3)])};
  }
  if (view === "cambios") {
    return {head: ["Persona", "Tipo de movimiento", "Fecha", "Antes y después", "Estado"],
      widths: [145, 168, 76, 285, 71],
      rows: data.rows.map(r => {
        const restExchange = r.change_type === "rest_exchange";
        const before = restExchange ? displayDate(r.rest_from) : r.old_shift;
        const after = restExchange ? displayDate(r.rest_to) : r.new_shift;
        const details = [r.name + " · " + before + " pasa a " + after];
        if (r.partner_name) details.push(r.partner_name + " · " + after + " pasa a " + before);
        if (r.approved_by) details.push("Aprobó " + r.approved_by);
        if (r.note) details.push(r.note);
        const movement = changeTypes[r.change_type] ?? "Cambio anterior sin tipo indicado";
        const dates = restExchange ? [r.start, r.end] : [r.start];
        return [r.name, restExchange ? movement : "CT · " + movement,
          dates.map(displayDate).join("\n"), details.join("\n"), r.status];
      })};
  }
  return {head: ["Persona", "Código y significado", "Fecha", "Detalle", "Estado"], widths: [172, 202, 125, 175, 71],
    rows: data.rows.map(r => {
      const dates = r.start === r.end ? displayDate(r.start) : displayDate(r.start) + " – " + displayDate(r.end);
      const value = view === "olvidos" ? r.mark : r.days + (r.days === 1 ? " día" : " días");
      return [r.name, r.code + " · " + r.label, dates, [value, r.note].filter(Boolean).join("\n"), r.status];
    })};
}

function wrap(value, font, width, size) {
  const supported = new Set(font.getCharacterSet());
  const text = Array.from(String(value ?? "").normalize("NFC"),
    char => char === "\n" || supported.has(char.codePointAt(0)) ? char : "?").join("");
  return text.split("\n").flatMap(paragraph => {
    const lines = [];
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const combined = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(combined, size) <= width) {
        line = combined;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > width && line) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    return [...lines, line];
  });
}

export async function makePdf(view, period, data, summary, theme) {
  const [accent, stripe, totalColor] = palettes[Object.hasOwn(palettes, theme) ? theme : "marino-nude"].map(color);
  const {head, widths, rows, numeric, total} = tableData(view, data, summary);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const width = widths.reduce((a, b) => a+b, 0);
  let page;
  let y;
  function drawRow(lines, height, fill, textColor, face) {
    if (fill) page.drawRectangle({x: 30, y: y-height, width, height, color: fill});
    let x = 30;
    lines.forEach((cell, i) => {
      const middle = numeric !== undefined && i >= numeric;
      const pad = view === "tardanzas" && middle ? 2 : 6;
      cell.forEach((line, j) => {
        const offset = middle ? (widths[i] - face.widthOfTextAtSize(line, 8)) / 2 : pad;
        page.drawText(line, {x: x+offset, y: y-12-j*10, size: 8, font: face, color: textColor});
      });
      x += widths[i];
    });
    y -= height;
  }
  function newPage() {
    page = pdf.addPage([842, 595]);
    page.drawText(views[view].label, {x: 30, y: 549, size: 19, font: bold, color: accent});
    page.drawText(periodName(view, period), {x: 30, y: 528, size: 10, font, color: ink});
    page.drawText(data.demo ? "Control de asistencia · Datos de demostración" : "Control de asistencia",
      {x: 30, y: 19, size: 8, font, color: ink});
    page.drawText(String(pdf.getPageCount()), {x: 803, y: 19, size: 8, font, color: ink});
    y = 512;
    if (rows.length) drawRow(head.map(value => [String(value)]), 22, accent, white, bold);
  }
  newPage();
  if (!rows.length) page.drawText("Sin registros para los filtros seleccionados.", {x: 30, y: 486, size: 10, font, color: ink});
  rows.forEach((row, i) => {
    const isTotal = total && i === rows.length - 1;
    const face = isTotal ? bold : font;
    const lines = row.map((value, j) => wrap(value, face, widths[j] - (view === "tardanzas" && j ? 4 : 12), 8));
    const height = Math.max(21, 10 + Math.max(...lines.map(cell => cell.length))*10);
    if (y-height < 34) newPage();
    drawRow(lines, height, isTotal ? totalColor : view !== "tardanzas" && i % 2 ? stripe : null, ink, face);
  });
  return pdf.save();
}
