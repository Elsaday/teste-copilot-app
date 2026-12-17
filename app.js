const STORAGE_KEY = "minera-equipamentos-v1";
const DEMO_OPERATION_HOURS = 1284;
const DEMO_FAILURE_COUNT = 3;

const demoEquipment = [
  { id: "EQ-001", name: "Escavadeira EX-01", model: "Caterpillar 6060", hours: 1284, status: "Operacional", activity: "Em operação", kind: "escavadeira" },
  { id: "EQ-002", name: "Caminhão CAT-12", model: "Caterpillar 793F", hours: 967, status: "Operacional", activity: "Em operação", kind: "caminhao" },
  { id: "EQ-003", name: "Perfuratriz PF-03", model: "Epiroc Pit Viper 271", hours: 842, status: "Operacional", activity: "Em operação", kind: "perfuratriz" },
  { id: "EQ-004", name: "Escavadeira EX-04", model: "Komatsu PC8000", hours: 2156, status: "Manutenção", activity: "Desde 08:15", kind: "escavadeira" },
  { id: "EQ-005", name: "Caminhão CAT-08", model: "Caterpillar 793F", hours: 1423, status: "Operacional", activity: "Em operação", kind: "caminhao" },
  { id: "EQ-006", name: "Trator TR-02", model: "Komatsu D475A", hours: 1089, status: "Operacional", activity: "Em operação", kind: "trator" },
  { id: "EQ-007", name: "Motoniveladora MN-01", model: "Caterpillar 24", hours: 734, status: "Parado", activity: "Desde 10:42", kind: "trator" },
  { id: "EQ-008", name: "Caminhão CAT-15", model: "Caterpillar 793F", hours: 1765, status: "Operacional", activity: "Em operação", kind: "caminhao" },
];

const equipmentIcons = {
  caminhao: '<path d="M2.8 15.5h18.4l-1.5-5a1.8 1.8 0 0 0-1.7-1.3h-3l-1.5-3.7H7.6l-1.9 4.9-2.9 1.3v3.8Z"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/><path d="M8 5.5h4.6"/>',
  escavadeira: '<path d="M3 16.5h10.5l-1.2-5.2H6.1L3 13v3.5Z"/><circle cx="6.3" cy="17.2" r="1.7"/><circle cx="11" cy="17.2" r="1.7"/><path d="m9 11.3 1-4.5h4l2.2 3.1 3.6.7 1.2 2.1-2.2.9-2.7-1.7h-3"/><path d="M14 6.8V4.5h2.5"/>',
  perfuratriz: '<path d="M4 18.5h16M6 18.5l2-12h8l2 12M10 6.5V4h4v2.5M12 8v8M9 10h6M9 13h6"/><path d="m10.5 18.5 1.5 2 1.5-2"/>',
  trator: '<path d="M3 15.5h12l1.5-5H9.2L7 7.5H4.4L3 15.5Z"/><circle cx="6" cy="17" r="2"/><circle cx="16" cy="17" r="2"/><path d="M9 10.5V7.5h4.5l2 3"/>',
};

const elements = {
  rows: document.querySelector("#equipment-rows"),
  search: document.querySelector("#search-input"),
  empty: document.querySelector("#empty-state"),
  dialog: document.querySelector("#equipment-dialog"),
  form: document.querySelector("#equipment-form"),
  testForm: document.querySelector("#test-form"),
  dashboardPage: document.querySelector("#dashboard-page"),
  testPage: document.querySelector("#formulario"),
  error: document.querySelector("#form-error"),
  toast: document.querySelector("#toast"),
};

let equipment = loadEquipment();
let activeFilter = "Todos";
let toastTimeout;
let testFormSubmitted = false;

function loadEquipment() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [...demoEquipment];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isValidEquipment)) return [...demoEquipment];
    return parsed;
  } catch (error) {
    console.warn("Não foi possível carregar os equipamentos salvos.", error);
    return [...demoEquipment];
  }
}

function isValidEquipment(item) {
  return item && typeof item.id === "string" && typeof item.name === "string"
    && typeof item.model === "string" && Number.isFinite(item.hours)
    && ["Operacional", "Manutenção", "Parado"].includes(item.status);
}

function saveEquipment() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(equipment));
    return true;
  } catch (error) {
    console.error("Não foi possível salvar os equipamentos no navegador.", error);
    showToast("Não foi possível salvar os dados neste navegador.");
    return false;
  }
}

function formatNumber(number) {
  return new Intl.NumberFormat("pt-BR").format(number);
}

function calculateMtbf(operationHours, failureCount) {
  return failureCount > 0 ? operationHours / failureCount : null;
}

function getVisibleEquipment() {
  const query = elements.search.value.trim().toLocaleLowerCase("pt-BR");
  return equipment.filter((item) => {
    const matchesStatus = activeFilter === "Todos" || item.status === activeFilter;
    const matchesQuery = !query || `${item.name} ${item.model} ${item.id}`.toLocaleLowerCase("pt-BR").includes(query);
    return matchesStatus && matchesQuery;
  });
}

