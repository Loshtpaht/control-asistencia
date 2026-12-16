import demo from "./demo.json";

export const codes = {
  T: "Llegada tardía",
  P: "Permiso personal con goce de sueldo",
  PS: "Permiso personal sin goce de sueldo",
  CT: "Cambio de turno",
  OM: "Olvido de marcación",
  I: "Incapacidad con goce",
  IS: "Incapacidad sin goce",
  PM: "Permiso de maternidad o paternidad",
  PD: "Permiso por defunción de pariente",
  EP: "Enfermedad de pariente",
  FI: "Falta injustificada",
  MC: "Mantenimiento GEO",
};

export const views = {
  permisos: { label: "Permisos del personal", codes: ["P", "PS"] },
  tardanzas: { label: "Llegadas tardías", codes: ["T"] },
  cambios: { label: "Cambios de turno", codes: ["CT"] },
  olvidos: { label: "Olvidos de marcación", codes: ["OM"] },
  incapacidades: { label: "Incapacidades", codes: ["I", "IS"] },
  otros: { label: "Otros permisos", codes: ["PM", "PD", "EP", "FI", "MC"] },
};

export const changeTypes = {
  exchange: "Cambio de turno con otra persona",
  rest_exchange: "Cambio de descansos",
  operational: "Movimiento operativo",
};

const shifts = ["06:00 a 14:00", "14:00 a 22:00", "22:00 a 06:00"];
const locale = "es-SV";
const timeZone = "America/El_Salvador";
const dayMillis = 86400000;
const paidLimit = 5;
const missedLimit = 3;
const eventFields = ["person_id", "code", "start", "end", "minutes", "old_shift", "new_shift",
  "mark", "status", "note", "change_type", "partner_id", "approved_by", "rest_from", "rest_to"];

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireValid(condition, message) {
  if (!condition) throw new RequestError(422, message);
}

export function todayISO(now = new Date()) {
  const pieces = new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone,
  }).formatToParts(now);
  const parts = Object.fromEntries(pieces.map(({type, value}) => [type, value]));
  return [parts.year, parts.month, parts.day].join("-");
}

function timestamp(day) {
  return Date.parse(day + "T00:00:00Z");
}

function validDate(day) {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && !Number.isNaN(timestamp(day)) && new Date(timestamp(day)).toISOString().slice(0, 10) === day;
}

function monthEnd(period) {
  const first = new Date(timestamp(period + "-01"));
  first.setUTCMonth(first.getUTCMonth() + 1, 0);
  return first.toISOString().slice(0, 10);
}

function previousMonth(today) {
  const first = new Date(timestamp(today.slice(0, 7) + "-01"));
  first.setUTCMonth(first.getUTCMonth() - 1);
  return first.toISOString().slice(0, 7);
}

export function viewBounds(view, period) {
  if (!Object.hasOwn(views, view)) throw new RequestError(404, "Informe no encontrado.");
  if (view === "permisos") {
    requireValid(/^\d{4}$/.test(period), "Periodo inválido.");
    return [period + "-01-01", period + "-12-31"];
  }
  const start = period + "-01";
  requireValid(validDate(start), "Periodo inválido.");
  return [start, monthEnd(period)];
}

function checkDateRange(code, start, end, today) {
  requireValid(validDate(start) && validDate(end), "Elige una fecha válida.");
  requireValid(end >= start, "La fecha final debe ser igual o posterior a la inicial.");
  if (!["P", "PS"].includes(code)) {
    requireValid(start >= previousMonth(today) + "-01" && end <= monthEnd(today.slice(0, 7)),
      "Elige una fecha del mes actual o del anterior.");
  }
}

export async function purge(db, today) {
  await db.prepare("DELETE FROM events WHERE code NOT IN ('P','PS') AND end < ?")
    .bind(previousMonth(today) + "-01").run();
}

export async function ensureDemo(db, today) {
  const marker = "SELECT 1 FROM settings WHERE key = 'demo-v1'";
  if (await db.prepare("SELECT 1 FROM settings WHERE key IN ('demo-v1','staff-roster')").first()) return;
  const month = today.slice(0, 7);
  const previous = previousMonth(today);
  function translatedDate(day) {
    const period = day.startsWith("2026-12") ? previous : month;
    return period + "-" + day.slice(-2);
  }
  const placeholders = eventFields.map(() => "?").join(",");
  // The batch is atomic. The guard also covers requests arriving during the first load.
  await db.batch([
    ...demo.people.map(({id, name, role, team}) =>
      db.prepare("INSERT OR IGNORE INTO people(id,name,role,team) VALUES(?,?,?,?)").bind(id, name, role, team)),
    ...demo.events.map(event => {
      const row = {...event, start: translatedDate(event.start), end: translatedDate(event.end)};
      return db.prepare(`INSERT INTO events(${eventFields}) SELECT ${placeholders} WHERE NOT EXISTS (${marker})`)
        .bind(...eventFields.map(field => row[field] ?? null));
    }),
    db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('demo-v1','1')"),
  ]);
}

