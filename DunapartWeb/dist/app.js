const baseData = window.DUNAPART_DATA;
const $ = (selector) => document.querySelector(selector);
const view = $("#view");
const modal = $("#modal");
const modalContent = $("#modalContent");
const appShell = $("#appShell");
const backButton = $("#backButton");
const installHelpButton = $("#installHelpButton");
const tabbar = document.querySelector(".tabbar");
const tabs = ["home", "news", "programs", "candidates", "menu"];

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

const state = {
  route: "home",
  selectedId: null,
  query: "",
  history: [],
  standalone: isStandalone(),
  admin: JSON.parse(localStorage.getItem("dunapart.web.admin") || "false"),
  content: JSON.parse(localStorage.getItem("dunapart.web.content") || "null") || baseData,
  backendUrl: localStorage.getItem("dunapart.web.backendUrl") || baseData.backendUrl || "",
  adminPassword: "",
  deviceId: localStorage.getItem("dunapart.web.deviceId") || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `device-${Date.now()}`),
  supportedPrograms: JSON.parse(localStorage.getItem("dunapart.web.supportedPrograms") || "[]"),
  programSupportCounts: JSON.parse(localStorage.getItem("dunapart.web.programSupportCounts") || "{}"),
  notifications: JSON.parse(localStorage.getItem("dunapart.web.notifications") || "[]"),
  flags: JSON.parse(localStorage.getItem("dunapart.web.flags") || "{}"),
  adminSection: "pages",
  remoteStatus: "offline",
};

const tabDrag = {
  pointerId: null,
  timer: null,
  active: false,
  startX: 0,
  currentIndex: 0,
  justDragged: false,
};

const save = () => {
  localStorage.setItem("dunapart.web.content", JSON.stringify(state.content));
  localStorage.setItem("dunapart.web.backendUrl", state.backendUrl);
  localStorage.setItem("dunapart.web.deviceId", state.deviceId);
  localStorage.setItem("dunapart.web.supportedPrograms", JSON.stringify(state.supportedPrograms));
  localStorage.setItem("dunapart.web.programSupportCounts", JSON.stringify(state.programSupportCounts));
  localStorage.setItem("dunapart.web.notifications", JSON.stringify(state.notifications));
  localStorage.setItem("dunapart.web.flags", JSON.stringify(state.flags));
  localStorage.setItem("dunapart.web.admin", JSON.stringify(state.admin));
};

