"use strict";

const $ = id => document.getElementById(id);
const apiOrigin = document.querySelector('meta[name="asistencia-api"]')?.content || "";
const VIEWS = {
  permisos: {
    nav: "Permisos personales", crumb: "Permisos", icon: "calendar",
    title: "Permisos del personal", description: "Registra y consulta los permisos personales con y sin goce de sueldo.",
    list: "Registro anual", action: "Nuevo permiso", codes: ["P", "PS"],
  },
  tardanzas: {
    nav: "Tardanzas", crumb: "Tardanzas", icon: "clock",
    title: "Llegadas tardías", description: "Una cuadrícula por mes para registrar los minutos de atraso del equipo.",
    list: "Registro de llegadas tardías", action: "Nueva tardanza", codes: ["T"],
  },
  cambios: {
    nav: "Cambios de turno", crumb: "Cambios de turno", icon: "arrows",
    title: "Cambios de turno", description: "Registra cambios de turno, cambios de descansos y movimientos operativos autorizados.",
    list: "Cambios del mes", action: "Nuevo cambio", codes: ["CT"],
  },
  olvidos: {
    nav: "Olvidos de marcación", crumb: "Olvidos de marcación", icon: "checklist",
    title: "Olvidos de marcación", description: "Controla las entradas y salidas sin marcar. Cada persona dispone de tres al mes.",
    list: "Olvidos del mes", action: "Nuevo olvido", codes: ["OM"],
  },
  incapacidades: {
    nav: "Incapacidades", crumb: "Incapacidades", icon: "cross",
    title: "Incapacidades", description: "Registra los periodos de incapacidad con y sin goce de sueldo.",
    list: "Incapacidades del mes", action: "Nueva incapacidad", codes: ["I", "IS"],
  },
  otros: {
    nav: "Otros permisos", crumb: "Otros permisos", icon: "file",
    title: "Otros permisos", description: "Consulta y registra los demás permisos y novedades del horario.",
    list: "Registros del mes", action: "Nuevo registro", codes: ["PM", "PD", "EP", "FI", "MC"],
  },
};

