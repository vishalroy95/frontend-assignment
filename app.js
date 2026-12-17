// Loads the workspace data and renders the All Work dashboard.

const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

const PRIORITY_LABELS = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2, low: 3 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let dashboardState = null;
let filterControlsBound = false;
let themeControlBound = false;
let mobileNavigationBound = false;
const THEME_STORAGE_KEY = "workspace-theme";

const byId = (id) => document.getElementById(id);

function setText(id, value) {
  const element = byId(id);
  if (element) element.textContent = value;
}

function isValidDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function formatDate(isoDate, { includeYear = false } = {}) {
  if (!isValidDateOnly(isoDate)) return "Date unavailable";
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}${includeYear ? `, ${year}` : ""}`;
}

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeBadge(kind, value, label) {
  const normalized = Object.hasOwn(kind === "status" ? STATUS_LABELS : PRIORITY_LABELS, value)
    ? value
    : "unknown";
  return makeElement("span", `${kind} ${normalized}`, label);
}

function getOwnerDetails(item, peopleByInitials) {
  const initials = Array.isArray(item.owners) ? item.owners : [];
  if (initials.length === 0) return [{ initials: "", name: "Unassigned", role: "" }];

  return initials.map((initial) => {
    const person = peopleByInitials.get(initial);
    return person
      ? { initials: initial, name: person.name || initial, role: person.role || "" }
      : { initials: initial, name: `Unknown owner (${initial})`, role: "" };
  });
}

function ownerLabel(item, peopleByInitials) {
  return getOwnerDetails(item, peopleByInitials)
    .map(({ name, role }) => (role ? `${name} (${role})` : name))
    .join(" · ");
}

function statusLabel(status) {
  return STATUS_LABELS[status] || (status ? String(status).replaceAll("_", " ") : "Unknown status");
}

function priorityLabel(priority) {
  return PRIORITY_LABELS[priority] || (priority ? String(priority) : "Unknown priority");
}

function appendCell(row, className, value) {
  const cell = makeElement("td", className, value);
  row.append(cell);
  return cell;
}

function renderTableRow(item, peopleByInitials, clientByName, today) {
  const row = document.createElement("tr");
  row.dataset.workId = String(item.id ?? "");
  if (item.status === "done") row.classList.add("is-done");

  appendCell(row, "id", item.id ?? "—");
  appendCell(row, "title", item.title ?? "Untitled work");

  const client = appendCell(row, "client", item.client ?? "Unknown client");
  const clientMetadata = clientByName.get(item.client);
  if (!clientMetadata) client.dataset.metadataMissing = "client";

  const brand = appendCell(row, "brand-cell", item.brand ?? "Unknown brand");
  if (clientMetadata && Array.isArray(clientMetadata.brands) && !clientMetadata.brands.includes(item.brand)) {
    brand.dataset.metadataMissing = "brand";
  }

  appendCell(row, "type", item.type ?? "Unknown type");

  const statusCell = document.createElement("td");
  statusCell.append(makeBadge("status", item.status, statusLabel(item.status)));
  row.append(statusCell);

  const priorityCell = document.createElement("td");
  priorityCell.append(makeBadge("priority", item.priority, priorityLabel(item.priority)));
  row.append(priorityCell);

  const ownerCell = appendCell(row, "owners", ownerLabel(item, peopleByInitials));
  ownerCell.dataset.ownerInitials = (Array.isArray(item.owners) ? item.owners : []).join(",");

  const dueCell = appendCell(row, "due", formatDate(item.due));
  if (isValidDateOnly(item.due)) {
    const time = document.createElement("time");
    time.dateTime = item.due;
    time.textContent = formatDate(item.due);
    dueCell.replaceChildren(time);
    if (item.status !== "done" && item.due < today) dueCell.classList.add("is-overdue");
  }

  return row;
}

function makeDetail(label, value, className = "") {
  const detail = makeElement("div", className);
  const term = makeElement("span", "card-detail-label", label);
  const description = makeElement("span", "card-detail-value", value);
  detail.append(term, description);
  return detail;
}

function renderWorkCard(item, peopleByInitials, clientByName) {
  const card = makeElement("article", item.status === "done" ? "is-done" : "");
  card.dataset.workId = String(item.id ?? "");
  card.dataset.ownerInitials = (Array.isArray(item.owners) ? item.owners : []).join(",");

  const header = makeElement("div", "card-header");
  header.append(makeElement("span", "id", item.id ?? "—"));
  const badges = makeElement("div", "card-badges");
  badges.append(
    makeBadge("status", item.status, statusLabel(item.status)),
    makeBadge("priority", item.priority, priorityLabel(item.priority)),
  );
  header.append(badges);

  const title = makeElement("h3", "title", item.title ?? "Untitled work");
  const clientMetadata = clientByName.get(item.client);
  const brandValue = item.brand ?? "Unknown brand";
  const brandMissing = clientMetadata && Array.isArray(clientMetadata.brands) && !clientMetadata.brands.includes(item.brand);
  const brandDetail = makeDetail("Brand", brandMissing ? `${brandValue} (not in client metadata)` : brandValue, "brand-cell");
  const dueDetail = makeElement("div", "due");
  dueDetail.append(makeElement("span", "card-detail-label", "Due"));
  const dueValue = makeElement("time", "card-detail-value", isValidDateOnly(item.due) ? formatDate(item.due, { includeYear: true }) : "Date unavailable");
  if (isValidDateOnly(item.due)) dueValue.dateTime = item.due;
  dueDetail.append(dueValue);

  const details = makeElement("div", "card-details");
  details.append(
    makeDetail("Client", item.client ?? "Unknown client", "client"),
    brandDetail,
    makeDetail("Type", item.type ?? "Unknown type", "type"),
    makeDetail("Owners", ownerLabel(item, peopleByInitials), "owners"),
    dueDetail,
  );

  card.append(header, title, details);
  return card;
}

function compareByAttention(a, b) {
  const priorityDifference = (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
  if (priorityDifference !== 0) return priorityDifference;
  const dueDifference = String(a.due ?? "9999-99-99").localeCompare(String(b.due ?? "9999-99-99"));
  return dueDifference || String(a.id ?? "").localeCompare(String(b.id ?? ""));
}

function renderAttentionItem(item, peopleByInitials) {
  const entry = document.createElement("li");
  entry.dataset.workId = String(item.id ?? "");

  const heading = makeElement("div", "attention-item-heading");
  heading.append(makeElement("span", "id", item.id ?? "—"));
  heading.append(makeElement("strong", "title", item.title ?? "Untitled work"));

  const badges = makeElement("div", "attention-item-badges");
  badges.append(
    makeBadge("status", item.status, statusLabel(item.status)),
    makeBadge("priority", item.priority, priorityLabel(item.priority)),
  );

  const details = makeElement("p", "attention-item-details");
  details.append(
    makeElement("span", "client", item.client ?? "Unknown client"),
    document.createTextNode(" · "),
    makeElement("span", "owners", ownerLabel(item, peopleByInitials)),
  );

  const due = makeElement("time", "due", isValidDateOnly(item.due) ? formatDate(item.due, { includeYear: true }) : "Date unavailable");
  if (isValidDateOnly(item.due)) due.dateTime = item.due;
  const deadline = makeElement("p", "attention-item-deadline", "Due ");
  deadline.append(due);

  entry.append(heading, badges, details, deadline);
  return entry;
}

function renderJobList(listId, countId, jobs, peopleByInitials, emptyMessage) {
  const list = byId(listId);
  if (!list) return;
  list.replaceChildren(...jobs.map((item) => renderAttentionItem(item, peopleByInitials)));
  setText(countId, String(jobs.length));
  if (jobs.length === 0) list.append(makeElement("li", "list-empty", emptyMessage));
}

function populateClientNavigation(clients, items) {
  const linksContainer = byId("client-links");
  if (!linksContainer) return;
  const itemCounts = new Map();
  for (const item of items) itemCounts.set(item.client, (itemCounts.get(item.client) || 0) + 1);

  const links = clients.map((client) => {
    const link = makeElement("a", "nav-link", client.name || "Unnamed client");
    link.href = "#all-work";
    link.dataset.client = client.name || "";
    link.setAttribute("aria-label", `${client.name || "Unnamed client"}, ${itemCounts.get(client.name) || 0} work items`);
    return link;
  });
  linksContainer.replaceChildren(...links);

  const filter = byId("client-filter");
  if (filter) {
    const options = clients.map((client) => {
      const option = document.createElement("option");
      option.value = client.name || "";
      option.textContent = client.name || "Unnamed client";
      return option;
    });
    filter.replaceChildren(makeOption("", "All clients"), ...options);
  }
}

function makeOption(value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
}

function populateOwnerFilter(people) {
  const filter = byId("owner-filter");
  if (!filter) return;
  const options = people.map((person) => {
    const option = document.createElement("option");
    option.value = person.initials || "";
    option.textContent = person.name ? `${person.name}${person.role ? ` · ${person.role}` : ""}` : (person.initials || "Unknown owner");
    return option;
  });
  filter.replaceChildren(makeOption("", "All owners"), ...options);
}

function normalizeSearchText(value) {
  return String(value ?? "").toLowerCase();
}

function buildSearchIndex(items, peopleByInitials) {
  return new Map(items.map((item) => {
    const owners = Array.isArray(item.owners) ? item.owners : [];
    const ownerSearchValues = owners.flatMap((initial) => {
      const person = peopleByInitials.get(initial);
      return [initial, person?.name, person?.role];
    });
    const fields = [item.id, item.title, item.client, item.brand, item.type, ...ownerSearchValues];
    return [item, normalizeSearchText(fields.filter((value) => value != null).join(" "))];
  }));
}

function compareIds(a, b) {
  return String(a.id ?? "").localeCompare(String(b.id ?? ""), undefined, { numeric: true, sensitivity: "base" });
}

function compareDueDates(a, b, direction = "asc") {
  const aHasDate = isValidDateOnly(a.due);
  const bHasDate = isValidDateOnly(b.due);
  if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
  if (aHasDate && a.due !== b.due) {
    const result = a.due.localeCompare(b.due);
    return direction === "desc" ? -result : result;
  }
  return compareIds(a, b);
}

function compareWorkItems(a, b, sortOrder) {
  if (sortOrder === "priority") {
    const priorityDifference = (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
    return priorityDifference || compareDueDates(a, b) || compareIds(a, b);
  }
  if (sortOrder === "due-desc") return compareDueDates(a, b, "desc");
  if (sortOrder === "title") {
    const titleDifference = String(a.title ?? "").localeCompare(String(b.title ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return titleDifference || compareIds(a, b);
  }
  return compareDueDates(a, b);
}

function getFilteredWorkItems() {
  if (!dashboardState) return [];

  const searchQuery = normalizeSearchText(byId("work-search")?.value).trim();
  const client = byId("client-filter")?.value || "";
  const status = byId("status-filter")?.value || "";
  const priority = byId("priority-filter")?.value || "";
  const owner = byId("owner-filter")?.value || "";
  const sortOrder = byId("sort-order")?.value || "due-asc";

  return dashboardState.items
    .filter((item) => {
      if (searchQuery && !dashboardState.searchIndex.get(item)?.includes(searchQuery)) return false;
      if (client && item.client !== client) return false;
      if (status && item.status !== status) return false;
      if (priority && item.priority !== priority) return false;
      if (owner && (!Array.isArray(item.owners) || !item.owners.includes(owner))) return false;
      return true;
    })
    .slice()
    .sort((a, b) => compareWorkItems(a, b, sortOrder));
}

function updateClientNavigationState() {
  const selectedClient = byId("client-filter")?.value || "";
  const linksContainer = byId("client-links");
  if (linksContainer) {
    for (const link of linksContainer.querySelectorAll("[data-client]")) {
      const isActive = Boolean(selectedClient) && link.dataset.client === selectedClient;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }

  const allWorkLink = document.querySelector(".sidebar nav > a.nav-link");
  if (allWorkLink) {
    const isActive = !selectedClient;
    allWorkLink.classList.toggle("is-active", isActive);
    if (isActive) allWorkLink.setAttribute("aria-current", "page");
    else allWorkLink.removeAttribute("aria-current");
  }
}

function renderFilteredWork() {
  if (!dashboardState) return;
  const filteredItems = getFilteredWorkItems();
  const { today, peopleByInitials, clientByName } = dashboardState;
  const rows = byId("rows");
  const cards = byId("work-cards");

  if (rows) rows.replaceChildren(...filteredItems.map((item) => renderTableRow(item, peopleByInitials, clientByName, today)));
  if (cards) cards.replaceChildren(...filteredItems.map((item) => renderWorkCard(item, peopleByInitials, clientByName)));

  const resultLabel = `${filteredItems.length} ${filteredItems.length === 1 ? "result" : "results"}`;
  setText("results-count", resultLabel);
  if (filteredItems.length === 0 && dashboardState.items.length > 0) {
    updateEmptyState({ isEmpty: true });
  } else if (dashboardState.items.length === 0) {
    const isEmptyPreview = dashboardState.previewScenario === "empty";
    updateEmptyState({
      isEmpty: true,
      title: isEmptyPreview ? "Empty dataset preview" : "No work items yet",
      message: isEmptyPreview
        ? "This preview intentionally contains no work items. Resetting filters will keep this dataset empty."
        : "There are no jobs in the current dataset.",
    });
  } else {
    updateEmptyState({ isEmpty: false });
  }
}

function resetWorkFilters() {
  const defaults = {
    "work-search": "",
    "client-filter": "",
    "status-filter": "",
    "priority-filter": "",
    "owner-filter": "",
    "sort-order": "due-asc",
  };
  for (const [id, value] of Object.entries(defaults)) {
    const control = byId(id);
    if (control) control.value = value;
  }
  updateClientNavigationState();
  renderFilteredWork();
}

function bindFilterControls() {
  if (filterControlsBound) return;
  filterControlsBound = true;

  const searchInput = byId("work-search");
  searchInput?.addEventListener("input", renderFilteredWork);

  const filterForm = byId("work-filters");
  filterForm?.addEventListener("change", (event) => {
    if (event.target.tagName !== "select") return;
    updateClientNavigationState();
    renderFilteredWork();
  });
  filterForm?.addEventListener("reset", (event) => {
    event.preventDefault();
    resetWorkFilters();
  });

  const clientLinks = byId("client-links");
  clientLinks?.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-client]");
    if (!link) return;
    event.preventDefault();
    const clientFilter = byId("client-filter");
    if (!clientFilter) return;
    clientFilter.value = link.dataset.client;
    updateClientNavigationState();
    renderFilteredWork();
    closeMobileNavigation();
  });

  const allWorkLink = document.querySelector(".sidebar nav > a.nav-link");
  allWorkLink?.addEventListener("click", () => {
    const clientFilter = byId("client-filter");
    if (clientFilter?.value) {
      clientFilter.value = "";
      updateClientNavigationState();
      renderFilteredWork();
    }
    closeMobileNavigation();
  });

  byId("reset-empty-state")?.addEventListener("click", resetWorkFilters);
}

function getPreferredTheme() {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  } catch {
    // Storage can be disabled by browser privacy settings; use system preference.
  }

  try {
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme) {
  const normalizedTheme = theme === "dark" ? "dark" : "light";
  const root = document.documentElement;
  if (root) root.dataset.theme = normalizedTheme;

  const toggle = byId("theme-toggle");
  if (toggle) {
    const nextTheme = normalizedTheme === "dark" ? "light" : "dark";
    const label = `Switch to ${nextTheme} theme`;
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    toggle.setAttribute("aria-pressed", String(normalizedTheme === "dark"));
  }
}

function initializeThemeControl() {
  if (themeControlBound) return;
  themeControlBound = true;

  applyTheme(getPreferredTheme());
  byId("theme-toggle")?.addEventListener("click", () => {
    const root = document.documentElement;
    const nextTheme = root?.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Theme remains active for this page load when persistent storage is unavailable.
    }
  });
}

function isMobileViewport() {
  try {
    if (typeof window.matchMedia === "function") return window.matchMedia("(max-width: 767px)").matches;
  } catch {
    // Fall through to the viewport width when media queries are unavailable.
  }
  return window.innerWidth <= 767;
}

function closeMobileNavigation() {
  const toggle = byId("mobile-nav-toggle");
  if (!toggle) return;
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open navigation");
  toggle.title = "Open navigation";
}

function initializeMobileNavigation() {
  if (mobileNavigationBound) return;
  mobileNavigationBound = true;

  const toggle = byId("mobile-nav-toggle");
  const sidebar = byId("sidebar");
  if (!toggle || !sidebar) return;

  toggle.addEventListener("click", () => {
    if (!isMobileViewport()) {
      closeMobileNavigation();
      return;
    }
    const isExpanded = toggle.getAttribute("aria-expanded") === "true";
    const shouldExpand = !isExpanded;
    toggle.setAttribute("aria-expanded", String(shouldExpand));
    const label = shouldExpand ? "Close navigation" : "Open navigation";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  });

  document.addEventListener("click", (event) => {
    if (!isMobileViewport() || toggle.getAttribute("aria-expanded") !== "true") return;
    if (sidebar.contains(event.target) || toggle.contains(event.target)) return;
    closeMobileNavigation();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      closeMobileNavigation();
      toggle.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (!isMobileViewport()) closeMobileNavigation();
  });
}

function populateReferenceDate(today) {
  const formatted = formatDate(today, { includeYear: true });
  for (const id of ["reference-date", "reference-date-context"]) {
    const element = byId(id);
    if (!element) continue;
    element.textContent = formatted;
    element.dateTime = today;
  }
}

function updateEmptyState({ isEmpty, title = "No work found", message = "No jobs match the current search and filters." }) {
  const emptyState = byId("empty-state");
  if (!emptyState) return;
  emptyState.hidden = !isEmpty;
  const heading = emptyState.querySelector("h3");
  const description = emptyState.querySelector("p");
  if (heading) heading.textContent = title;
  if (description) description.textContent = message;
}

function validateData(workData, metadata) {
  if (!workData || typeof workData !== "object") throw new Error("Work data must be a JSON object.");
  if (!isValidDateOnly(workData.today)) throw new Error("Work data is missing a valid reference date in its today field.");
  if (!Array.isArray(workData.items)) throw new Error("Work data items must be an array.");
  if (!metadata || typeof metadata !== "object") throw new Error("People and client metadata must be a JSON object.");
  return {
    today: workData.today,
    items: workData.items.map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`Work item at position ${index + 1} is not a JSON object.`);
      }
      return item;
    }),
    people: Array.isArray(metadata.people) ? metadata.people : [],
    clients: Array.isArray(metadata.clients) ? metadata.clients : [],
  };
}

function getPreviewScenario() {
  try {
    const requestedScenario = new URLSearchParams(window.location.search).get("scenario");
    return requestedScenario === "empty" || requestedScenario === "overloaded" ? requestedScenario : "normal";
  } catch {
    return "normal";
  }
}

function createOverloadedItems(items) {
  const overloadedItems = items.map((item) => ({
    ...item,
    owners: Array.isArray(item.owners) ? [...item.owners] : item.owners,
  }));
  const usedIds = new Set(items.map((item) => String(item.id)));

  for (let copyNumber = 2; copyNumber <= 5; copyNumber += 1) {
    for (const item of items) {
      const baseId = String(item.id);
      let generatedId = `${baseId}-COPY-${copyNumber}`;
      let collisionNumber = 2;
      while (usedIds.has(generatedId)) {
        generatedId = `${baseId}-COPY-${copyNumber}-${collisionNumber}`;
        collisionNumber += 1;
      }
      usedIds.add(generatedId);
      overloadedItems.push({
        ...item,
        id: generatedId,
        owners: Array.isArray(item.owners) ? [...item.owners] : item.owners,
      });
    }
  }

  return overloadedItems;
}

function applyPreviewScenario(workData, scenario) {
  if (scenario === "empty") return { data: { ...workData, items: [] }, label: "Empty dataset preview" };
  if (scenario === "overloaded") {
    return { data: { ...workData, items: createOverloadedItems(workData.items) }, label: "5× overloaded preview" };
  }
  return { data: workData, label: "" };
}

function renderDashboard(workData, metadata, previewScenario = "normal", previewLabel = "") {
  const { today, items, people, clients } = validateData(workData, metadata);
  const peopleByInitials = new Map(people.filter((person) => person?.initials).map((person) => [person.initials, person]));
  const clientByName = new Map(clients.filter((client) => client?.name).map((client) => [client.name, client]));
  const active = items.filter((item) => item.status !== "done");
  const overdue = active.filter((item) => isValidDateOnly(item.due) && item.due < today).sort(compareByAttention);
  const blocked = items.filter((item) => item.status === "blocked").sort(compareByAttention);
  const dueToday = active.filter((item) => item.due === today).sort(compareByAttention);
  const upcoming = active
    .filter((item) => isValidDateOnly(item.due) && item.due > today)
    .sort((a, b) => String(a.due).localeCompare(String(b.due)) || compareByAttention(a, b));
  const completed = items.filter((item) => item.status === "done");
  const uniqueClients = new Set(items.map((item) => item.client).filter(Boolean));
  const attentionCount = new Set([...overdue, ...blocked]).size;

  dashboardState = {
    today,
    items,
    peopleByInitials,
    clientByName,
    searchIndex: buildSearchIndex(items, peopleByInitials),
    previewScenario,
  };

  populateReferenceDate(today);
  populateClientNavigation(clients, items);
  populateOwnerFilter(people);
  setText("subtitle", `${items.length} items across ${uniqueClients.size} clients${previewLabel ? ` · ${previewLabel}` : ""}`);
  setText("overdue-count", String(overdue.length));
  setText("blocked-count", String(blocked.length));
  setText("due-today-count", String(dueToday.length));
  setText("active-count", String(active.length));

  const attentionHeading = byId("attention-heading");
  if (attentionHeading) attentionHeading.textContent = `Needs attention · ${attentionCount} unique jobs`;

  renderJobList("overdue-jobs", "overdue-list-count", overdue, peopleByInitials, "No overdue active jobs.");
  renderJobList("blocked-jobs", "blocked-list-count", blocked, peopleByInitials, "No blocked jobs.");
  renderJobList("today-jobs", "today-list-count", dueToday, peopleByInitials, "No active jobs due today.");
  renderJobList("upcoming-jobs", "upcoming-list-count", upcoming, peopleByInitials, "No upcoming active jobs.");

  setText("completed-context", `${completed.length} completed ${completed.length === 1 ? "job is" : "jobs are"} excluded from active deadline lists.`);
  setText("footer-context", `Reference date: ${formatDate(today, { includeYear: true })}`);

  bindFilterControls();
  updateClientNavigationState();
  renderFilteredWork();

  return { today, items, active, overdue, blocked, dueToday, upcoming, completed, attentionCount };
}

function showLoadError(error) {
  console.error("Unable to load the All Work dashboard data:", error);
  setText("subtitle", "Workspace data could not be loaded.");
  setText("results-count", "Data unavailable");
  updateEmptyState({
    isEmpty: true,
    title: "Unable to load work",
    message: "Check that the data files are available and valid, then reload the page.",
  });
}

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Request for ${path} failed with HTTP ${response.status}.`);
  return response.json();
}

async function main() {
  setText("subtitle", "Loading workspace data…");
  updateEmptyState({ isEmpty: false });

  try {
    const [workData, metadataResult] = await Promise.all([
      fetchJson("data/work-items.json"),
      fetchJson("data/people-and-clients.json")
        .then((metadata) => ({ metadata, error: null }))
        .catch((error) => ({ metadata: { people: [], clients: [] }, error })),
    ]);
    const previewScenario = getPreviewScenario();
    const preview = applyPreviewScenario(workData, previewScenario);
    renderDashboard(preview.data, metadataResult.metadata, previewScenario, preview.label);
    if (metadataResult.error) {
      console.warn("People and client metadata could not be loaded; rendering work with fallback labels.", metadataResult.error);
      setText("footer-context", `Reference date: ${formatDate(workData.today, { includeYear: true })} · People and client details are unavailable.`);
    }
  } catch (error) {
    showLoadError(error);
  }
}

initializeThemeControl();
initializeMobileNavigation();
main();