function renderRows() {
  const visible = getVisibleEquipment();
  elements.rows.innerHTML = visible.map((item) => {
    const statusClass = item.status === "Operacional" ? "operational" : item.status === "Manutenção" ? "maintenance" : "stopped";
    const icon = equipmentIcons[item.kind] || equipmentIcons.trator;
    return `<tr>
      <td><div class="equipment-cell"><span class="equipment-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span><span class="equipment-name"><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.id)}</span></span></div></td>
      <td class="model-name">${escapeHTML(item.model)}</td>
      <td class="hours-cell">${formatNumber(item.hours)} <span>h</span></td>
      <td class="activity-cell">${escapeHTML(item.activity || "Recém-cadastrado")}</td>
      <td><span class="status-pill status-${statusClass}"><i></i>${escapeHTML(item.status)}</span></td>
      <td><button class="row-menu" type="button" aria-label="Remover ${escapeHTML(item.name)}" data-remove="${escapeHTML(item.id)}">···</button></td>
    </tr>`;
  }).join("");
  elements.empty.hidden = visible.length > 0;
  document.querySelector("#results-label").innerHTML = `Mostrando <strong>${visible.length}</strong> de <strong>${equipment.length}</strong> equipamentos`;
  updateIndicators();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function updateIndicators() {
  const total = equipment.length;
  const operational = equipment.filter((item) => item.status === "Operacional").length;
  const maintenance = equipment.filter((item) => item.status === "Manutenção").length;
  const stopped = equipment.filter((item) => item.status === "Parado").length;
  const availability = total ? (operational / total) * 100 : 0;
  const hours = equipment.reduce((sum, item) => sum + item.hours, 0);
  const mtbf = calculateMtbf(DEMO_OPERATION_HOURS, DEMO_FAILURE_COUNT);

  document.querySelector("#availability-value").innerHTML = `${availability.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}<span>%</span>`;
  document.querySelector("#availability-bar").style.width = `${Math.min(availability, 100)}%`;
  document.querySelector("#active-value").innerHTML = `${String(operational).padStart(2, "0")}<span class="value-unit">/ ${String(total).padStart(2, "0")}</span>`;
  document.querySelector("#active-summary").textContent = `${availability.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da frota`;
  document.querySelector("#hours-value").innerHTML = `${formatNumber(hours)}<span class="value-unit"> h</span>`;
  document.querySelector("#mtbf-value").innerHTML = mtbf === null
    ? "—"
    : `${formatNumber(mtbf)}<span class="value-unit"> h</span>`;
  document.querySelector("#mtbf-description").textContent = DEMO_FAILURE_COUNT === 0
    ? "Sem falhas no período demonstrativo"
    : `${formatNumber(DEMO_OPERATION_HOURS)} h ÷ ${DEMO_FAILURE_COUNT} falhas`;
  document.querySelector("#maintenance-value").textContent = String(maintenance).padStart(2, "0");
  document.querySelector("#maintenance-equipment").textContent = equipment.find((item) => item.status === "Manutenção")?.name || "Nenhuma manutenção ativa";
  document.querySelector("#nav-count").textContent = String(total).padStart(2, "0");
  document.querySelector("#equipment-total").textContent = String(total).padStart(2, "0");
  document.querySelector("#count-all").textContent = String(total).padStart(2, "0");
  document.querySelector("#count-operational").textContent = String(operational).padStart(2, "0");
  document.querySelector("#count-maintenance").textContent = String(maintenance).padStart(2, "0");
  document.querySelector("#count-stopped").textContent = String(stopped).padStart(2, "0");
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => elements.toast.classList.remove("visible"), 3000);
}

function renderPage() {
  const isTestForm = window.location.hash === "#formulario";
  elements.dashboardPage.hidden = isTestForm;
  elements.testPage.hidden = !isTestForm;
  document.querySelector("#breadcrumb-page").textContent = isTestForm ? "Formulário de Teste" : "Visão geral";
  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = isTestForm
      ? link.dataset.page === "formulario"
      : link.dataset.page === "dashboard" && (link.hash === window.location.hash || (!window.location.hash && link.hash === "#visao-geral"));
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (isTestForm) requestAnimationFrame(() => elements.testPage.scrollIntoView());
}

function updateTestField(field, error, valid, message, controls) {
  field.classList.toggle("is-invalid", !valid);
  error.textContent = message;
  error.hidden = valid;
  controls.forEach((control) => control.setAttribute("aria-invalid", String(!valid)));
}