const esc = (value = "") =>
  String(value).replace(/[&<>"]/g, (match) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[match]));

const filtered = (items) =>
  items.filter((item) => JSON.stringify(item).toLowerCase().includes(state.query.toLowerCase()));

const hasSupported = (id) => state.supportedPrograms.includes(id);
const supporterCount = (id) => Number(state.programSupportCounts[id] || 0);
const card = (inner, extra = "") => `<article class="card liquid-card ${extra}">${inner}</article>`;

function backendBase() {
  return String(state.backendUrl || "").trim().replace(/\/$/, "");
}

function apiPath(path) {
  const base = backendBase();
  return base ? `${base}${path}` : "";
}

function mergeNotifications(remoteNotifications = []) {
  const byKey = new Map();
  [...remoteNotifications, ...state.notifications].forEach((item) => {
    const key = item.id || `${item.title}-${item.body}-${item.sentAt}`;
    byKey.set(key, item);
  });
  state.notifications = [...byKey.values()].slice(0, 100);
}

async function fetchRemoteState({ quiet = true } = {}) {
  const url = apiPath(`/api/state?ts=${Date.now()}`);
  if (!url) {
    state.remoteStatus = "offline";
    return false;
  }

  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    if (data.content) {
      state.content = data.content;
    }
    if (data.programSupportCounts) {
      state.programSupportCounts = data.programSupportCounts;
    }
    if (Array.isArray(data.notifications)) {
      mergeNotifications(data.notifications);
    }

    state.remoteStatus = "online";
    save();
    render({ preserveScroll: true });
    return true;
  } catch (error) {
    state.remoteStatus = "hiba";
    if (!quiet) showModal("Backend kapcsolat hiba", error.message);
    return false;
  }
}

async function postJson(path, body) {
  const url = apiPath(path);
  if (!url) throw new Error("Nincs beállítva központi backend URL.");
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function initializeProgramSupport() {
  state.content.programs.forEach((program) => {
    if (typeof state.programSupportCounts[program.id] !== "number") {
      state.programSupportCounts[program.id] = Number(program.supporters || 0);
    }
    if (hasSupported(program.id) && state.programSupportCounts[program.id] < 1) {
      state.programSupportCounts[program.id] = 1;
    }
  });
  save();
}

function route(next, id = null, options = {}) {
  if (next === "install" && state.standalone) next = "home";

  if (!options.replace && (state.route !== next || state.selectedId !== id)) {
    state.history.push({ route: state.route, selectedId: state.selectedId, query: state.query });
    if (state.history.length > 25) state.history.shift();
  }

  if (tabs.includes(next)) {
    state.history = [];
  }

  state.route = next;
  state.selectedId = id;
  state.query = options.keepQuery ? state.query : "";
  render();
}

function goBack() {
  const previous = state.history.pop();
  if (previous) {
    state.route = previous.route;
    state.selectedId = previous.selectedId;
    state.query = previous.query || "";
    render();
    return;
  }

  route(tabs.includes(state.route) ? "home" : "menu", null, { replace: true });
}

function updateStandaloneChrome() {
  document.documentElement.classList.toggle("standalone", state.standalone);
  document.querySelectorAll("[data-install-only]").forEach((node) => {
    node.hidden = state.standalone;
  });
}

function updateTabIndicator() {
  const visibleRoute = {
    candidateDetails: "candidates",
    newsDetails: "news",
    community: "menu",
    contact: "menu",
    settings: "menu",
    account: "menu",
    admin: "menu",
    notifications: "menu",
    install: "menu",
  }[state.route] || state.route;

  document.querySelectorAll(".tab").forEach((tab, index) => {
    const active = tab.dataset.route === visibleRoute;
    tab.classList.toggle("active", active);
    if (active) document.documentElement.style.setProperty("--active-tab", String(index));
  });
}

function render(options = {}) {
  const scrollTop = appShell.scrollTop;
  updateStandaloneChrome();
  updateTabIndicator();
  backButton.classList.toggle("hidden", tabs.includes(state.route));

  const screens = {
    home,
    news,
    programs,
    candidates,
    menu,
    community,
    contact,
    settings,
    account,
    admin,
    notifications,
    install,
    candidateDetails,
    newsDetails,
  };

  view.innerHTML = (screens[state.route] || home)();

  if (options.preserveScroll) {
    appShell.scrollTop = scrollTop;
  } else {
    appShell.scrollTo({ top: 0, behavior: "auto" });
  }

  if (options.restoreSearchFocus) {
    const input = view.querySelector("[data-search-input]");
    if (input) {
      input.focus({ preventScroll: true });
      const end = input.value.length;
      input.setSelectionRange(end, end);
    }
  }
}

function updateQuery(value) {
  state.query = value;
  render({ preserveScroll: true, restoreSearchFocus: true });
}

function heroInstallButton() {
  return state.standalone
    ? ""
    : `<button class="button glass-cta" data-install-only onclick="route('install')">iPhone telepítési útmutató</button>`;
}

function home() {
  return `
    <section class="hero liquid-hero">
      <div>
        <p class="eyebrow">${state.standalone ? "Dunapart app mód" : "Dunapart PWA"}</p>
        <h1>${esc(state.content.homeTitle || "Üdv a közösségben")}</h1>
      </div>
      <p>Modern, gyors és magyar nyelvű iPhone webapp hírekkel, programokkal, jelöltekkel és közösségi lehetőségekkel.</p>
      ${heroInstallButton()}
    </section>
    <section>
      <div class="space"><h2>Gyors elérés</h2>${state.standalone ? `<span class="pill">Telepítve</span>` : `<span class="pill" data-install-only>PWA</span>`}</div>
      <div class="grid wide">
        ${quick("Hírek", "▤", "news")}
        ${quick("Program", "◫", "programs")}
        ${quick("Jelöltek", "◎", "candidates")}
        ${quick("Értesítések", "◉", "notifications")}
        ${quick("Kapcsolat", "✉", "contact")}
        ${quick("Admin", "⚙", "admin")}
      </div>
    </section>
    ${state.standalone ? "" : card(`<p class="eyebrow" data-install-only>iPhone</p><h2>Főképernyőre kitehető</h2><p>Safari-ban telepíthető PWA-ként, utána app ikonként indul.</p><button class="button secondary" onclick="route('install')">Telepítés menete</button>`, "install-card")}
    ${card(`<p class="eyebrow">Frissítések</p><h2>Újdonságok</h2><p>Offline is megnyílik, Liquid Glass felületet kapott, és később backendhez köthető.</p>`)}
  `;
}

function quick(title, icon, targetRoute) {
  return `<button class="quick liquid-tile" onclick="route('${targetRoute}')"><span>${icon}</span><h3>${title}</h3></button>`;
}

function header(title, desc, input = true) {
  return `
    <section class="space page-head">
      <div><p class="eyebrow">Dunapart</p><h2>${title}</h2><p>${desc}</p></div>
    </section>
    ${input ? `<input class="search glass-input" data-search-input placeholder="Keresés..." value="${esc(state.query)}" autocomplete="off" autocapitalize="none" oninput="updateQuery(this.value)" />` : ""}
  `;
}

function news() {
  return header("Hírek", "Friss hírek és újdonságok.") + `<section class="list">${filtered(state.content.news).map((item) => card(`<span class="pill">${esc(item.category)}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p><div class="space"><small>${esc(item.date)}</small><button class="button secondary" onclick="route('newsDetails','${item.id}')">Részletek</button></div>`)).join("")}</section>`;
}

function newsDetails() {
  const item = state.content.news.find((newsItem) => newsItem.id === state.selectedId);
  return item ? card(`<span class="pill">${esc(item.category)}</span><h2>${esc(item.title)}</h2><p>${esc(item.date)}</p><p>${esc(item.body)}</p><div class="segment">${item.tags.map((tag) => `<span class="pill">${esc(tag)}</span>`).join("")}</div>`) : news();
}

function programs() {
  return header("A Duna Párt programja", "Program pontok egyszeri támogatással.") + `<section class="list">${filtered(state.content.programs).map((program) => {
    const supported = hasSupported(program.id);
    return card(`<div class="program-card">
      <div class="space"><h3>${esc(program.title)}</h3><span class="counter">${supporterCount(program.id)} támogató</span></div>
      <p>${esc(program.description)}</p>
      <button class="button ${supported ? "supported" : ""}" ${supported ? "disabled" : ""} onclick="support('${program.id}')">${supported ? "Már támogattad" : "Támogatom"}</button>
    </div>`, supported ? "is-supported" : "");
  }).join("")}</section>`;
}

async function support(id) {
  if (hasSupported(id)) return;
  state.supportedPrograms.push(id);
  state.programSupportCounts[id] = supporterCount(id) + 1;
  save();
  render({ preserveScroll: true });

  if (!backendBase()) return;
  try {
    const data = await postJson("/api/support", { programId: id, deviceId: state.deviceId });
    if (data.programSupportCounts) {
      state.programSupportCounts = data.programSupportCounts;
      save();
      render({ preserveScroll: true });
    }
  } catch (error) {
    console.warn("Kozponti tamogatas szinkron hiba:", error.message);
  }
}

function candidates() {
  return header("Jelöltek", "Profilok, program pontok és bemutatkozások.") + `<section class="grid candidate-list">${filtered(state.content.candidates).map((candidate) => `<article class="candidate liquid-card"><img src="${esc(candidate.image)}" alt="${esc(candidate.name)}" loading="lazy"><div class="candidate-body"><h3>${esc(candidate.name)}</h3><p class="pill">${esc(candidate.position)}</p><p>${esc(candidate.shortDescription)}</p><button class="button" onclick="route('candidateDetails','${candidate.id}')">Részletek</button></div></article>`).join("")}</section>`;
}

function candidateDetails() {
  const candidate = state.content.candidates.find((item) => item.id === state.selectedId);
  return candidate ? `<article class="candidate candidate-detail liquid-card"><img src="${esc(candidate.image)}" alt="${esc(candidate.name)}"><div class="candidate-body"><h2>${esc(candidate.name)}</h2><p class="pill">${esc(candidate.position)}</p><p>${esc(candidate.fullBio)}</p><h3>Program pontok</h3>${candidate.programPoints.map((point) => `<p>• ${esc(point)}</p>`).join("")}<blockquote>„${esc(candidate.quote)}”</blockquote></div></article>` : candidates();
}

function menu() {
  const installTile = state.standalone ? "" : quick("Telepítés", "⇧", "install");
  return header("Menü", "További oldalak és funkciók.", false) + `<section class="grid wide">${quick("Közösség", "◎", "community")}${quick("Kapcsolat", "✉", "contact")}${quick("Beállítások", "⚙", "settings")}${quick("Fiók", "◉", "account")}${quick("Értesítések", "◌", "notifications")}${installTile}</section>`;
}

function community() {
  return header("Közösség", "Csatlakozz a Dunapart közösséghez.", false) + card(`<h2>Egy közösség, ami figyel</h2><p>Nyitott beszélgetések, közös programok és gyors visszajelzési csatornák.</p><button class="button" onclick="notifyLocal('Csatlakozás', 'Köszönjük az érdeklődést!')">Csatlakozás</button>`);
}

function contact() {
  const contactData = state.content.contact;
  return header("Kapcsolat", "Információk és visszajelzés.", false) + card(`<h3>Email</h3><p>${esc(contactData.email)}</p><h3>Helyszín</h3><p>${esc(contactData.location)}</p><h3>Social linkek</h3><p>${esc(contactData.facebook)} · ${esc(contactData.instagram)} · ${esc(contactData.tiktok)}</p><a class="button" href="mailto:${esc(contactData.email)}">Email küldése</a>`);
}

function settings() {
  const installButton = state.standalone ? "" : `<button class="button secondary" data-install-only onclick="route('install')">iPhone telepítés</button>`;
  return header("Beállítások", "PWA és appon belüli értesítési beállítások.", false) + card(`<div class="space"><div><h3>App verzió</h3><p>${esc(state.content.version)}</p></div><span class="pill">${state.standalone ? "Telepítve" : "PWA"}</span></div><p>Az iPhone webapp értesítései az alkalmazáson belül jelennek meg, nem telefonos pushként.</p>${installButton}`);
}

function account() {
  return header("Fiók", "Webes bejelentkezés és admin hozzáférés.", false) + card(`<h3>${state.admin ? "Admin bejelentkezve" : "Admin belépés"}</h3><div class="form"><input class="search glass-input" id="adminPass" type="password" placeholder="Admin jelszó"><button class="button" onclick="adminLogin()">${state.admin ? "Újra belépés" : "Belépés"}</button><button class="button secondary" onclick="state.admin=false; save(); render()">Kijelentkezés</button></div>`);
}

function adminLogin() {
  if (($("#adminPass")?.value || "") === "admin123") {
    state.admin = true;
    save();
    route("admin");
  } else {
    showModal("Sikertelen belépés", "Hibás admin jelszó.");
  }
}

function setAdminSection(section) {
  state.adminSection = section;
  render({ preserveScroll: true });
}

function adminTabs() {
  const sections = [
    ["pages", "Oldalak"],
    ["news", "Hírek"],
    ["programs", "Programok"],
    ["notifications", "Értesítés"],
  ];

  return `<div class="segment admin-tabs">${sections.map(([id, label]) => `<button class="${state.adminSection === id ? "active" : ""}" onclick="setAdminSection('${id}')">${label}</button>`).join("")}</div>`;
}

function updateHomeTitle(value) {
  state.content.homeTitle = value;
  save();
}

function updateContactEmail(value) {
  state.content.contact.email = value;
  save();
}

function updateBackendUrl(value) {
  state.backendUrl = value.trim();
  state.content.backendUrl = state.backendUrl;
  save();
}

function updateAdminPassword(value) {
  state.adminPassword = value;
}

async function syncContentToBackend() {
  try {
    await postJson("/api/content", {
      adminPassword: state.adminPassword,
      content: state.content,
    });
    showModal("Központi mentés kész", "A tartalom felment a központi backendbe.");
    fetchRemoteState();
  } catch (error) {
    showModal("Központi mentés hiba", error.message);
  }
}

function updateNewsField(id, field, value) {
  const item = state.content.news.find((newsItem) => newsItem.id === id);
  if (!item) return;
  item[field] = value;
  save();
}

function updateProgramField(id, field, value) {
  const item = state.content.programs.find((program) => program.id === id);
  if (!item) return;
  item[field] = value;
  save();
}

function addNewsItem() {
  const id = `hir-${Date.now()}`;
  state.content.news.unshift({
    id,
    title: "Új hír",
    date: new Date().toLocaleDateString("hu-HU"),
    category: "Újdonság",
    summary: "Rövid hír összefoglaló.",
    body: "A teljes hír szövege itt szerkeszthető.",
    tags: ["dunapart"],
  });
  save();
  render({ preserveScroll: true });
}

function addProgramItem() {
  const id = `program-${Date.now()}`;
  state.content.programs.push({
    id,
    title: "Új program pont",
    description: "A program rövid leírása.",
    supporters: 0,
  });
  state.programSupportCounts[id] = 0;
  save();
  render({ preserveScroll: true });
}

function deleteNewsItem(id) {
  state.content.news = state.content.news.filter((item) => item.id !== id);
  save();
  render({ preserveScroll: true });
}

function deleteProgramItem(id) {
  state.content.programs = state.content.programs.filter((item) => item.id !== id);
  delete state.programSupportCounts[id];
  state.supportedPrograms = state.supportedPrograms.filter((item) => item !== id);
  save();
  render({ preserveScroll: true });
}

function adminPages() {
  return `
    <div class="field"><label>Főoldal cím</label><input value="${esc(state.content.homeTitle || "Üdv a közösségben")}" oninput="updateHomeTitle(this.value)"></div>
    <div class="field"><label>Email</label><input value="${esc(state.content.contact.email)}" oninput="updateContactEmail(this.value)"></div>
    <div class="field"><label>Központi backend URL</label><input value="${esc(state.backendUrl)}" placeholder="https://dunapart-sync.onrender.com" oninput="updateBackendUrl(this.value)"></div>
    <div class="field"><label>Központi admin jelszó</label><input type="password" placeholder="A backend ADMIN_PASSWORD értéke" oninput="updateAdminPassword(this.value)"></div>
    <button class="button" onclick="fetchRemoteState({ quiet: false })">Központi adatok frissítése</button>
    <button class="button secondary" onclick="syncContentToBackend()">Tartalom mentése központba</button>
    <div class="notice compact"><h3>Szinkron állapot: ${esc(state.remoteStatus)}</h3><p>Ha a backend URL publikus és működik, az értesítések és támogatói számok minden felhasználónál frissülnek.</p></div>
  `;
}

function adminNews() {
  return `
    <button class="button" onclick="addNewsItem()">Új hír hozzáadása</button>
    ${state.content.news.map((item) => `
      <article class="admin-edit-card">
        <div class="field"><label>Cím</label><input value="${esc(item.title)}" oninput="updateNewsField('${item.id}', 'title', this.value)"></div>
        <div class="field"><label>Dátum</label><input value="${esc(item.date)}" oninput="updateNewsField('${item.id}', 'date', this.value)"></div>
        <div class="field"><label>Rövid leírás</label><textarea oninput="updateNewsField('${item.id}', 'summary', this.value)">${esc(item.summary)}</textarea></div>
        <div class="field"><label>Teljes szöveg</label><textarea oninput="updateNewsField('${item.id}', 'body', this.value)">${esc(item.body)}</textarea></div>
        <button class="button secondary" onclick="deleteNewsItem('${item.id}')">Hír törlése</button>
      </article>
    `).join("")}
  `;
}

function adminPrograms() {
  return `
    <button class="button" onclick="addProgramItem()">Új program hozzáadása</button>
    ${state.content.programs.map((item) => `
      <article class="admin-edit-card">
        <div class="field"><label>Program címe</label><input value="${esc(item.title)}" oninput="updateProgramField('${item.id}', 'title', this.value)"></div>
        <div class="field"><label>Leírás</label><textarea oninput="updateProgramField('${item.id}', 'description', this.value)">${esc(item.description)}</textarea></div>
        <p class="counter">${supporterCount(item.id)} támogató</p>
        <button class="button secondary" onclick="deleteProgramItem('${item.id}')">Program törlése</button>
      </article>
    `).join("")}
  `;
}

function adminNotifications() {
  return `
    <div class="field"><label>Értesítés címe</label><input id="noticeTitle" value="Dunapart újdonság"></div>
    <div class="field"><label>Értesítés szövege</label><textarea id="noticeBody">Új hír vagy funkció érhető el a webappban.</textarea></div>
    <div class="field"><label>Központi admin jelszó</label><input type="password" placeholder="A backend ADMIN_PASSWORD értéke" oninput="updateAdminPassword(this.value)"></div>
    <button class="button" onclick="sendCentralAdminNotification()">Értesítés küldése mindenkinek</button>
    <button class="button secondary" onclick="sendLocalAdminNotification()">Csak ezen az eszközön teszt</button>
    <div class="notice compact"><h3>Központi appon belüli értesítés</h3><p>Ez nem telefonos push. A backendbe mentett üzenetet a webapp automatikusan lekéri minden felhasználónál.</p></div>
  `;
}

function adminSectionContent() {
  if (state.adminSection === "news") return adminNews();
  if (state.adminSection === "programs") return adminPrograms();
  if (state.adminSection === "notifications") return adminNotifications();
  return adminPages();
}

function admin() {
  if (!state.admin) return account();
  return header("Admin panel", "Tartalom, linkek, feature flag és értesítésküldés.", false) + `
  <section class="admin-card liquid-card form">
    ${adminTabs()}
    ${adminSectionContent()}
    <button class="button secondary" onclick="exportContent()">Tartalom exportálása</button>
  </section>`;
}

function notifications() {
  return header("Értesítések", "Korábbi appon belüli értesítések.", false) + `<section class="list">${state.notifications.length ? state.notifications.map((item) => card(`<h3>${esc(item.title)}</h3><p>${esc(item.body)}</p><small>${esc(item.sentAt)}</small>`)).join("") : card(`<h3>Még nincs értesítés</h3><p>Az admin panelből közzétett üzenetek itt jelennek meg.</p>`)}</section>`;
}

function install() {
  if (state.standalone) return home();
  return header("iPhone telepítés", "Safari főképernyőre kitehető PWA.", false) + card(`<h2>Telepítés Safari-ban</h2><ol class="install-steps"><li>Nyisd meg ezt az oldalt iPhone-on Safari böngészőben.</li><li>Koppints a Megosztás ikonra.</li><li>Válaszd a Hozzáadás a főképernyőhöz opciót.</li><li>Koppints a Hozzáadás gombra.</li><li>Ezután a Dunapart ikonként indul a főképernyőről.</li></ol><p>iPhone-on a PWA telepítés csak Safari-ból működik megbízhatóan.</p>`);
}

function showModal(title, body) {
  modalContent.innerHTML = `<h2>${esc(title)}</h2><p>${esc(body)}</p><button class="button" onclick="modal.close()">Rendben</button>`;
  modal.showModal();
}

async function requestWebNotifications() {
  if (!("Notification" in window)) {
    showModal("Nem támogatott", "Ez a böngésző nem támogatja a webes értesítést.");
    return;
  }
  const result = await Notification.requestPermission();
  showModal("Értesítés", `Állapot: ${result}`);
}

function notifyLocal(title, body) {
  state.notifications.unshift({ title, body, sentAt: new Date().toLocaleString("hu-HU") });
  save();
  render();
}

function sendLocalAdminNotification() {
  const title = $("#noticeTitle")?.value.trim() || "Dunapart értesítés";
  const body = $("#noticeBody")?.value.trim() || "Új üzenet érkezett.";
  state.notifications.unshift({
    title,
    body,
    sentAt: new Date().toLocaleString("hu-HU"),
    unread: true,
    source: "admin",
  });
  save();
  showModal("Értesítés közzétéve", "Az üzenet megjelent az app Értesítések oldalán.");
  state.adminSection = "notifications";
  render({ preserveScroll: true });
}

async function sendCentralAdminNotification() {
  const title = $("#noticeTitle")?.value.trim() || "Dunapart értesítés";
  const body = $("#noticeBody")?.value.trim() || "Új üzenet érkezett.";

  try {
    const data = await postJson("/api/notifications", {
      adminPassword: state.adminPassword,
      title,
      body,
      type: "important",
    });
    mergeNotifications([data.notification]);
    save();
    showModal("Értesítés elküldve", "A központi backend elmentette az üzenetet. A felhasználók automatikusan megkapják az app Értesítések oldalán.");
    render({ preserveScroll: true });
  } catch (error) {
    showModal("Központi értesítés hiba", error.message);
  }
}

function exportContent() {
  const blob = new Blob([JSON.stringify(state.content, null, 2)], { type: "application/json" });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = "dunapart-content.json";
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

function tabMetrics(clientX) {
  const rect = tabbar.getBoundingClientRect();
  const padding = 7;
  const slot = (rect.width - padding * 2) / tabs.length;
  const raw = Math.max(0, Math.min(rect.width - padding * 2, clientX - rect.left - padding));
  const index = Math.max(0, Math.min(tabs.length - 1, Math.floor(raw / slot)));
  return { index, x: index * slot };
}

function setDragIndicator(clientX) {
  const metrics = tabMetrics(clientX);
  tabDrag.currentIndex = metrics.index;
  document.documentElement.style.setProperty("--drag-tab-x", `${metrics.x}px`);
  document.querySelectorAll(".tab").forEach((tab, index) => {
    tab.classList.toggle("preview", index === metrics.index);
  });
}

function startTabDrag(event) {
  tabDrag.active = true;
  tabDrag.justDragged = true;
  tabbar.classList.add("dragging");
  setDragIndicator(event.clientX);
  tabbar.setPointerCapture?.(event.pointerId);
}

tabbar.addEventListener("pointerdown", (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  tabDrag.pointerId = event.pointerId;
  tabDrag.startX = event.clientX;
  tabDrag.currentIndex = tabs.indexOf(state.route);
  tabbar.classList.add("pressed");
  tabDrag.timer = window.setTimeout(() => startTabDrag(event), 170);
});

tabbar.addEventListener("pointermove", (event) => {
  if (tabDrag.pointerId !== event.pointerId) return;
  const moved = Math.abs(event.clientX - tabDrag.startX);
  if (!tabDrag.active && moved > 8) {
    clearTimeout(tabDrag.timer);
    startTabDrag(event);
  }
  if (tabDrag.active) {
    event.preventDefault();
    setDragIndicator(event.clientX);
  }
});

function finishTabDrag(event) {
  if (tabDrag.pointerId !== event.pointerId) return;
  clearTimeout(tabDrag.timer);
  tabbar.classList.remove("pressed");
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("preview"));

  if (tabDrag.active) {
    event.preventDefault();
    const next = tabs[tabDrag.currentIndex];
    tabbar.classList.remove("dragging");
    route(next, null, { replace: true });
    window.setTimeout(() => {
      tabDrag.justDragged = false;
    }, 80);
  } else {
    tabbar.classList.remove("dragging");
    tabDrag.justDragged = false;
  }

  tabDrag.pointerId = null;
  tabDrag.active = false;
}

tabbar.addEventListener("pointerup", finishTabDrag);
tabbar.addEventListener("pointercancel", finishTabDrag);
tabbar.addEventListener("click", (event) => {
  if (tabDrag.justDragged) {
    event.preventDefault();
    event.stopPropagation();
    tabDrag.justDragged = false;
  }
}, true);

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => route(tab.dataset.route, null, { replace: true }));
});

backButton.addEventListener("click", goBack);
installHelpButton.addEventListener("click", () => route("install"));

window.matchMedia("(display-mode: standalone)").addEventListener?.("change", () => {
  state.standalone = isStandalone();
  render();
});

window.addEventListener("storage", (event) => {
  if (event.key === "dunapart.web.supportedPrograms") {
    state.supportedPrograms = JSON.parse(event.newValue || "[]");
    render({ preserveScroll: true });
  }
  if (event.key === "dunapart.web.programSupportCounts") {
    state.programSupportCounts = JSON.parse(event.newValue || "{}");
    render({ preserveScroll: true });
  }
});

initializeProgramSupport();
fetchRemoteState();
window.setInterval(() => fetchRemoteState(), 12000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);
render();