const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 4h.01M12 14h.01M15 14h.01m-6 3h.01M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrows: '<path d="M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4"/>',
  checklist: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10l1.5 1.5 3-3m-4.5 7 1.5 1.5 3-3m2-3h1m-1 5h1"/>',
  cross: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8m-4-4h8"/>',
  file: '<path d="M7 3h7l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h4M8 12h7m-7 4h7"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-14a3 3 0 0 1 0 6m3 8v-2a4 4 0 0 0-2-3.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4m4 5v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  edit: '<path d="m15 5 4 4M5 15l-1 5 5-1L20 8a2 2 0 0 0-4-4Z"/>',
  delete: '<path d="M4 7h16m-13 0 .8 12a2 2 0 0 0 2 2h4.4a2 2 0 0 0 2-2L17 7M9 7V4h6v3m-5 4v6m4-6v6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.5-3.3 1.6 1.6 0 0 1 1.2-2.7h2A3.3 3.3 0 0 0 21 11.7 9 9 0 0 0 12 3ZM7.5 12h.01M9 7.5h.01M14 7h.01M17.5 10h.01"/>',
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.file}</svg>`;
}
document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));

const state = {
  view: "permisos", period: "", mode: "records", kind: "", status: "",
  search: "", movement: "", theme: "marino-nude", data: null, meta: null, edit: null, delete: null, request: 0,
};
const themes = {
  "marino-nude": {name:"Azul marino + Nude", colors:["#1E3A5F", "#E8B4A0"]},
  "rojo-blanco": {name:"Rojo + Blanco", colors:["#E63946", "#FFFFFF"]},
};
let activeRequest;
let toastTimer;
let searchTimer;

function html(text) {
  return String(text ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

async function api(url, init = {}) {
  const response = await fetch(apiOrigin + url, {
    ...init, headers: init.body ? { "Content-Type": "application/json" } : {},
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data.detail === "string" ? data.detail : "Revisa los datos del registro e inténtalo de nuevo.";
    throw new Error(message);
  }
  return data;
}

function toast(text, error = false) {
  clearTimeout(toastTimer);
  const el = $("toast");
  el.textContent = text;
  el.className = error ? "toast error" : "toast";
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

function splitDate(value) {
  return new Date(`${value}T12:00:00Z`);
}
function shortDate(value) {
  return new Intl.DateTimeFormat("es-SV",{day:"numeric",month:"short",timeZone:"UTC"})
    .format(splitDate(value)).replaceAll(".", "");
}
function displayRange(begin,end) {
  return begin===end ? shortDate(begin) : `${shortDate(begin)} – ${shortDate(end)}`;
}
function monthText(value) {
  const label = new Intl.DateTimeFormat("es-SV",{month:"long",year:"numeric",timeZone:"UTC"}).format(splitDate(`${value}-01`));
  return label[0].toUpperCase()+label.slice(1);
}
function queryString() {
  const params = new URLSearchParams({period:state.period});
  if (state.search) params.set("search",state.search);
  if (state.kind && state.mode==="records") params.set("kind",state.kind);
  if (state.status && state.mode==="records") params.set("status",state.status);
  if (state.movement && state.view==="cambios") params.set("movement",state.movement);
  if (state.mode==="summary") params.set("summary","true");
  return params;
}

function updatePdf() {
  if (!state.meta) return;
  const params=queryString();
  params.set("theme",state.theme);
  $("pdf-link").href = `${apiOrigin}/api/pdf/${state.view}?${params}`;
}

function applyTheme(theme) {
  state.theme=Object.hasOwn(themes,theme)?theme:"marino-nude";
  document.documentElement.dataset.theme=state.theme;
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  updatePdf();
}

function paintThemes() {
  $("theme-options").innerHTML=Object.entries(themes).map(([key,{name,colors}])=>`
    <button class="palette-option" type="button" data-theme="${key}" aria-pressed="${state.theme===key}">
      <span class="palette-name"><span class="swatches" aria-hidden="true">${colors.map(color=>`<i style="background:${color}"></i>`).join("")}</span>${name}</span>
      <span class="palette-indicator">${state.theme===key?icon("check"):""}</span>
    </button>`).join("");
}

function paintNavigation() {
  $("nav").innerHTML = Object.entries(VIEWS).map(([key,view]) => `
    <a href="#${key}" ${key===state.view?'aria-current="page"':""}>${icon(view.icon)}<span>${view.nav}</span></a>`).join("");
}

function option(value, text, current) {
  return `<option value="${html(value)}"${value===current?" selected":""}>${html(text)}</option>`;
}

function paintShell() {
  const view=VIEWS[state.view];
  paintNavigation();
  $("crumb").textContent=view.crumb;
  $("view-title").textContent=view.title;
  $("view-description").textContent=view.description;
  $("new-label").textContent=view.action;
  $("registry-title").textContent=view.list;
  $("period-caption").textContent=state.view==="permisos"?"Año":"Mes";
  const periods=state.view==="permisos"?state.meta.years:state.meta.months;
  $("period").innerHTML=periods.map(value=>option(value,state.view==="permisos"?value:monthText(value),state.period)).join("");
  $("registry-detail").textContent=state.view==="permisos"
    ?"Permisos con y sin goce en el mismo registro."
    :state.view==="tardanzas"
    ?"Selecciona una celda para anotar los minutos. Usa 0 o borra el valor para retirarlos."
    :"Consulta el mes actual y el anterior.";
  const summaryLabel=state.view==="permisos"?"Días por persona":state.view==="olvidos"?"Saldo por persona":"";
  $("segments").innerHTML=summaryLabel?[
    ["records","Movimientos"],["summary",summaryLabel]
  ].map(([mode,label])=>`<button class="segment" type="button" data-mode="${mode}" aria-pressed="${mode===state.mode}">${label}</button>`).join(""):"";
  let filters="";
  if (view.codes.length>1 && state.mode==="records") {
    const caption=state.view==="permisos"?"Todos los permisos":"Todos los códigos";
    filters+=`<select id="kind-filter" aria-label="Filtrar por código">${option("",caption,state.kind)}${view.codes.map(code=>option(code,`${code} · ${state.meta.codes[code]}`,state.kind)).join("")}</select>`;
  }
  if(state.view==="permisos" && state.mode==="records") {
    filters+=`<select id="status-filter" aria-label="Filtrar por estado">${option("","Todos los estados",state.status)}${["Aprobado","Pendiente","Anulado"].map(s=>option(s,s,state.status)).join("")}</select>`;
  }
  if(state.view==="cambios") {
    const types=Object.entries(state.meta.change_types);
    filters+=`<select id="movement-filter" aria-label="Filtrar por tipo de movimiento">${[["","Todos los tipos de movimiento"],...types,["legacy","Sin tipo indicado"]].map(([key,label])=>option(key,label,state.movement)).join("")}</select>`;
  }
  $("filters").innerHTML=filters;
  updatePdf();
}

function selectView() {
  if (!state.meta) return;
  const hash=location.hash.slice(1);
  state.view=Object.hasOwn(VIEWS,hash)?hash:"permisos";
  state.period=state.view==="permisos"?state.meta.year:state.meta.month;
  state.search=state.kind=state.status=state.movement="";
  state.mode="records";
  state.data=null;
  $("search").value="";
  $("sidebar").classList.remove("open");
  $("menu-toggle").setAttribute("aria-expanded","false");
  $("stats").innerHTML="";
  $("table-wrap").innerHTML='<div class="empty">Cargando registros…</div>';
  $("table-foot").textContent="";
  paintShell();
  load();
}

async function load() {
  const id=++state.request;
  activeRequest?.abort();
  activeRequest=new AbortController();
  updatePdf();
  try {
    const data=await api(`/api/view/${state.view}?${queryString()}`,{signal:activeRequest.signal});
    if (id!==state.request) return;
    state.data=data;
    paintData();
  } catch(error) {
    if (error.name==="AbortError" || id!==state.request) return;
    $("table-wrap").innerHTML=`<div class="empty"><strong>No se pudieron cargar los registros.</strong>${html(error.message)}</div>`;
    $("table-foot").textContent="";
  }
}

function stat(name,value,note,mark,tone="") {
  return `<article class="stat"><div><div class="stat-label">${html(name)}</div><div class="stat-number">${html(value)}</div><div class="stat-meta">${html(note)}</div></div><span class="stat-icon ${tone}">${icon(mark)}</span></article>`;
}

function stats(rows,people) {
  const peopleCount=new Set(rows.flatMap(row=>row.partner_id?[row.person_id,row.partner_id]:[row.person_id])).size;
  if (state.view==="permisos") {
    const approved=rows.filter(row=>row.status==="Aprobado");
    const paid=approved.filter(row=>row.code==="P").reduce((sum,row)=>sum+row.days,0);
    const unpaid=approved.filter(row=>row.code==="PS").reduce((sum,row)=>sum+row.days,0);
    return [
      stat("Días con goce",paid,"De permisos aprobados","calendar"),
      stat("Días sin goce",unpaid,"De permisos aprobados","calendar","amber"),
      stat("Personas con permisos",peopleCount,"Con registros en la vista","people","blue"),
    ].join("");
  }
  if (state.view==="tardanzas") {
    return [
      stat("Minutos de retraso",rows.reduce((sum,row)=>sum+row.minutes,0),"Total del mes","clock"),
      stat("Llegadas tardías",rows.length,"Registros del mes","checklist","amber"),
      stat("Personas con tardanzas",peopleCount,"En el periodo seleccionado","people","blue"),
    ].join("");
  }
  if (state.view==="olvidos") {
    return [
      stat("Olvidos de marcación",rows.length,"Registros del mes","checklist"),
      stat("Personas con olvidos",peopleCount,"En el periodo seleccionado","people","blue"),
      stat("Sobre el límite",people.filter(p=>p.missed>state.meta.missed_limit).length,"Por encima de 3 en el mes","info","amber"),
    ].join("");
  }
  const changeDays=rows.flatMap(r=>r.change_type==="rest_exchange"?[r.rest_from,r.rest_to]:[r.start])
    .filter(day=>day.startsWith(state.period+"-"));
  return [
    stat(state.view==="cambios"?"Cambios registrados":state.view==="incapacidades"?"Incapacidades":"Registros",rows.length,"En el mes seleccionado",VIEWS[state.view].icon),
    stat(state.view==="cambios"?"Personas involucradas":"Personas registradas",peopleCount,"Con movimientos en la vista","people","blue"),
    stat(state.view==="cambios"?"Días con cambios":"Días registrados",
      state.view==="cambios"?new Set(changeDays).size:rows.reduce((sum,r)=>sum+r.days,0),
      "En el periodo seleccionado","calendar","amber"),
  ].join("");
}

function avatar(person) {
  const id=person.person_id ?? person.id;
  const initials=person.name.split(/\s+/).slice(0,2).map(n=>n[0]).join("");
  return `<div class="person"><span class="avatar a${Number(id)%4}">${html(initials)}</span><div><strong>${html(person.name)}</strong><small>${html(person.role)} · ${html(person.team)}</small></div></div>`;
}

function actionButtons(entry) {
  return `<div class="actions">
    <button type="button" class="icon-button" data-edit="${entry.id}" title="Editar registro" aria-label="Editar registro de ${html(entry.name)}">${icon("edit")}</button>
    <button type="button" class="icon-button delete" data-delete="${entry.id}" title="Eliminar registro" aria-label="Eliminar registro de ${html(entry.name)}">${icon("delete")}</button>
  </div>`;
}

function shiftDetail(before,after,person) {
  const label=`De ${before} a ${after}`;
  return `<div class="shift-detail" title="${html(person?`${person}. ${label}`:label)}"><span>${html(before)}</span><span class="shift-arrow" aria-label="pasa a">→</span><strong>${html(after)}</strong></div>`;
}

function changeDetail(row) {
  const restExchange=row.change_type==="rest_exchange";
  const before=restExchange?shortDate(row.rest_from):row.old_shift;
  const after=restExchange?shortDate(row.rest_to):row.new_shift;
  const counterpart=row.partner_name? `<div class="shift-companion">${shiftDetail(after,before,row.partner_name)}</div>`:"";
  return shiftDetail(before,after,row.name)+counterpart;
}

function recordTable(rows) {
  if (!rows.length) return '<div class="empty"><strong>Sin registros para mostrar</strong><span>Prueba con otros filtros o agrega un registro.</span></div>';
  const view=state.view;
  const changes=view==="cambios";
  const detail=changes?"Antes → después":view==="olvidos"?"Marcación":"Días";
  return `<table class="records record-list"><thead><tr><th scope="col">${changes?"Participantes":"Persona"}</th><th scope="col">${changes?"Tipo de movimiento":"Código y significado"}</th><th scope="col">Fecha</th><th scope="col">${detail}</th><th scope="col">Estado</th><th scope="col" class="action-head">Acciones</th></tr></thead>
    <tbody>${rows.map(r=>`<tr>
      <td class="record-person${changes?" change-participants":""}">${avatar(r)}${r.partner_name?`<small class="partner-name">Con ${html(r.partner_name)}</small>`:""}</td>
      <td class="record-code"><div class="code-cell">${r.change_type==="rest_exchange"?"":`<span class="code ${html(r.code)}">${html(r.code)}</span>`}<span>${html(changes?(state.meta.change_types[r.change_type] || "Cambio de turno"):r.label)}${r.approved_by?`<small class="approval-name">Aprobó ${html(r.approved_by)}</small>`:""}${changes&&!r.change_type?'<small class="approval-name">Sin tipo indicado</small>':""}</span></div></td>
      <td class="date-cell record-date">${html(r.change_type==="rest_exchange"?[r.start,r.end].map(shortDate).join(" / "):displayRange(r.start,r.end))}</td>
      <td class="record-detail${changes?" change-detail":""}" data-label="${detail}">${changes?changeDetail(r):view==="olvidos"?html(r.mark):html(r.days)}</td>
      <td class="record-status"><span class="badge ${r.status==="Pendiente"?"pending":r.status==="Anulado"?"canceled":""}">${html(r.status)}</span></td>
      <td class="record-actions">${actionButtons(r)}</td>
    </tr>`).join("")}</tbody></table>`;
}

function summaryTable(people) {
  if (!people.length) return '<div class="empty"><strong>Sin coincidencias</strong><span>Prueba con otro nombre.</span></div>';
  const permit=state.view==="permisos";
  return `<table class="records"><thead><tr><th scope="col">Persona</th>${(permit?["Días con goce", "Días sin goce", "Disponibles con goce","Días con goce en exceso"]:["Olvidos usados","Disponibles","Exceso"]).map(name=>`<th scope="col" class="number-cell">${name}</th>`).join("")}
    </tr></thead><tbody>${people.map(p=>{
      const over=permit?Math.max(0,p.paid-state.meta.paid_limit):Math.max(0,p.missed-state.meta.missed_limit);
      return `<tr><td>${avatar(p)}</td>${permit?`<td class="number-cell">${p.paid}</td><td class="number-cell">${p.unpaid}</td>`:`<td class="number-cell">${p.missed}</td>`}
      <td class="number-cell">${permit?p.paid_remaining:p.missed_remaining}</td>
      <td class="number-cell">${over?`<span class="badge over">${over}</span>`:"0"}</td></tr>`;
    }).join("")}</tbody></table>`;
}

function tardyGrid(data) {
  if (!data.people.length) return '<div class="empty"><strong>Sin coincidencias</strong><span>Prueba con otro nombre.</span></div>';
  const map=new Map(data.rows.map(r=>[`${r.person_id}|${r.start}`,r.minutes]));
  const days=Array.from({length:data.days},(_,i)=>{
    const n=i+1;
    const date=`${state.period}-${String(n).padStart(2,"0")}`;
    return {n,date};
  });
  const daily=Array(data.days).fill(0);
  const body=data.people.map(person=>{
    let total=0;
    const cells=days.map((day,i)=>{
      const value=map.get(`${person.id}|${day.date}`) || 0;
      daily[i]+=value;
      total+=value;
      const label=`${person.name}, ${shortDate(day.date)}, ${value?value+" minutos":"sin minutos"}`;
      return `<td><button type="button" class="grid-cell ${value?"filled":""}" data-person="${person.id}" data-day="${day.date}" data-value="${value}" aria-label="${html(label)}">${value||""}</button></td>`;
    });
    return `<tr><td class="sticky-name" title="${html(person.name)}">${html(person.name)}</td>${cells.join("")}<td class="total-col">${total}</td></tr>`;
  }).join("");
  return `<table class="records grid"><thead><tr><th class="sticky-name" scope="col">Nombre</th>
      ${days.map(day=>`<th scope="col" title="Día ${day.n}">${day.n}</th>`).join("")}<th class="total-col" scope="col">Total min.</th></tr></thead>
      <tbody>${body}</tbody><tfoot><tr><td class="sticky-name">Total general</td>${daily.map(n=>`<td>${n}</td>`).join("")}<td>${daily.reduce((sum,n)=>sum+n,0)}</td></tr></tfoot></table>`;
}

function paintData() {
  const {rows,people}=state.data;
  $("stats").innerHTML=stats(rows,people);
  const table=$("table-wrap");
  const left=table.scrollLeft;
  if(state.view==="tardanzas") {
    table.innerHTML=tardyGrid(state.data);
  } else if(state.mode==="summary") {
    table.innerHTML=summaryTable(people);
  } else {
    table.innerHTML=recordTable(rows);
  }
  table.scrollLeft=left;
  const shown=state.view==="tardanzas" || state.mode==="summary"?people.length:rows.length;
  const footerText=state.view==="tardanzas" || state.mode==="summary"?(shown===1?"persona":"personas"):(shown===1?"registro":"registros");
  $("table-foot").innerHTML=`<span><strong>${shown}</strong> ${footerText}</span><span>${
    state.view==="permisos"?"Los saldos anuales se calculan con permisos aprobados.":state.view==="tardanzas"?"Minutos de retraso por día.":"Mes actual y anterior completo."
  }</span>`;
}

function field(id,label,contents,full=false,helper="") {
  return `<div class="field${full?" full":""}"><label id="${id}-label" for="${id}">${label}</label>${contents}${helper}</div>`;
}

function toggleField(control, visible) {
  control.closest(".field").hidden=!visible;
  control.disabled=!visible;
}

function personPicker(id,name,value) {
  return `<div class="person-picker">
    <input type="hidden" name="${name}" value="${value??""}">
    <button id="${id}" class="picker-toggle" type="button" aria-expanded="false" aria-controls="${id}-menu" aria-labelledby="${id}-label ${id}-value">
      <span id="${id}-value"></span>${icon("chevron")}
    </button>
    <div id="${id}-menu" class="picker-menu" hidden>
      <div class="picker-search">${icon("search")}<input type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-list" aria-label="Buscar por nombre" placeholder="Buscar por nombre…" autocomplete="off"></div>
      <ul id="${id}-list" class="picker-list" role="listbox" aria-labelledby="${id}-label"></ul>
      <p class="picker-empty" role="status" hidden>Sin coincidencias</p>
    </div>
  </div>`;
}

function searchableName(name) {
  return name.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu,"");
}

function activatePersonPicker(id, excluded=()=>0) {
  const button=$(id);
  const picker=button.parentElement;
  const value=picker.querySelector('input[type="hidden"]');
  const choice=$(`${id}-value`);
  const menu=$(`${id}-menu`);
  const search=menu.querySelector("input");
  const list=$(`${id}-list`);
  const empty=menu.querySelector(".picker-empty");
  let active=-1;
  let matches=[];

  function paintChoice() {
    const person=state.meta.people.find(p=>p.id===Number(value.value));
    choice.textContent=person?.name||"Selecciona una persona";
    choice.classList.toggle("placeholder",!person);
  }
  function setActive(index) {
    active=index;
    [...list.children].forEach((li,i)=>li.classList.toggle("highlighted",i===active));
    const selected=list.children[active];
    if(selected) {
      search.setAttribute("aria-activedescendant",selected.id);
      selected.scrollIntoView({block:"nearest"});
    } else search.removeAttribute("aria-activedescendant");
  }
  function paintList() {
    const terms=searchableName(search.value).trim().split(/\s+/);
    matches=state.meta.people.filter(person=>{
      const name=searchableName(person.name);
      return person.id!==excluded() && terms.every(term=>name.includes(term));
    });
    list.innerHTML=matches.map(p=>`<li id="${id}-option-${p.id}" class="picker-option" role="option" aria-selected="${Number(value.value)===p.id}" data-id="${p.id}">${html(p.name)}<small>${html(p.role)} · ${html(p.team)}</small></li>`).join("");
    empty.hidden=matches.length>0;
    setActive(-1);
    list.scrollTop=0;
  }
  function close() {
    button.setAttribute("aria-expanded","false");
    search.setAttribute("aria-expanded","false");
    menu.hidden=true;
  }
  function choose(personId) {
    value.value=personId;
    paintChoice();
    close();
    button.focus();
    value.dispatchEvent(new Event("change",{bubbles:true}));
  }
  button.addEventListener("click",()=>{
    if(!menu.hidden) {close();return;}
    search.value="";
    menu.hidden=false;
    button.setAttribute("aria-expanded","true");
    search.setAttribute("aria-expanded","true");
    paintList();
    search.focus();
  });
  picker.addEventListener("focusout",e=>{
    if(!picker.contains(e.relatedTarget)) close();
  });
  search.addEventListener("input",paintList);
  search.addEventListener("keydown",e=>{
    if(e.key==="ArrowDown" || e.key==="ArrowUp") {
      e.preventDefault();
      if(!matches.length)return;
      setActive(e.key==="ArrowDown"?Math.min(active+1,matches.length-1):active<0?matches.length-1:Math.max(active-1,0));
    } else if(e.key==="Enter") {
      e.preventDefault();
      const person=matches[active] || (matches.length===1?matches[0]:null);
      if(person)choose(person.id);
    } else if(e.key==="Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      button.focus();
    }
  });
  list.addEventListener("pointerdown",e=>e.preventDefault());
  list.addEventListener("click",e=>{
    const item=e.target.closest("[data-id]");
    if(item)choose(Number(item.dataset.id));
  });
  paintChoice();
  return {value, paintChoice};
}

const codeNotes = {
  P: "Cada día aprobado descuenta un día del saldo anual de cinco.",
  PS: "Los días se acumulan en el total anual de permisos sin goce.",
  CT: "Registra el horario anterior y el nuevo horario.",
  OM: "Registra una entrada o salida por movimiento.",
  T: "Ingresa el retraso en minutos enteros.",
};

function showEntry(entry=null) {
  const view=VIEWS[state.view];
  state.edit=entry;
  $("dialog-title").textContent=entry?"Editar registro":view.action;
  $("dialog-subtitle").textContent=state.view==="permisos"?"Los permisos aprobados se incluyen en el control anual.":"Completa los datos para guardar el movimiento.";
  const endFields=!["tardanzas","cambios","olvidos"].includes(state.view);
  const selected=entry?.code || view.codes[0];
  const suggested=state.view==="permisos"
    ? (state.period===state.meta.year?state.meta.day:`${state.period}-01-01`)
    : (state.period===state.meta.month?state.meta.day:`${state.period}-01`);
  const person=field("entry-person","Persona",personPicker("entry-person","person_id",entry?.person_id),true);
  const code=field("entry-code","Código y significado",`<select required id="entry-code" name="code" aria-describedby="code-description">${view.codes.map(c=>option(c,`${c} · ${state.meta.codes[c]}`,selected)).join("")}</select>`,true,
    `<small class="code-description" id="code-description">${html(codeNotes[selected] || "El código se mostrará junto al detalle en el informe.")}</small>`);
  const dateField=field("entry-start",endFields?"Fecha inicial":"Fecha",`<input required id="entry-start" name="start" type="date" value="${html(entry?.start||suggested)}">`,state.view==="cambios");
  const endField=endFields?field("entry-end","Fecha final",`<input required id="entry-end" name="end" type="date" value="${html(entry?.end||suggested)}">`):"";
  let extra="";
  let movement="";
  if(state.view==="permisos") {
    extra=field("entry-status","Estado",`<select id="entry-status" name="status">${["Aprobado","Pendiente","Anulado"].map(value=>option(value,value,entry?.status||"Aprobado")).join("")}</select>`);
  }
  if(state.view==="tardanzas") {
    extra=field("entry-minutes","Minutos de retraso",`<input required id="entry-minutes" name="minutes" type="number" min="1" max="1440" step="1" value="${entry?.minutes||""}">`);
  }
  if(state.view==="cambios") {
    const type=entry?entry.change_type||"":"exchange";
    const typeOptions=[...(entry&&!entry.change_type?[["","Selecciona un tipo"]]:[]),...Object.entries(state.meta.change_types)];
    movement=field("entry-movement","Tipo de movimiento",`<select required id="entry-movement" name="change_type">${typeOptions.map(([key,label])=>option(key,label,type)).join("")}</select>`,true)
      +field("entry-partner","¿Con quién cambia?",personPicker("entry-partner","partner_id",entry?.partner_id),true)
      +field("entry-approver","Aprobado por",`<input id="entry-approver" name="approved_by" maxlength="120" placeholder="Nombre de quien autorizó el movimiento" value="${html(entry?.approved_by)}">`,true);
    extra=[["old_shift","Turno anterior"],["new_shift","Turno nuevo"]].map(([name,label])=>
      field("entry-"+name,label,`<select required id="entry-${name}" name="${name}">${option("","Elegir turno",entry?.[name]||"")}${state.meta.shifts.map(value=>option(value,value,entry?.[name]||"")).join("")}</select>`)
    ).join("")+[["rest_from","Descanso original · Persona 1"],["rest_to","Descanso original · Persona 2"]].map(([name,label])=>
      field("entry-"+name,label,`<input required id="entry-${name}" name="${name}" type="date" value="${html(entry?.[name])}" aria-describedby="exchange-preview">`)
    ).join("")+`<p id="exchange-preview" class="field full change-example" aria-live="polite" hidden></p>`;
  }
  if(state.view==="olvidos") {
    extra=field("entry-mark","Marcación",`<select required id="entry-mark" name="mark">${["Entrada","Salida"].map(m=>option(m,m,entry?.mark||"Entrada")).join("")}</select>`);
  }
  const note=field("entry-note","Observación (opcional)",`<textarea id="entry-note" name="note" maxlength="500" placeholder="Agrega un detalle si hace falta">${html(entry?.note||"")}</textarea>`,true);
  $("entry-fields").innerHTML=person+movement+code+dateField+endField+extra+note;
  $("entry-error").hidden=true;
  const primary=activatePersonPicker("entry-person");
  if(state.view==="cambios") {
    const type=$("entry-movement");
    const partner=activatePersonPicker("entry-partner",()=>Number(primary.value.value));
    const approver=$("entry-approver");
    const hint=$("exchange-preview");
    const restFrom=$("entry-rest_from");
    const restTo=$("entry-rest_to");
    const oldShift=$("entry-old_shift");
    const newShift=$("entry-new_shift");
    function updateMovement() {
      const rests=type.value==="rest_exchange";
      const exchange=rests || type.value==="exchange";
      const operational=type.value==="operational";
      toggleField(partner.value,exchange);
      toggleField(approver,operational);
      approver.required=operational;
      [$("entry-start"),oldShift,newShift].forEach(control=>toggleField(control,!rests));
      [restFrom,restTo].forEach(control=>toggleField(control,rests));
      $("entry-code").closest(".field").hidden=rests;
      const previous=rests?restFrom.value:oldShift.value;
      const next=rests?restTo.value:newShift.value;
      const person=state.meta.people.find(p=>p.id===Number(primary.value.value));
      const swap=state.meta.people.find(p=>p.id===Number(partner.value.value));
      hint.hidden=!(exchange && person && swap && previous && next && previous!==next);
      if(!hint.hidden) {
        hint.textContent=rests
          ? `${person.name} pasa del ${shortDate(previous)} al ${shortDate(next)}.\n${swap.name} pasa del ${shortDate(next)} al ${shortDate(previous)}.`
          : `${swap.name} pasa de ${next} al turno de ${previous}.`;
      } else hint.textContent="";
    }
    primary.value.addEventListener("change",()=>{
      if(primary.value.value===partner.value.value) {
        partner.value.value="";
        partner.paintChoice();
      }
      updateMovement();
    });
    [type,partner.value,oldShift,newShift,restFrom,restTo].forEach(el=>el.addEventListener("change",updateMovement));
    updateMovement();
  }
  $("entry-code").addEventListener("change",e=>{
    $("code-description").textContent=codeNotes[e.target.value] || "El código se mostrará junto al detalle en el informe.";
  });
  if (endFields) $("entry-start").addEventListener("change",e=>{
    const until=$("entry-end");
    if (!until.value || until.value<e.target.value) until.value=e.target.value;
  });
  $("entry-dialog").showModal();
  $("entry-person").focus();
}

$("entry-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const submit=$("save-entry");
  submit.disabled=true;
  $("entry-error").hidden=true;
  const payload=Object.fromEntries(new FormData(e.target));
  payload.person_id=Number(payload.person_id);
  if(payload.partner_id) payload.partner_id=Number(payload.partner_id);
  else delete payload.partner_id;
  if(payload.minutes) payload.minutes=Number(payload.minutes);
  try {
    if(!payload.person_id) {
      $("entry-person").focus();
      throw new Error("Selecciona una persona.");
    }
    if(["exchange","rest_exchange"].includes(payload.change_type) && !payload.partner_id) {
      $("entry-partner").focus();
      throw new Error("Selecciona con quién se hace el intercambio.");
    }
    if(payload.change_type==="rest_exchange" && payload.rest_from===payload.rest_to) {
      $("entry-rest_to").focus();
      throw new Error("Los descansos deben corresponder a fechas distintas.");
    }
    const editing=state.edit;
    await api(editing?`/api/entries/${editing.id}`:"/api/entries",{method:editing?"PUT":"POST",body:JSON.stringify(payload)});
    $("entry-dialog").close();
    toast(editing?"Cambios guardados.":"Registro guardado.");
    await load();
  } catch(error) {
    $("entry-error").textContent=error.message;
    $("entry-error").hidden=false;
  } finally {
    submit.disabled=false;
  }
});

function showDelete(entry) {
  state.delete=entry;
  $("confirm-copy").textContent=`${entry.label} de ${entry.name}, ${displayRange(entry.start,entry.end)}. Se actualizarán los totales.`;
  $("confirm-dialog").showModal();
  $("confirm-dialog").querySelector("[data-close]:not(.icon-button)").focus();
}

$("confirm-delete").addEventListener("click",async ()=>{
  const element=$("confirm-delete");
  element.disabled=true;
  try {
    await api(`/api/entries/${state.delete.id}`,{method:"DELETE"});
    $("confirm-dialog").close();
    toast("Registro eliminado.");
    await load();
  } catch(error) {
    toast(error.message,true);
  } finally {
    element.disabled=false;
  }
});

function editCell(button) {
  const old=Number(button.dataset.value);
  const input=document.createElement("input");
  input.type="number";
  input.min="0";
  input.max="1440";
  input.step="1";
  input.inputMode="numeric";
  input.className="grid-input";
  input.value=old||"";
  input.setAttribute("aria-label",button.getAttribute("aria-label"));
  button.replaceWith(input);
  input.focus();
  input.select();
  let committed=false;
  function reset() {
    if(input.isConnected) input.replaceWith(button);
  }
  async function save() {
    if(committed)return;
    committed=true;
    const value=input.value===""?0:Number(input.value);
    if (input.validity.badInput || !Number.isInteger(value) || value<0 || value>1440) {
      toast("Ingresa minutos enteros entre 0 y 1440.",true);
      reset();
      return;
    }
    if(value===old) {
      reset();
      return;
    }
    input.disabled=true;
    try {
      await api("/api/tardanzas/celda",{method:"PUT",body:JSON.stringify({
        person_id:Number(button.dataset.person),day:button.dataset.day,minutes:value,
      })});
      toast(value?"Minutos guardados.":"Minutos retirados.");
      await load();
    } catch(error) {
      reset();
      toast(error.message,true);
    }
  }
  input.addEventListener("blur",save,{once:true});
  input.addEventListener("keydown",e=>{
    if(e.key==="Enter") { e.preventDefault(); save(); }
    if(e.key==="Escape") { e.preventDefault(); committed=true; reset(); button.focus(); }
  });
}

$("table-wrap").addEventListener("click",e=>{
  const target=e.target.closest("button[data-edit],button[data-delete],button.grid-cell");
  if (!target || !state.data) return;
  if(target.matches(".grid-cell")) {editCell(target);return;}
  const id=Number(target.dataset.edit || target.dataset.delete);
  const row=state.data.rows.find(record=>record.id===id);
  if(!row)return;
  if(target.dataset.edit)showEntry(row);
  else showDelete(row);
});
$("segments").addEventListener("click",e=>{
  const button=e.target.closest("[data-mode]");
  if(!button || state.mode===button.dataset.mode)return;
  state.mode=button.dataset.mode;
  state.kind=state.status="";
  paintShell();
  load();
});
$("filters").addEventListener("change",e=>{
  if(e.target.id==="kind-filter")state.kind=e.target.value;
  if(e.target.id==="status-filter")state.status=e.target.value;
  if(e.target.id==="movement-filter")state.movement=e.target.value;
  load();
});
$("period").addEventListener("change",e=>{
  state.period=e.target.value;
  load();
});
$("search").addEventListener("input",e=>{
  clearTimeout(searchTimer);
  state.search=e.target.value;
  searchTimer=setTimeout(load,220);
});
$("new-button").addEventListener("click",()=>{if(state.meta)showEntry();});
$("rules-button").addEventListener("click",()=>$("rules-dialog").showModal());
$("theme-button").addEventListener("click",()=>{
  paintThemes();
  $("theme-dialog").showModal();
  $("theme-options").querySelector('[aria-pressed="true"]').focus();
});
$("theme-options").addEventListener("click",e=>{
  const button=e.target.closest("button[data-theme]");
  if(!button)return;
  applyTheme(button.dataset.theme);
  try { localStorage.setItem("asistencia-theme",state.theme); } catch {}
  paintThemes();
  $("theme-options").querySelector('[aria-pressed="true"]').focus();
});
$("menu-toggle").addEventListener("click",()=> {
  const open=$("sidebar").classList.toggle("open");
  $("menu-toggle").setAttribute("aria-expanded",String(open));
});
document.querySelectorAll("dialog").forEach(dialog=>{
  dialog.addEventListener("click",e=>{
    if (e.target.closest("[data-close]") || e.target===dialog) dialog.close();
  });
});
window.addEventListener("hashchange",selectView);

async function start() {
  try { applyTheme(localStorage.getItem("asistencia-theme")); } catch {}
  try {
    state.meta=await api("/api/meta");
    $("demo-status").hidden=!state.meta.demo;
    selectView();
  } catch(error) {
    $("table-wrap").innerHTML=`<div class="empty"><strong>No fue posible iniciar la vista.</strong><span>${html(error.message)}</span></div>`;
  }
}
start();
