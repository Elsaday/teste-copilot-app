const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const DATA_FILE = path.join(__dirname, "data", "aircraft.json");
const CATEGORIES = new Set(["light", "medium", "heavy", "super-heavy"]);
const STATUSES = new Set(["active", "inactive"]);
const FIELDS = ["model", "name", "pax", "cargo", "distance"];
let writeQueue = Promise.resolve();

async function readAll() {
  try {
    const contents = await fs.readFile(DATA_FILE, "utf8");
    const records = JSON.parse(contents);
    if (!Array.isArray(records)) throw new Error("O arquivo de dados deve conter uma lista de aeronaves.");
    return records;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function serializeWrites(operation) {
  const pending = writeQueue.then(operation);
  writeQueue = pending.catch(() => {});
  return pending;
}

async function writeAll(records) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const temporaryFile = `${DATA_FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, DATA_FILE);
}

function validate(data) {
  const errors = {};
  const record = {};
  if (!data || typeof data !== "object" || Array.isArray(data)) data = {};
  for (const field of FIELDS) {
    const value = typeof data[field] === "string" ? data[field].trim() : "";
    if (!value) errors[field] = "Este campo deve ser preenchido.";
    else if (value.length > 100) errors[field] = "Use no máximo 100 caracteres.";
    record[field] = value;
  }
  if (!CATEGORIES.has(data.category)) errors.category = "Selecione uma categoria válida.";
  else record.category = data.category;
  if (!STATUSES.has(data.status)) errors.status = "Selecione um status válido.";
  else record.status = data.status;
  return { record, errors };
}

async function list() {
  return readAll();
}

async function get(id) {
  return (await readAll()).find((record) => record.id === id) || null;
}

async function create(data) {
  const { record, errors } = validate(data);
  if (Object.keys(errors).length) return { errors };
  return serializeWrites(async () => {
    const records = await readAll();
    const created = { id: randomUUID(), ...record, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    records.unshift(created);
    await writeAll(records);
    return { record: created };
  });
}

async function update(id, data) {
  const { record, errors } = validate(data);
  if (Object.keys(errors).length) return { errors };
  return serializeWrites(async () => {
    const records = await readAll();
    const index = records.findIndex((item) => item.id === id);
    if (index < 0) return { record: null };
    const updated = { ...records[index], ...record, updatedAt: new Date().toISOString() };
    records[index] = updated;
    await writeAll(records);
    return { record: updated };
  });
}

async function remove(id) {
  return serializeWrites(async () => {
    const records = await readAll();
    const index = records.findIndex((record) => record.id === id);
    if (index < 0) return null;
    const [deleted] = records.splice(index, 1);
    await writeAll(records);
    return deleted;
  });
}

module.exports = { list, get, create, update, remove };
