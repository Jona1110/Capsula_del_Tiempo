/**
 * ============================================================================
 * CÁPSULA 2027 — BACKEND EN GOOGLE APPS SCRIPT (Google Sheets)
 * ============================================================================
 * Pestañas requeridas en tu Google Sheet:
 * 1) "Capsulas" con encabezados en Fila 1:
 *    id_capsula | nombre_dueno | codigo_dueno | tema | fecha_desbloqueo | fecha_creacion
 *
 * 2) "Mensajes" con encabezados en Fila 1:
 *    id_mensaje | id_capsula | autor | categoria | color | mensaje | token_borrado | fecha_creacion | foto
 */

const SHEET_CAPSULAS = 'Capsulas';
const SHEET_MENSAJES = 'Mensajes';

// Cambia esta clave por la contraseña privada que quieras usar en admin.html
const ADMIN_KEY = 'CAPSULA2027_ADMIN';

function doGet(e) {
  try {
    const params = e.parameter || {};
    if (params.action === 'getCapsule') {
      return jsonResponse(getCapsuleData(params.id_capsula, params.codigo_dueno));
    }
    return jsonResponse({ ok: false, error: 'Acción GET no válida' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;

    if (action === 'createCapsule') {
      return jsonResponse(createCapsule(body));
    }
    if (action === 'addMessage') {
      return jsonResponse(addMessage(body));
    }
    if (action === 'deleteMessage') {
      return jsonResponse(deleteMessage(body));
    }
    if (action === 'adminGetAll') {
      return jsonResponse(adminGetAll(body));
    }
    if (action === 'adminDeleteMessage') {
      return jsonResponse(adminDeleteMessage(body));
    }

    return jsonResponse({ ok: false, error: 'Acción POST no válida' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

// ============================================================================
// FUNCIONES DE NEGOCIO
// ============================================================================
function createCapsule(data) {
  const nombre = String(data.nombre_dueno || '').trim().slice(0, 30);
  if (!nombre) return { ok: false, error: 'Falta el nombre del dueño' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_CAPSULAS);

  const idCapsula = randomCode(6).toLowerCase();
  const codigoDueno = randomCode(6).toUpperCase();
  const tema = data.tema || 'midnight';
  const fechaDesbloqueo = data.fecha_desbloqueo || '2027-01-01T00:00:00';
  const ahora = new Date().toISOString();

  sheet.appendRow([idCapsula, nombre, codigoDueno, tema, fechaDesbloqueo, ahora]);

  return {
    ok: true,
    id_capsula: idCapsula,
    codigo_dueno: codigoDueno,
  };
}

function getCapsuleData(idCapsula, codigoDueno) {
  if (!idCapsula) return { ok: false, error: 'Falta id_capsula' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const capRows = ss.getSheetByName(SHEET_CAPSULAS).getDataRange().getValues();

  let cap = null;
  for (let i = 1; i < capRows.length; i++) {
    if (String(capRows[i][0]) === String(idCapsula)) {
      cap = {
        id_capsula: capRows[i][0],
        nombre_dueno: capRows[i][1],
        codigo_dueno: String(capRows[i][2]),
        tema: capRows[i][3] || 'midnight',
        fecha_desbloqueo: capRows[i][4] || '2027-01-01T00:00:00',
      };
      break;
    }
  }

  if (!cap) return { ok: false, error: 'Cápsula no encontrada' };

  const esDueno = Boolean(codigoDueno && String(codigoDueno).toUpperCase() === cap.codigo_dueno);
  const desbloqueada = new Date().getTime() >= new Date(cap.fecha_desbloqueo).getTime();

  const msgRows = ss.getSheetByName(SHEET_MENSAJES).getDataRange().getValues();
  const msgs = [];

  for (let j = 1; j < msgRows.length; j++) {
    if (String(msgRows[j][1]) === String(idCapsula)) {
      msgs.push({
        id_mensaje: msgRows[j][0],
        autor: msgRows[j][2],
        categoria: msgRows[j][3],
        color: msgRows[j][4],
        // Seguridad real: el texto y la foto NUNCA se envían antes de la fecha
        mensaje: desbloqueada ? msgRows[j][5] : null,
        foto: desbloqueada ? (msgRows[j][8] || '') : '',
      });
    }
  }

  return {
    ok: true,
    id_capsula: cap.id_capsula,
    nombre_dueno: cap.nombre_dueno,
    tema: cap.tema,
    fecha_desbloqueo: cap.fecha_desbloqueo,
    desbloqueada: desbloqueada,
    es_dueno: esDueno,
    total_mensajes: msgs.length,
    esferas: msgs.map((m) => ({ color: m.color, categoria: m.categoria })),
    mensajes: desbloqueada || esDueno ? msgs : [],
  };
}

function addMessage(data) {
  const idCapsula = String(data.id_capsula || '').trim();
  const autor = String(data.autor || '').trim().slice(0, 30);
  const mensaje = String(data.mensaje || '').trim().slice(0, 320);

  if (!idCapsula || !autor || !mensaje) {
    return { ok: false, error: 'Datos incompletos' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_MENSAJES);

  const idMensaje = 'm_' + new Date().getTime() + '_' + randomCode(3);
  const tokenBorrado = randomCode(10);
  const categoria = String(data.categoria || 'Recuerdo').slice(0, 40);
  const color = String(data.color || '#f59e0b').slice(0, 60);
  const rawFoto = String(data.foto || '');
  const foto = rawFoto.startsWith('data:image/') ? rawFoto.slice(0, 48000) : '';
  const ahora = new Date().toISOString();

  sheet.appendRow([idMensaje, idCapsula, autor, categoria, color, mensaje, tokenBorrado, ahora, foto]);

  return {
    ok: true,
    id_mensaje: idMensaje,
    token_borrado: tokenBorrado,
  };
}

function deleteMessage(data) {
  const idMensaje = String(data.id_mensaje || '');
  const token = String(data.token_borrado || '');
  if (!idMensaje || !token) return { ok: false, error: 'Faltan credenciales' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_MENSAJES);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === idMensaje && String(rows[i][6]) === token) {
      const creado = new Date(rows[i][7]).getTime();
      const horas = (new Date().getTime() - creado) / (1000 * 60 * 60);
      if (horas > 24) {
        return { ok: false, error: 'Solo puedes borrar tu mensaje dentro de las primeras 24 horas' };
      }
      sheet.deleteRow(i + 1);
      return { ok: true };
    }
  }

  return { ok: false, error: 'Mensaje no encontrado o token inválido' };
}

// ============================================================================
// FUNCIONES DE ADMINISTRACIÓN (Uso exclusivo desde admin.html)
// ============================================================================
function adminGetAll(data) {
  const key = String(data.admin_key || '').trim();
  if (!key || key !== ADMIN_KEY) {
    return { ok: false, error: 'Clave de administrador incorrecta' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const capRows = ss.getSheetByName(SHEET_CAPSULAS).getDataRange().getValues();
  const msgRows = ss.getSheetByName(SHEET_MENSAJES).getDataRange().getValues();

  const capsulas = [];
  for (let i = 1; i < capRows.length; i++) {
    const id = String(capRows[i][0] || '').trim();
    if (!id) continue;
    capsulas.push({
      id_capsula: id,
      nombre_dueno: String(capRows[i][1] || ''),
      codigo_dueno: String(capRows[i][2] || ''),
      tema: String(capRows[i][3] || 'salvia'),
      fecha_desbloqueo: String(capRows[i][4] || '2027-01-01T00:00:00'),
      fecha_creacion: capRows[i][5] ? new Date(capRows[i][5]).toISOString() : '',
    });
  }

  const mensajes = [];
  for (let j = 1; j < msgRows.length; j++) {
    const idMsg = String(msgRows[j][0] || '').trim();
    if (!idMsg) continue;
    mensajes.push({
      id_mensaje: idMsg,
      id_capsula: String(msgRows[j][1] || '').trim(),
      autor: String(msgRows[j][2] || ''),
      categoria: String(msgRows[j][3] || ''),
      color: String(msgRows[j][4] || '#34d399'),
      mensaje: String(msgRows[j][5] || ''),
      fecha_creacion: msgRows[j][7] ? new Date(msgRows[j][7]).toISOString() : '',
      foto: String(msgRows[j][8] || ''),
    });
  }

  return {
    ok: true,
    capsulas: capsulas,
    mensajes: mensajes,
  };
}

function adminDeleteMessage(data) {
  const key = String(data.admin_key || '').trim();
  if (!key || key !== ADMIN_KEY) {
    return { ok: false, error: 'Clave de administrador incorrecta' };
  }

  const idMensaje = String(data.id_mensaje || '').trim();
  if (!idMensaje) {
    return { ok: false, error: 'Falta id_mensaje' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_MENSAJES);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === idMensaje) {
      sheet.deleteRow(i + 1);
      return { ok: true };
    }
  }

  return { ok: false, error: 'Mensaje no encontrado' };
}

// ============================================================================
// UTILIDADES
// ============================================================================
function randomCode(len) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
