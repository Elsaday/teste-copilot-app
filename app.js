const CATEGORY_LABELS = {
  light: "Light",
  medium: "Medium",
  heavy: "Heavy",
  "super-heavy": "Super heavy",
};
const STATUS_LABELS = { active: "Ativo", inactive: "Inativo" };
const FLASH_KEY = "aerolog-flash";
const page = document.querySelector("#page-content");
let browserDatabaseMode = window.location.hostname.endsWith(".github.io");

document.querySelector("#current-date").textContent = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "long",
  year: "numeric",
}).format(new Date());

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function routeInfo() {
  const route = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!route.length || route[0] === "dashboard") return { name: "dashboard" };
  if (route[0] !== "aircraft") return { name: "dashboard" };
  if (route[1] === "new") return { name: "create" };
  if (route[2] === "edit" && route[1]) return { name: "edit", id: decodeURIComponent(route[1]) };
  if (route[1]) return { name: "show", id: decodeURIComponent(route[1]) };
  return { name: "index" };
}

function setFlash(message, type = "success") {
  sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message, type }));
}

function flashMarkup() {
  const raw = sessionStorage.getItem(FLASH_KEY);
  if (!raw) return "";
  try {
    const flash = JSON.parse(raw);
    if (!flash.message) return "";
    const role = flash.type === "error" ? "alert" : "status";
    return `<div class="flash flash-${escapeHTML(flash.type)}" role="${role}">
      <span class="flash-mark" aria-hidden="true">${flash.type === "error" ? "!" : "✓"}</span>
      <span>${escapeHTML(flash.message)}</span>
      <button type="button" class="flash-close" data-action="dismiss-flash" aria-label="Fechar mensagem">×</button>
    </div>`;
  } catch {
    sessionStorage.removeItem(FLASH_KEY);
    return "";
  }
}

function setBrowserDatabaseMode() {
  browserDatabaseMode = true;
  document.querySelector("#storage-mode").textContent = "Dados neste navegador";
  document.querySelector("#connection-mode").textContent = "Hospedagem estática";
}

async function browserApi(path, options = {}) {
  const match = path.match(/^\/api\/aircraft(?:\/([^/]+))?$/);
  if (!match || !window.AeroDatabase) {
    throw new Error("O banco local não está disponível nesta hospedagem.");
  }
  const id = match[1] ? decodeURIComponent(match[1]) : null;
  const method = options.method || "GET";

  if (method === "GET" && !id) return window.AeroDatabase.list();
  if (method === "GET" && id) {
    const record = await window.AeroDatabase.get(id);
    if (!record) throw new Error("Aeronave não encontrada.");
    return record;
  }
  if (method === "POST" && !id) {
    const result = await window.AeroDatabase.create(JSON.parse(options.body || "{}"));
    if (result.errors) {
      const error = new Error("Revise os campos informados.");
      error.fields = result.errors;
      throw error;
    }
    return result.record;
  }
  if (method === "PUT" && id) {
    const result = await window.AeroDatabase.update(id, JSON.parse(options.body || "{}"));
    if (result.errors) {
      const error = new Error("Revise os campos informados.");
      error.fields = result.errors;
      throw error;
    }
    if (!result.record) throw new Error("Aeronave não encontrada.");
    return result.record;
  }
  if (method === "DELETE" && id) {
    const deleted = await window.AeroDatabase.remove(id);
    if (!deleted) throw new Error("Aeronave não encontrada.");
    return { id: deleted.id };
  }
  throw new Error("Operação não suportada para aeronaves.");
}

async function api(path, options = {}) {
  if (browserDatabaseMode) return browserApi(path, options);
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (response.status === 404 && window.AeroDatabase) {
      setBrowserDatabaseMode();
      return browserApi(path, options);
    }
    throw new Error("Não foi possível acessar a API de aeronaves. Use o servidor local ou habilite o modo de hospedagem estática.");
  }
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.message || "Não foi possível concluir a operação.");
    error.fields = result.errors || {};
    error.status = response.status;
    throw error;
  }
  return result;
}

