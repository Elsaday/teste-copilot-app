const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const database = require("./database");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(payload));
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024 * 1024) {
      const error = new Error("O corpo da solicitação excede o limite de 1 MB.");
      error.status = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(body || "{}");
  } catch {
    const error = new Error("Envie os dados em formato JSON válido.");
    error.status = 400;
    throw error;
  }
}

async function handleApi(request, response, pathname) {
  const collectionPath = pathname === "/api/aircraft";
  const match = pathname.match(/^\/api\/aircraft\/([^/]+)$/);
  if (!collectionPath && !match) {
    sendJson(response, 404, { message: "Endpoint não encontrado." });
    return;
  }

  if (collectionPath && request.method === "GET") {
    sendJson(response, 200, await database.list());
    return;
  }
  if (collectionPath && request.method === "POST") {
    const result = await database.create(await readBody(request));
    if (result.errors) sendJson(response, 422, { message: "Revise os campos informados.", errors: result.errors });
    else sendJson(response, 201, result.record);
    return;
  }

  if (!match) {
    sendJson(response, 405, { message: "Método não permitido." });
    return;
  }

  const id = decodeURIComponent(match[1]);
  if (request.method === "GET") {
    const record = await database.get(id);
    if (!record) sendJson(response, 404, { message: "Aeronave não encontrada." });
    else sendJson(response, 200, record);
    return;
  }
  if (request.method === "PUT") {
    const result = await database.update(id, await readBody(request));
    if (result.errors) sendJson(response, 422, { message: "Revise os campos informados.", errors: result.errors });
    else if (!result.record) sendJson(response, 404, { message: "Aeronave não encontrada." });
    else sendJson(response, 200, result.record);
    return;
  }
  if (request.method === "DELETE") {
    const deleted = await database.remove(id);
    if (!deleted) sendJson(response, 404, { message: "Aeronave não encontrada." });
    else sendJson(response, 200, { id: deleted.id });
    return;
  }
  sendJson(response, 405, { message: "Método não permitido." });
}

async function handleStatic(response, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  const filePath = path.resolve(ROOT, `.${requestedPath}`);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  try {
    const contents = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(contents);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) await handleApi(request, response, url.pathname);
    else if (request.method === "GET" || request.method === "HEAD") await handleStatic(response, url.pathname);
    else {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end();
    }
  } catch (error) {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    console.error(error);
    sendJson(response, error.status || 500, { message: error.status ? error.message : "Erro interno ao processar a solicitação." });
  }
});

server.listen(PORT, () => {
  console.log(`AeroLog disponível em http://localhost:${PORT}`);
});