function validateTestForm() {
  const name = elements.testForm.elements.name.value.trim();
  const registration = elements.testForm.elements.registration.value.trim();
  const sector = elements.testForm.elements.sector.value.trim();
  const equipment = elements.testForm.elements.equipment.value;
  const priority = elements.testForm.querySelector('input[name="priority"]:checked');
  const services = elements.testForm.querySelectorAll('input[name="services"]:checked');
  const checks = [
    [elements.testForm.elements.name, "#test-name-error", name, "Informe o nome."],
    [elements.testForm.elements.registration, "#test-registration-error", registration, "Informe a matrícula."],
    [elements.testForm.elements.sector, "#test-sector-error", sector, "Informe o setor."],
    [elements.testForm.elements.equipment, "#test-equipment-error", equipment, "Selecione o tipo de equipamento."],
  ];

  checks.forEach(([control, errorSelector, value, message]) => {
    updateTestField(control.closest(".test-form-field"), elements.testForm.querySelector(errorSelector), Boolean(value), message, [control]);
  });

  const priorityGroup = document.querySelector("#priority-group");
  updateTestField(priorityGroup, document.querySelector("#priority-error"), Boolean(priority), "Selecione uma prioridade.", [...priorityGroup.querySelectorAll("input")]);
  const servicesGroup = document.querySelector("#services-group");
  updateTestField(servicesGroup, document.querySelector("#services-error"), services.length > 0, "Selecione pelo menos um serviço.", [...servicesGroup.querySelectorAll("input")]);

  return checks.every(([, , value]) => Boolean(value)) && Boolean(priority) && services.length > 0;
}

function validateTestFieldOnEdit(event) {
  if (!testFormSubmitted) return;
  if (event.target.name === "priority" || event.target.name === "services") {
    validateTestForm();
    return;
  }
  const control = event.target;
  const value = control.value.trim();
  const errorSelector = `#${control.id}-error`;
  const message = control.id === "test-equipment" ? "Selecione o tipo de equipamento." : `Informe ${control.labels[0].textContent.replace(" *", "").toLocaleLowerCase("pt-BR")}.`;
  updateTestField(control.closest(".test-form-field"), elements.testForm.querySelector(errorSelector), Boolean(value), message, [control]);
}

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "short", year: "numeric",
}).format(new Date()).replace(".", "");

document.querySelectorAll(".filter-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((item) => item.classList.toggle("active", item === tab));
    renderRows();
  });
});

elements.search.addEventListener("input", renderRows);
window.addEventListener("hashchange", renderPage);
elements.testForm.addEventListener("input", validateTestFieldOnEdit);
elements.testForm.addEventListener("change", validateTestFieldOnEdit);
elements.testForm.addEventListener("submit", (event) => {
  event.preventDefault();
  testFormSubmitted = true;
  if (!validateTestForm()) {
    elements.testForm.querySelector(".is-invalid input, .is-invalid select")?.focus();
    return;
  }
  elements.testForm.reset();
  testFormSubmitted = false;
  elements.testForm.querySelectorAll('[aria-invalid="false"]').forEach((control) => control.removeAttribute("aria-invalid"));
  showToast("Solicitação enviada com sucesso.");
});

document.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove]");
  if (!removeButton) return;
  const item = equipment.find((entry) => entry.id === removeButton.dataset.remove);
  if (!item || !window.confirm(`Remover ${item.name} da frota?`)) return;
  const previousEquipment = equipment;
  equipment = equipment.filter((entry) => entry.id !== item.id);
  if (!saveEquipment()) {
    equipment = previousEquipment;
    return;
  }
  renderRows();
  showToast("Equipamento removido da frota.");
});

document.querySelector("#open-form").addEventListener("click", () => {
  elements.error.hidden = true;
  elements.dialog.showModal();
  elements.form.elements.name.focus();
});
document.querySelector("#close-form").addEventListener("click", () => elements.dialog.close());
document.querySelector("#cancel-form").addEventListener("click", () => elements.dialog.close());
let backdropPointerId = null;
elements.dialog.addEventListener("pointerdown", (event) => {
  backdropPointerId = event.target === elements.dialog ? event.pointerId : null;
});
elements.dialog.addEventListener("pointerup", (event) => {
  if (backdropPointerId === event.pointerId && event.target === elements.dialog) elements.dialog.close();
  backdropPointerId = null;
});
elements.dialog.addEventListener("pointercancel", () => { backdropPointerId = null; });

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(elements.form);
  const name = data.get("name").trim();
  const model = data.get("model").trim();
  const hours = Number(data.get("hours"));
  const status = data.get("status");
  if (!name || !model || !Number.isInteger(hours) || hours < 0 || hours > 999999) {
    elements.error.textContent = "Preencha os campos corretamente. As horas devem ser um número inteiro entre 0 e 999.999.";
    elements.error.hidden = false;
    return;
  }
  const id = `EQ-${String(Date.now()).slice(-6)}`;
  equipment.unshift({ id, name, model, hours, status, activity: "Recém-cadastrado", kind: "trator" });
  if (!saveEquipment()) {
    equipment.shift();
    return;
  }
  renderRows();
  renderPage();
  elements.form.reset();
  elements.dialog.close();
  showToast("Equipamento cadastrado com sucesso.");
});

document.querySelector("#export-button").addEventListener("click", () => {
  const headers = ["Identificação", "ID", "Modelo", "Horímetro (h)", "Status", "Última atividade"];
  const rows = equipment.map((item) => [item.name, item.id, item.model, item.hours, item.status, item.activity || "Recém-cadastrado"]);
  const csv = [headers, ...rows].map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "frota-minera.csv";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Relatório exportado em CSV.");
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    elements.search.focus();
  }
});

renderRows();