function setActiveNavigation(route) {
  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.route === route
      || (route === "show" && link.dataset.route === "index")
      || (route === "edit" && link.dataset.route === "index");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function heading(kicker, title, description, action = "") {
  return `<section class="page-heading">
    <div><p class="eyebrow">${escapeHTML(kicker)}</p><h1>${title}</h1><p class="heading-description">${escapeHTML(description)}</p></div>
    ${action}
  </section>`;
}

function buttonLink(href, text, style = "button-primary", icon = "+") {
  return `<a class="${style}" href="${href}"><span aria-hidden="true">${icon}</span>${escapeHTML(text)}</a>`;
}

function number(value) {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function categoryChip(category) {
  return `<span class="category-chip">${escapeHTML(CATEGORY_LABELS[category] || category)}</span>`;
}

function statusChip(status) {
  const label = STATUS_LABELS[status] || status;
  return `<span class="status-chip status-${escapeHTML(status)}"><i></i>${escapeHTML(label)}</span>`;
}

function aircraftTable(records) {
  if (!records.length) {
    return `<div class="empty-state"><span class="empty-plane">✈</span><strong>Nenhuma aeronave cadastrada</strong>
      <p>Adicione o primeiro registro para começar a acompanhar sua frota.</p>${buttonLink("#/aircraft/new", "Cadastrar aeronave")}</div>`;
  }
  return `<div class="table-wrap"><table class="aircraft-table">
    <thead><tr><th>MODELO</th><th>NOME</th><th>CATEGORIA</th><th>PAX</th><th>CARGA</th><th>DISTÂNCIA</th><th>STATUS</th><th><span class="sr-only">Ações</span></th></tr></thead>
    <tbody>${records.map((item) => `<tr>
      <td><span class="model-cell"><span class="plane-symbol">✈</span><strong>${escapeHTML(item.model)}</strong></span></td>
      <td>${escapeHTML(item.name)}</td><td>${categoryChip(item.category)}</td>
      <td>${escapeHTML(item.pax)}</td><td>${escapeHTML(item.cargo)}</td><td>${escapeHTML(item.distance)}</td>
      <td>${statusChip(item.status)}</td>
      <td><div class="row-actions">
        <a class="action-link" href="#/aircraft/${encodeURIComponent(item.id)}" aria-label="Exibir ${escapeHTML(item.name)}">Exibir</a>
        <a class="action-link" href="#/aircraft/${encodeURIComponent(item.id)}/edit" aria-label="Editar ${escapeHTML(item.name)}">Editar</a>
        <button class="action-link action-delete" type="button" data-action="delete" data-id="${escapeHTML(item.id)}" aria-label="Deletar ${escapeHTML(item.name)}">Deletar</button>
      </div></td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function dashboardMarkup(records) {
  const total = records.length;
  const active = records.filter((item) => item.status === "active").length;
  const inactive = total - active;
  const categories = new Set(records.map((item) => item.category)).size;
  return `${heading("CENTRAL DE OPERAÇÕES", "Dashboard", "Visão geral da sua frota de aeronaves.", buttonLink("#/aircraft/new", "Nova aeronave"))}
    <section class="stat-grid" aria-label="Indicadores da frota">
      <article class="stat-card stat-card-primary"><div class="stat-card-top"><span>Total de aeronaves</span><span class="stat-icon">✈</span></div><strong>${number(total)}</strong><small>Registros cadastrados</small></article>
      <article class="stat-card"><div class="stat-card-top"><span>Aeronaves ativas</span><span class="stat-icon icon-green">↗</span></div><strong>${number(active)}</strong><small>${total ? Math.round((active / total) * 100) : 0}% da frota total</small></article>
      <article class="stat-card"><div class="stat-card-top"><span>Aeronaves inativas</span><span class="stat-icon icon-orange">Ⅱ</span></div><strong>${number(inactive)}</strong><small>Fora de operação</small></article>
      <article class="stat-card"><div class="stat-card-top"><span>Categorias em uso</span><span class="stat-icon icon-blue">◈</span></div><strong>${number(categories)}</strong><small>Tipos representados</small></article>
    </section>
    <section class="panel dashboard-panel">
      <div class="panel-header"><div><p class="eyebrow">FROTA</p><h2>Aeronaves recentes</h2><p>Os registros mais recentes da sua operação.</p></div><a class="text-link" href="#/aircraft">Ver todas <span aria-hidden="true">→</span></a></div>
      ${aircraftTable(records.slice(0, 5))}
    </section>
    <section class="dashboard-shortcuts">
      <a href="#/aircraft"><span class="shortcut-icon">▤</span><span><strong>Consultar aeronaves</strong><small>Exibir e gerenciar todos os registros</small></span><b>→</b></a>
      <a href="#/aircraft/new"><span class="shortcut-icon shortcut-orange">＋</span><span><strong>Novo cadastro</strong><small>Adicione uma aeronave à sua frota</small></span><b>→</b></a>
    </section>
    <footer class="page-footer"><span>AeroLog · Gestão de frota</span><span>Dados armazenados localmente</span></footer>`;
}

function indexMarkup(records) {
  return `${heading("CADASTRO DE FROTA", "Aeronaves", "Consulte e gerencie os registros da sua frota.", buttonLink("#/aircraft/new", "Nova aeronave"))}
    <section class="panel list-panel">
      <div class="list-toolbar"><div><strong>Todos os registros</strong><span class="record-count">${number(records.length)}</span></div>
        <label class="search-control"><span aria-hidden="true">⌕</span><input id="aircraft-search" type="search" placeholder="Buscar aeronave..." aria-label="Buscar aeronave" /></label>
      </div>
      <div id="table-container">${aircraftTable(records)}</div>
      <div class="list-footer"><span id="list-count">Exibindo ${number(records.length)} registro${records.length === 1 ? "" : "s"}</span><span>Atualizado agora</span></div>
    </section>
    <footer class="page-footer"><span>AeroLog · Gestão de frota</span><span>Dados armazenados localmente</span></footer>`;
}

function field(name, label, value, placeholder) {
  return `<div class="form-field" data-field="${name}">
    <label for="${name}">${escapeHTML(label)} <span class="required-mark" aria-hidden="true">*</span></label>
    <input id="${name}" name="${name}" type="text" value="${escapeHTML(value)}" placeholder="${escapeHTML(placeholder)}" maxlength="100" aria-describedby="${name}-error" />
    <p class="field-error" id="${name}-error" hidden></p>
  </div>`;
}

function formMarkup(record = {}) {
  const editing = Boolean(record.id);
  const action = editing ? `#/aircraft/${encodeURIComponent(record.id)}` : "#/aircraft";
  return `${heading(editing ? "ATUALIZAÇÃO DE FROTA" : "NOVO REGISTRO", editing ? "Editar aeronave" : "Cadastrar aeronave", editing ? "Atualize os dados da aeronave selecionada." : "Informe os dados para adicionar uma aeronave à frota.", buttonLink("#/aircraft", "Voltar para lista", "button-secondary", "←"))}
    <section class="panel form-panel">
      <div class="form-panel-header"><span class="form-panel-icon">✈</span><div><h2>Dados da aeronave</h2><p>Campos marcados com <span class="required-mark">*</span> devem ser preenchidos.</p></div></div>
      <form id="aircraft-form" data-mode="${editing ? "edit" : "create"}" data-id="${escapeHTML(record.id || "")}" data-return="${action}" novalidate>
        <div class="form-grid">
          ${field("model", "Modelo", record.model || "", "Ex.: Boeing 737-800")}
          ${field("name", "Nome da aeronave", record.name || "", "Ex.: Águia Azul")}
          ${field("pax", "PAX", record.pax || "", "Ex.: 189 passageiros")}
          ${field("cargo", "Carga", record.cargo || "", "Ex.: 20.000 kg")}
          ${field("distance", "Distância", record.distance || "", "Ex.: 5.765 km")}
          <div class="form-field" data-field="category">
            <label for="category">Categoria <span class="required-mark" aria-hidden="true">*</span></label>
            <select id="category" name="category" aria-describedby="category-error">
              <option value="">Selecione uma categoria</option>
              ${Object.entries(CATEGORY_LABELS).map(([value, label]) => `<option value="${value}" ${record.category === value ? "selected" : ""}>${label}</option>`).join("")}
            </select><p class="field-error" id="category-error" hidden></p>
          </div>
          <fieldset class="form-field status-field" data-field="status" aria-describedby="status-error">
            <legend>Status <span class="required-mark" aria-hidden="true">*</span></legend>
            <div class="radio-options">
              <label class="radio-option"><input type="radio" name="status" value="active" ${!record.status || record.status === "active" ? "checked" : ""} /><span class="radio-custom"></span>Ativo</label>
              <label class="radio-option"><input type="radio" name="status" value="inactive" ${record.status === "inactive" ? "checked" : ""} /><span class="radio-custom"></span>Inativo</label>
            </div><p class="field-error" id="status-error" hidden></p>
          </fieldset>
        </div>
        <div class="form-actions"><a class="button-secondary" href="#/aircraft">Cancelar</a><button class="button-primary" type="submit">${editing ? "Salvar alterações" : "Cadastrar aeronave"} <span aria-hidden="true">→</span></button></div>
      </form>
    </section><footer class="page-footer"><span>AeroLog · Gestão de frota</span><span>Dados armazenados localmente</span></footer>`;
}

function showMarkup(record) {
  const rows = [
    ["Modelo", record.model],
    ["Nome da aeronave", record.name],
    ["Categoria", CATEGORY_LABELS[record.category] || record.category],
    ["PAX", record.pax],
    ["Carga", record.cargo],
    ["Distância", record.distance],
  ];
  return `${heading("DETALHES DA AERONAVE", "Ficha da aeronave", "Informações completas do registro.", buttonLink("#/aircraft", "Voltar para lista", "button-secondary", "←"))}
    <section class="panel detail-panel">
      <div class="detail-title"><span class="detail-plane">✈</span><div><p class="eyebrow">REGISTRO ${escapeHTML(record.id)}</p><h2>${escapeHTML(record.name)}</h2><p>${escapeHTML(record.model)}</p></div>${statusChip(record.status)}</div>
      <div class="detail-grid">${rows.map(([label, value]) => `<div class="detail-item"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`).join("")}
        <div class="detail-item"><span>Status</span><strong>${statusChip(record.status)}</strong></div>
      </div>
      <div class="form-actions"><button class="button-danger-outline" type="button" data-action="delete" data-id="${escapeHTML(record.id)}">Deletar aeronave</button><a class="button-primary" href="#/aircraft/${encodeURIComponent(record.id)}/edit">Editar registro <span aria-hidden="true">→</span></a></div>
    </section><footer class="page-footer"><span>AeroLog · Gestão de frota</span><span>Dados armazenados localmente</span></footer>`;
}

function showRouteError(message) {
  page.innerHTML = `${heading("GESTÃO DE FROTA", "Registro indisponível", message, buttonLink("#/aircraft", "Voltar para lista", "button-secondary", "←"))}
    <section class="panel empty-state"><span class="empty-plane">!</span><p>${escapeHTML(message)}</p></section>`;
}

function showFieldError(name, message) {
  const input = page.querySelector(`[name="${CSS.escape(name)}"]`);
  const wrapper = page.querySelector(`[data-field="${CSS.escape(name)}"]`);
  const error = page.querySelector(`#${CSS.escape(name)}-error`);
  if (!wrapper || !error) return;
  wrapper.classList.toggle("has-error", Boolean(message));
  error.textContent = message || "";
  error.hidden = !message;
  if (input) input.setAttribute("aria-invalid", String(Boolean(message)));
}

function validateForm(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  const errors = {};
  ["model", "name", "pax", "cargo", "distance"].forEach((name) => {
    values[name] = String(values[name] || "").trim();
    if (!values[name]) errors[name] = "Este campo deve ser preenchido.";
    else if (values[name].length > 100) errors[name] = "Use no máximo 100 caracteres.";
  });
  if (!CATEGORY_LABELS[values.category]) errors.category = "Selecione uma categoria.";
  if (!STATUS_LABELS[values.status]) errors.status = "Selecione o status da aeronave.";
  Object.keys(errors).forEach((name) => showFieldError(name, errors[name]));
  ["model", "name", "pax", "cargo", "distance", "category", "status"].filter((name) => !errors[name]).forEach((name) => showFieldError(name, ""));
  return { values, errors };
}

async function render() {
  const route = routeInfo();
  const titles = { dashboard: "Dashboard", index: "Aeronaves", create: "Cadastrar aeronave", edit: "Editar aeronave", show: "Ficha da aeronave" };
  document.querySelector("#breadcrumb-current").textContent = titles[route.name] || "Dashboard";
  setActiveNavigation(route.name);
  page.innerHTML = `${flashMarkup()}<div class="loading-state">Carregando dados da frota...</div>`;
  try {
    const records = await api("/api/aircraft");
    currentRecords = records;
    document.querySelector("#nav-count").textContent = number(records.length);
    let markup;
    if (route.name === "dashboard") markup = dashboardMarkup(records);
    else if (route.name === "index") markup = indexMarkup(records);
    else if (route.name === "create") markup = formMarkup();
    else {
      const record = await api(`/api/aircraft/${encodeURIComponent(route.id)}`);
      markup = route.name === "edit" ? formMarkup(record) : showMarkup(record);
    }
    page.innerHTML = `${flashMarkup()}${markup}`;
    bindPageEvents();
  } catch (error) {
    page.innerHTML = `${flashMarkup()}<div class="error-state"><strong>Não foi possível carregar os dados</strong><p>${escapeHTML(error.message)}</p><button class="button-secondary" type="button" data-action="retry">Tentar novamente</button></div>`;
    setFlash(error.message, "error");
  }
}

function bindPageEvents() {
  const search = page.querySelector("#aircraft-search");
  if (search) {
    search.addEventListener("input", () => {
      const query = search.value.trim().toLocaleLowerCase("pt-BR");
      const filtered = currentRecords.filter((item) => [item.model, item.name, item.category, item.pax, item.cargo, item.distance]
        .some((value) => String(value).toLocaleLowerCase("pt-BR").includes(query)));
      page.querySelector("#table-container").innerHTML = aircraftTable(filtered);
      page.querySelector("#list-count").textContent = `Exibindo ${number(filtered.length)} registro${filtered.length === 1 ? "" : "s"}`;
    });
  }

  const form = page.querySelector("#aircraft-form");
  if (form) {
    form.addEventListener("input", (event) => {
      if (event.target.name) showFieldError(event.target.name, "");
    });
    form.addEventListener("change", (event) => {
      if (event.target.name) showFieldError(event.target.name, "");
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const { values, errors } = validateForm(form);
      if (Object.keys(errors).length) {
        form.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        const editing = form.dataset.mode === "edit";
        const result = await api(editing ? `/api/aircraft/${encodeURIComponent(form.dataset.id)}` : "/api/aircraft", {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(values),
        });
        setFlash(editing ? "Aeronave atualizada com sucesso." : "Aeronave cadastrada com sucesso.");
        window.location.hash = `#/aircraft/${encodeURIComponent(result.id)}`;
      } catch (error) {
        Object.entries(error.fields || {}).forEach(([name, message]) => showFieldError(name, message));
        if (!Object.keys(error.fields || {}).length) setFlash(error.message, "error");
        else form.querySelector('[aria-invalid="true"]')?.focus();
        if (!Object.keys(error.fields || {}).length) page.insertAdjacentHTML("afterbegin", flashMarkup());
      } finally {
        submit.disabled = false;
      }
    });
  }
}

let currentRecords = [];

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "dismiss-flash") {
    sessionStorage.removeItem(FLASH_KEY);
    button.closest(".flash")?.remove();
  }
  if (button.dataset.action === "retry") render();
  if (button.dataset.action === "delete") {
    const record = currentRecords.find((item) => item.id === button.dataset.id);
    if (!window.confirm(`Deseja deletar ${record?.name || "esta aeronave"}? Esta ação não pode ser desfeita.`)) return;
    try {
      await api(`/api/aircraft/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
      setFlash("Aeronave deletada com sucesso.");
      const alreadyOnIndex = routeInfo().name === "index";
      window.location.hash = "#/aircraft";
      if (alreadyOnIndex) render();
    } catch (error) {
      setFlash(error.message, "error");
      page.insertAdjacentHTML("afterbegin", flashMarkup());
    }
  }
});

window.addEventListener("hashchange", render);
if (browserDatabaseMode) setBrowserDatabaseMode();
render();