export async function loadStaffRoster(db, configuration) {
  const {version, people} = JSON.parse(configuration);
  if (typeof version !== "string" || !version || !Array.isArray(people) || !people.length) {
    throw new Error("Configuración del personal inválida");
  }
  const current = await db.prepare("SELECT value FROM settings WHERE key='staff-roster'").first();
  if (current?.value !== version) {
    if (people.some(row => row.length !== 4 || row.some(value => typeof value !== "string" || !value))) {
      throw new Error("El catálogo contiene nombres o cargos incompletos");
    }
    await db.batch([
      ...people.map(row => db.prepare(`INSERT INTO people(roster_key,name,role,team) VALUES(?,?,?,?)
        ON CONFLICT(roster_key) DO UPDATE SET name=excluded.name,role=excluded.role,team=excluded.team`).bind(...row)),
      db.prepare(`INSERT INTO settings(key,value) VALUES('staff-roster',?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value`).bind(version),
    ]);
  }
  return (await db.prepare("SELECT role,COUNT(*) AS count FROM current_people GROUP BY role").all()).results;
}

export async function meta(db, today) {
  const [people, years, realRoster] = await db.batch([
    db.prepare("SELECT * FROM current_people ORDER BY name"),
    db.prepare("SELECT DISTINCT substr(e.start,1,4) AS year FROM events e JOIN current_people p ON p.id=e.person_id WHERE e.code IN ('P','PS')"),
    db.prepare("SELECT 1 FROM settings WHERE key='staff-roster'"),
  ]);
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  return {
    people: people.results, codes, shifts, day: today, year, month,
    years: [...new Set([year, String(Number(year) - 1), ...years.results.map(row => row.year)])].sort().reverse(),
    months: [month, previousMonth(today)], paid_limit: paidLimit, missed_limit: missedLimit,
    change_types: changeTypes, demo: !realRoster.results.length,
  };
}

function searchKey(value) {
  return value.toLocaleLowerCase(locale).normalize("NFD").replace(/\p{M}/gu, "");
}

export async function loadView(db, view, period, params) {
  const [start, end] = viewBounds(view, period);
  const allowed = views[view].codes;
  const [events, people, realRoster] = await db.batch([
    db.prepare(`SELECT e.*,p.name,p.role,p.team,other.name AS partner_name
      FROM events e JOIN current_people p ON p.id=e.person_id
      LEFT JOIN current_people other ON other.id=e.partner_id
      WHERE e.code IN (${allowed.map(() => "?").join(",")}) AND e.start<=? AND e.end>=?
      ORDER BY e.start DESC,e.id DESC`).bind(...allowed, end, start),
    db.prepare("SELECT * FROM current_people ORDER BY name"),
    db.prepare("SELECT 1 FROM settings WHERE key='staff-roster'"),
  ]);
  const search = searchKey((params.get("search") || "").trim());
  const kind = params.get("kind");
  const status = params.get("status");
  const movement = view === "cambios" ? params.get("movement") : null;
  const totals = new Map();
  const rows = [];
  for (const row of events.results) {
    const clippedStart = row.start < start ? start : row.start;
    const clippedEnd = row.end > end ? end : row.end;
    row.days = (timestamp(clippedEnd) - timestamp(clippedStart)) / dayMillis + 1;
    const restExchange = row.change_type === "rest_exchange";
    if (restExchange) {
      row.days = [row.rest_from, row.rest_to].filter(date => date >= start && date <= end).length;
      if (!row.days) continue;
    }
    row.label = restExchange ? changeTypes.rest_exchange : codes[row.code];
    const tally = totals.get(row.person_id) || {paid: 0, unpaid: 0, missed: 0};
    if (row.code === "P" && row.status === "Aprobado") tally.paid += row.days;
    if (row.code === "PS" && row.status === "Aprobado") tally.unpaid += row.days;
    if (row.code === "OM") tally.missed++;
    totals.set(row.person_id, tally);
    if (search && !searchKey(`${row.name} ${row.role} ${row.team} ${row.partner_name || ""}`).includes(search)) continue;
    if (kind && row.code !== kind) continue;
    if (status && row.status !== status) continue;
    if (movement && (row.change_type || "legacy") !== movement) continue;
    rows.push(row);
  }
  const visiblePeople = people.results.filter(p => searchKey(`${p.name} ${p.role} ${p.team}`).includes(search))
    .map(p => {
      const {paid, unpaid, missed} = totals.get(p.id) || {paid: 0, unpaid: 0, missed: 0};
      return {...p, paid, unpaid, missed, paid_remaining: Math.max(0, paidLimit - paid),
        missed_remaining: Math.max(0, missedLimit - missed)};
    });
  return {rows, people: visiblePeople, start, end, days: view === "permisos" ? null : Number(end.slice(-2)),
    demo: !realRoster.results.length};
}

