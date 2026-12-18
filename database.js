(function initializeDatabase(root, factory) {
  const nodeDependencies = typeof module !== "undefined" && module.exports
    ? {
      fs: require("node:fs/promises"),
      path: require("node:path"),
      randomUUID: require("node:crypto").randomUUID,
    }
    : null;
  const database = factory(nodeDependencies, root, typeof __dirname === "string" ? __dirname : null);
  if (nodeDependencies) module.exports = database;
  else root.AeroDatabase = database;
})(globalThis, function buildDatabase(nodeDependencies, root, directory) {
  const DATA_KEY = "aerolog-aircraft-v1";
  const DATA_FILE = nodeDependencies ? nodeDependencies.path.join(directory, "data", "aircraft.json") : null;
  const CATEGORIES = new Set(["light", "medium", "heavy", "super-heavy"]);
  const STATUSES = new Set(["active", "inactive"]);
  const FIELDS = ["model", "name", "pax", "cargo", "distance"];
  let writeQueue = Promise.resolve();

  async function readAll() {
    if (!nodeDependencies) {
      const contents = root.localStorage.getItem(DATA_KEY);
      if (!contents) return [];
      const records = JSON.parse(contents);
      if (!Array.isArray(records)) throw new Error("Os dados salvos neste navegador estão inválidos.");
      return records;
    }

    try {
      const contents = await nodeDependencies.fs.readFile(DATA_FILE, "utf8");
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
    if (!nodeDependencies) {
      root.localStorage.setItem(DATA_KEY, JSON.stringify(records));
      return;
    }
    await nodeDependencies.fs.mkdir(nodeDependencies.path.dirname(DATA_FILE), { recursive: true });
    const temporaryFile = `${DATA_FILE}.${nodeDependencies.randomUUID()}.tmp`;
    await nodeDependencies.fs.writeFile(temporaryFile, `${JSON.stringify(records, null, 2)}\n`, "utf8");
    await nodeDependencies.fs.rename(temporaryFile, DATA_FILE);
  }

  function createId() {
    return nodeDependencies ? nodeDependencies.randomUUID() : root.crypto.randomUUID();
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
      const now = new Date().toISOString();
      const created = { id: createId(), ...record, createdAt: now, updatedAt: now };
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

  return { list, get, create, update, remove };
});
