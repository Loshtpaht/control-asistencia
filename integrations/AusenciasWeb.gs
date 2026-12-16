/** @OnlyCurrentDoc */
var AusenciasWeb = (function () {
  var URL = 'https://control-asistencia.magustin2007.chatgpt.site/api/integraciones/ausencias';
  var PREFIX = 'ASISTENCIA_WEB_AUSENCIAS|';
  var CURRENT = 'REPORTE_TURNOS_CLAVE_ACTIVA_V1';
  var SUFFIX = ' · Incapacitado';

  function key(value) {
    return String(value || '').replace(/\s*\(EST\)\s*/gi, ' ')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim().replace(/\s+/g, ' ').toUpperCase();
  }

  function turno(ss) {
    var sheet = ss.getSheetByName('CONSOLIDADO');
    if (!sheet || key(sheet.getRange('B98').getDisplayValue()) !== 'AUSENCIAS DE TURNO') {
      throw new Error('No se encontró AUSENCIAS DE TURNO en B98.');
    }
    var date = sheet.getRange('C2').getValue();
    var shift = key(sheet.getRange('C3').getDisplayValue());
    if (!(date instanceof Date) || !shift) return null;
    var iso = Utilities.formatDate(date, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
    return {sheet:sheet, date:iso, key:iso + '|' + shift};
  }

  function equipo(sheet) {
    var names = {};
    [[26,3],[30,20],[51,20],[72,20],[93,5]].forEach(function(group) {
      sheet.getRange(group[0],2,group[1],1).getDisplayValues().forEach(function(row) {
        var name = key(row[0]);
        if (name) names[name] = true;
      });
    });
    return names;
  }

  function plan(values, formulas, previous, absences, team) {
    var wanted = Object.create(null), occupied = Object.create(null);
    absences.forEach(function(name) {
      var id = key(name);
      if (id && team[id]) wanted[id] = name;
    });
    var next = values.slice(), managed = {};
    values.forEach(function(value, i) {
      if (value && (formulas[i] || !wasManaged(previous[i],value))) {
        occupied[key(value.replace(/\s*·\s*Incapacitado$/i,''))] = true;
      }
    });
    values.forEach(function(value, i) {
      if (!formulas[i] && wasManaged(previous[i],value)) {
        var id = key(value.slice(0, -SUFFIX.length));
        if (Object.prototype.hasOwnProperty.call(wanted,id) && !occupied[id]) {
          next[i] = wanted[id] + SUFFIX;
          managed[i] = next[i];
          occupied[id] = true;
        } else {
          next[i] = '';
        }
      }
    });
    var unslotted = [];
    Object.keys(wanted).forEach(function(id) {
      if (occupied[id]) return;
      var slot = next.findIndex(function(value, i) { return !value && !formulas[i]; });
      if (slot < 0) {unslotted.push(wanted[id]); return;}
      next[slot] = wanted[id] + SUFFIX;
      managed[slot] = next[slot];
      occupied[id] = true;
    });
    return {next:next,managed:managed,overflow:unslotted.length};
  }

  function wasManaged(record, value) {
    return Boolean(value && record &&
      (Array.isArray(record) ? record.indexOf(value) !== -1 : record === value));
  }

  function clearPreviousMonths(properties, date) {
    var prev = new Date(date.slice(0,7) + '-01T00:00:00Z');
    prev.setUTCMonth(prev.getUTCMonth()-1);
    var oldest = prev.toISOString().slice(0,7);
    Object.keys(properties.getProperties()).forEach(function(property) {
      if (property.indexOf(PREFIX) === 0 && property.slice(PREFIX.length, PREFIX.length+7) < oldest) {
        properties.deleteProperty(property);
      }
    });
  }

  function sync() {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) throw new Error('Ejecuta la sincronización desde el proyecto vinculado a la hoja.');
    var current = turno(ss);
    if (!current) return;
    var response = UrlFetchApp.fetch(URL + '?fecha=' + encodeURIComponent(current.date), {muteHttpExceptions:true});
    if (response.getResponseCode() !== 200) throw new Error('La web de asistencia respondió HTTP ' + response.getResponseCode());
    var data = JSON.parse(response.getContentText());
    if (data.date !== current.date || !Array.isArray(data.absences) || !data.absences.every(function(name) {return typeof name === 'string';})) {
      throw new Error('La respuesta de ausencias no corresponde a la fecha seleccionada.');
    }
    var lock = LockService.getDocumentLock();
    lock.waitLock(15000);
    try {
      var displayed = turno(ss);
      var properties = PropertiesService.getDocumentProperties();
      var active = properties.getProperty(CURRENT);
      if (!displayed || displayed.key !== current.key || (active && active !== current.key)) return;
      var storageKey = PREFIX + current.key;
      var previous = JSON.parse(properties.getProperty(storageKey) || '{}');
      var range = current.sheet.getRange('B99:B103');
      var values = range.getDisplayValues().map(function(row) {return row[0];});
      var formulas = range.getFormulas().map(function(row) {return row[0];});
      var result = plan(values,formulas,previous,data.absences,equipo(current.sheet));
      if (result.next.some(function(value,i) {return value !== values[i];})) {
        // Guarda temporalmente los valores anteriores y nuevos para que un reintento sea seguro.
        var pending = {};
        Object.keys(previous).forEach(function(i) {
          if (wasManaged(previous[i],values[i])) pending[i] = [values[i]];
        });
        Object.keys(result.managed).forEach(function(i) {
          if (!pending[i]) pending[i] = [];
          if (pending[i].indexOf(result.managed[i]) === -1) pending[i].push(result.managed[i]);
        });
        properties.setProperty(storageKey,JSON.stringify(pending));
        result.next.forEach(function(value,i) {
          if (value !== values[i]) range.getCell(i+1,1).setValue(value);
        });
        SpreadsheetApp.flush();
      }
      if (Object.keys(result.managed).length) properties.setProperty(storageKey,JSON.stringify(result.managed));
      else properties.deleteProperty(storageKey);
      clearPreviousMonths(properties,current.date);
      if (result.overflow) console.warn('Ausencias sin espacio en el turno: ' + result.overflow);
    } finally {
      lock.releaseLock();
    }
  }

  function install() {
    sync();
    var handler = 'sincronizarAusenciasWeb';
    var exists = ScriptApp.getProjectTriggers().some(function(trigger) {return trigger.getHandlerFunction() === handler;});
    if (!exists) ScriptApp.newTrigger(handler).timeBased().everyMinutes(1).create();
    SpreadsheetApp.getActiveSpreadsheet().toast('La web se consultará cada minuto.', 'Ausencias de turno', 7);
  }

  return {sync:sync,install:install,plan:plan};
})();

function instalarSincronizacionAusenciasWeb() { AusenciasWeb.install(); }
function sincronizarAusenciasWeb() { AusenciasWeb.sync(); }