export async function absencesOn(db, date) {
  requireValid(validDate(date), "Elige una fecha válida.");
  const {results} = await db.prepare(`SELECT DISTINCT p.name FROM events e
    JOIN current_people p ON p.id=e.person_id
    WHERE e.code IN ('I','IS') AND e.start <= ? AND e.end >= ?
    ORDER BY p.name`).bind(date, date).all();
  return {date, absences: results.map(row => row.name)};
}

async function requirePerson(db, id) {
  requireValid(Number.isSafeInteger(id) && id > 0, "Selecciona una persona del equipo.");
  requireValid(await db.prepare("SELECT 1 FROM current_people WHERE id=?").bind(id).first(),
    "Selecciona una persona del equipo.");
}

function optionalText(value, max) {
  requireValid(value == null || (typeof value === "string" && value.length <= max),
    `Completa el texto con un máximo de ${max} caracteres.`);
  return value?.trim() || "";
}

export async function saveEntry(db, input, today, id = null) {
  const {person_id, code} = input;
  requireValid(Object.hasOwn(codes, code), "Selecciona un código válido.");
  const changeType = code === "CT" ? input.change_type : null;
  const restExchange = changeType === "rest_exchange";
  const restFrom = restExchange ? input.rest_from : null;
  const restTo = restExchange ? input.rest_to : null;
  if (restExchange) {
    requireValid(validDate(restFrom) && validDate(restTo), "Selecciona los descansos originales de ambas personas.");
    requireValid(restFrom !== restTo, "Los descansos deben corresponder a fechas distintas.");
  }
  const [start, end] = restExchange
    ? [restFrom, restTo].sort()
    : [input.start, ["T", "CT", "OM"].includes(code) ? input.start : input.end || input.start];
  checkDateRange(code, start, end, today);
  await requirePerson(db, person_id);
  let oldShift = null, newShift = null, minutes = null, mark = null, status = "Registrado";
  let partner = null, approver = null;
  if (code === "T") {
    minutes = input.minutes;
    requireValid(Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440, "Ingresa los minutos de retraso.");
  }
  if (code === "CT") {
    requireValid(Object.hasOwn(changeTypes, changeType), "Selecciona el tipo de cambio de turno.");
    if (!restExchange) {
      oldShift = input.old_shift;
      newShift = input.new_shift;
      requireValid(shifts.includes(oldShift) && shifts.includes(newShift), "Selecciona el turno anterior y el nuevo.");
      requireValid(oldShift !== newShift, "El nuevo turno debe ser distinto del anterior.");
    }
    if (changeType !== "operational") {
      partner = input.partner_id;
      requireValid(partner !== person_id, "Selecciona a otra persona para el intercambio.");
      await requirePerson(db, partner);
    } else {
      approver = optionalText(input.approved_by, 120);
      requireValid(approver, "Indica quién aprobó el movimiento operativo.");
      status = "Aprobado";
    }
  }
  if (code === "OM") {
    mark = input.mark;
    requireValid(["Entrada", "Salida"].includes(mark), "Selecciona si fue la entrada o la salida.");
  }
  if (["P", "PS"].includes(code)) {
    status = input.status;
    requireValid(["Aprobado", "Pendiente", "Anulado"].includes(status), "Selecciona el estado del permiso.");
  }
  const values = [person_id, code, start, end, minutes, oldShift, newShift, mark, status,
    optionalText(input.note, 500), changeType, partner, approver, restFrom, restTo];
  try {
    if (id === null) {
      const result = await db.prepare(`INSERT INTO events(${eventFields}) VALUES(${values.map(() => "?")})`)
        .bind(...values).run();
      return {id: result.meta.last_row_id};
    }
    const result = await db.prepare(`UPDATE events SET ${eventFields.map(field => field + "=?")} WHERE id=?`)
      .bind(...values, id).run();
    if (!result.meta.changes) throw new RequestError(404, "El registro ya no está disponible.");
    return {id};
  } catch (error) {
    if (String(error.message).includes("UNIQUE constraint failed")) {
      throw new RequestError(409, "Ya hay minutos para esa persona y día. Edita la celda en Tardanzas.");
    }
    throw error;
  }
}

export async function deleteEntry(db, id) {
  const result = await db.prepare("DELETE FROM events WHERE id=?").bind(id).run();
  if (!result.meta.changes) throw new RequestError(404, "El registro ya no está disponible.");
}

export async function saveTardy(db, input, today) {
  const {person_id, day, minutes} = input;
  checkDateRange("T", day, day, today);
  requireValid(Number.isInteger(minutes) && minutes >= 0 && minutes <= 1440,
    "Ingresa minutos enteros entre 0 y 1440.");
  await requirePerson(db, person_id);
  if (minutes) {
    await db.prepare(`INSERT INTO events(person_id,code,start,end,minutes,status) VALUES(?,'T',?,?,?,'Registrado')
      ON CONFLICT(person_id,start) WHERE code='T' DO UPDATE SET minutes=excluded.minutes`)
      .bind(person_id, day, day, minutes).run();
  } else {
    await db.prepare("DELETE FROM events WHERE code='T' AND person_id=? AND start=?").bind(person_id, day).run();
  }
  return {minutes};
}
