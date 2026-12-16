import home from "../static/index.html";
import style from "../static/styles.css";
import logo from "../static/marca.svg";
import dashboard from "../static/app.js" with { type: "text" };
import { RequestError, deleteEntry, ensureDemo, loadView, meta, purge, saveEntry, saveTardy, todayISO } from "./attendance.js";
import { makePdf } from "./pdf.js";

const assets = {
  "/": [home, "text/html; charset=utf-8"],
  "/static/styles.css": [style, "text/css; charset=utf-8"],
  "/static/app.js": [dashboard, "text/javascript; charset=utf-8"],
  "/static/marca.svg": [logo, "image/svg+xml"],
};

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

function json(value, status = 200) {
  return Response.json(value, {status, headers});
}

async function body(request) {
  const content = await request.json().catch(() => null);
  if (!content || Array.isArray(content) || typeof content !== "object") {
    throw new RequestError(400, "Envía los datos del registro.");
  }
  return content;
}

async function serve(request, env) {
  const {method} = request;
  const url = new URL(request.url);
  const path = url.pathname;
  if (!request.headers.get("oai-authenticated-user-id")) {
    if (path === "/" && method === "GET") return Response.redirect(new URL("/signin-with-chatgpt", url), 302);
    return json({detail: "Inicia sesión para consultar los registros."}, 401);
  }
  if (method === "GET" && Object.hasOwn(assets, path)) {
    const [source, contentType] = assets[path];
    return new Response(source, {headers: {...headers, "Content-Type": contentType}});
  }
  const mutating = ["POST", "PUT", "DELETE"].includes(method);
  const origin = request.headers.get("Origin");
  if (mutating && (request.headers.get("Sec-Fetch-Site") === "cross-site" || (origin && origin !== url.origin))) {
    return json({detail: "Origen no autorizado."}, 403);
  }
  const today = todayISO();
  const {DB: db} = env;
  if (!path.startsWith("/api/")) throw new RequestError(404, "Página no encontrada.");
  await ensureDemo(db, today);
  await purge(db, today);
  if (method === "GET" && path === "/api/meta") return json(await meta(db, today));
  const report = /^\/api\/(view|pdf)\/([a-z]+)$/.exec(path);
  if (method === "GET" && report) {
    const [, type, view] = report;
    const period = url.searchParams.get("period") || "";
    const data = await loadView(db, view, period, url.searchParams);
    if (type === "view") return json(data);
    const pdf = await makePdf(view, period, data, url.searchParams.get("summary") === "true", url.searchParams.get("theme"));
    return new Response(pdf, {headers: {...headers, "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${view}-${period}.pdf"`}});
  }
  if (method === "POST" && path === "/api/entries") return json(await saveEntry(db, await body(request), today), 201);
  const entry = /^\/api\/entries\/(\d+)$/.exec(path);
  if (entry) {
    const id = Number(entry[1]);
    if (method === "PUT") return json(await saveEntry(db, await body(request), today, id));
    if (method === "DELETE") {
      await deleteEntry(db, id);
      return new Response(null, {status: 204, headers});
    }
  }
  if (method === "PUT" && path === "/api/tardanzas/celda") return json(await saveTardy(db, await body(request), today));
  throw new RequestError(404, "Recurso no encontrado.");
}

export default {
  async fetch(request, env) {
    try {
      return await serve(request, env);
    } catch (error) {
      if (error instanceof RequestError) return json({detail: error.message}, error.status);
      console.error("Error de asistencia", error.name);
      return json({detail: "No se pudo completar la operación."}, 500);
    }
  },
};
