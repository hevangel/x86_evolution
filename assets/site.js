// Front end for the x86 evolution page.
// Sentences shown to the reader come from data/catalog.json ("ui", "guide", and the rest).
// This file holds control labels, icon geometry, and behavior.

const stage = document.querySelector("#stage");
const rail = document.querySelector("#rail");
const reader = document.querySelector("#reader");

const LABEL = {
  all: "All",
  layer: "Layer",
  vendor: "Vendor",
  status: "Status",
  split: "Only where Intel and AMD differ",
  clear: "Clear filters",
  filter: "Filters",
  close: "Close",
  legend: "Status legend",
  termFilter: "Narrow the list",
  allThreads: "All threads",
  pick: "Select one.",
  chronology: "Chronology",
  updated: "Updated",
  vendors: { intel: "Intel", amd: "AMD", both: "Intel and AMD" },
  theme: { light: "Switch to dark mode", dark: "Switch to light mode" },
  views: [["chronology", null], ["threads", "threadsTitle"], ["glossary", "glossaryTitle"], ["sources", "sourcesTitle"]],
  count: {
    generation: (n) => `${n} generation${n === 1 ? "" : "s"}`,
    change: (n) => `${n} change${n === 1 ? "" : "s"}`,
    thread: (n) => `${n} thread${n === 1 ? "" : "s"}`,
    term: (n) => `${n} glossary ${n === 1 ? "term" : "terms"}`,
    source: (n) => `${n} source${n === 1 ? "" : "s"}`,
  },
};

const PATHS = {
  pin: "M5.5 4.5h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM2 6.5h2.5M2 9.5h2.5M11.5 6.5H14M11.5 9.5H14M6.5 2v2.5M9.5 2v2.5M6.5 11.5V14M9.5 11.5V14",
  instruction: "M3 4.25h.01M3 8h.01M3 11.75h.01M6 4.25h7M6 8h7M6 11.75h4.5",
  feature: "M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM4.5 5.25h3v2.25h-3zM8.75 8.5h3v2.25h-3zM7.5 6.4h2.75v2.1",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.2 10.2 14 14",
  sun: "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 1.5V3M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.05 1.05M11.55 11.55l1.05 1.05M3.4 12.6l1.05-1.05M11.55 4.45l1.05-1.05",
  moon: "M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7z",
  book: "M3 3.5h4A1.5 1.5 0 0 1 8.5 5v8A1.5 1.5 0 0 0 7 11.5H3zM13 3.5H9A1.5 1.5 0 0 0 7.5 5v8A1.5 1.5 0 0 1 9 11.5h4z",
  close: "M4 4l8 8M12 4l-8 8",
  funnel: "M2.5 3.5h11L9.5 8.2v4.3l-3 1.5V8.2z",
  arrow: "M6 3.5h6.5V10M12.5 3.5 3.5 12.5",
};

const state = { view: null, thread: null, filter: { vendor: "all", layer: "all", status: "all", split: false } };
const index = {
  layers: new Map(),
  legend: new Map(),
  threads: new Map(),
  eras: new Map(),
  questions: new Map(),
  changes: new Map(),
  home: new Map(),
  haystack: new Map(),
  railItem: new Map(),
};
const terms = { bySlug: new Map(), byForm: new Map(), patterns: [] };
let catalog = null;
let headerHeight = 0;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children) if (child != null) node.append(child);
  return node;
}

function node(tag, value, className) {
  const out = document.createElement(tag);
  if (className) out.className = className;
  if (value != null) out.textContent = value;
  return out;
}

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

function mark(vendor) {
  return el("i", { class: `mark ${vendor}`, "aria-hidden": "true" });
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function ui(key) {
  return catalog.ui[key];
}

function statusBadge(status, extra) {
  return el("span", { class: `status-badge ${status} ${extra || ""}`.trim() }, [el("i", { class: "dot", "aria-hidden": "true" }), index.legend.get(status).label]);
}

function togglePressed(button, on) {
  button.classList.toggle("on", on);
  button.setAttribute("aria-pressed", String(on));
}

// ---------- Glossary terms inside prose ----------

function buildTerms() {
  const linkable = [];
  for (const entry of catalog.glossary) {
    terms.bySlug.set(slugify(entry.term), { ...entry, slug: slugify(entry.term) });
    if (entry.noLink) continue;
    linkable.push(entry);
    const lower = entry.term.toLowerCase();
    terms.byForm.set(lower, slugify(entry.term));
    if (/[A-Za-z]$/.test(entry.term)) terms.byForm.set(`${lower}s`, slugify(entry.term));
    if (/[sxh]$/.test(entry.term)) terms.byForm.set(`${lower}es`, slugify(entry.term));
  }
  const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = (term) => escape(term).replace(/ /g, "\\s+") + (/[A-Za-z]$/.test(term) ? "(?:e?s)?" : "");
  let look = ["\\b", "\\b"];
  try {
    new RegExp("(?<!a)b");
    look = ["(?<![A-Za-z0-9])", "(?![A-Za-z0-9])"];
  } catch (e) {}
  const groups = [
    [linkable.filter((entry) => entry.term === entry.term.toUpperCase()), "g"],
    [linkable.filter((entry) => entry.term !== entry.term.toUpperCase()), "gi"],
  ];
  for (const [group, flags] of groups) {
    if (!group.length) continue;
    const alternation = [...group].sort((a, b) => b.term.length - a.term.length).map((entry) => body(entry.term)).join("|");
    terms.patterns.push(new RegExp(`${look[0]}(?:${alternation})${look[1]}`, flags));
  }
}

// Splits prose into text and glossary buttons. Each term is linked once per scope.
function rich(value, scope) {
  const fragment = document.createDocumentFragment();
  const hits = [];
  for (const pattern of terms.patterns) {
    pattern.lastIndex = 0;
    for (let match = pattern.exec(value); match; match = pattern.exec(value)) {
      hits.push({ start: match.index, end: match.index + match[0].length, slug: terms.byForm.get(match[0].toLowerCase().replace(/\s+/g, " ")) });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  let end = 0;
  for (const hit of hits) {
    if (!hit.slug || hit.start < end) continue;
    end = hit.end;
    if (scope?.has(hit.slug)) continue;
    scope?.add(hit.slug);
    kept.push(hit);
  }
  let at = 0;
  for (const hit of kept) {
    if (hit.start > at) fragment.append(value.slice(at, hit.start));
    fragment.append(el("button", { type: "button", class: "term", "data-term": hit.slug }, [value.slice(hit.start, hit.end)]));
    at = hit.end;
  }
  if (at < value.length) fragment.append(value.slice(at));
  return fragment;
}

function prose(value, className, scope) {
  return el("p", { class: className }, [rich(value, scope)]);
}

function every(haystack, tokens) {
  return tokens.every((token) => haystack.includes(token));
}

// ---------- Filters ----------

function segmented(name, label, options) {
  const group = el("div", { class: "seg", role: "group", "aria-label": label });
  for (const option of options) {
    const button = el("button", {
      type: "button",
      class: "seg-btn",
      "data-filter": name,
      "data-value": option.value,
      "aria-pressed": option.value === "all" ? "true" : "false",
      onclick: () => setFilter(name, option.value),
    }, option.content || [option.label]);
    if (option.title) button.title = option.title;
    group.append(button);
  }
  return el("div", { class: "seg-group" }, [node("span", label, "seg-label"), group]);
}

function buildFilters() {
  const layerOptions = catalog.layers.map((layer) => ({ value: layer.id, title: layer.text, content: [icon(layer.id), layer.label] }));
  const vendorOptions = ["intel", "amd"].map((vendor) => ({ value: vendor, content: [mark(vendor), LABEL.vendors[vendor]] }));
  const statusOptions = catalog.legend.map((item) => ({ value: item.id, title: item.text, content: [el("i", { class: `dot ${item.id}`, "aria-hidden": "true" }), item.label] }));
  document.querySelector("#filter-body").append(
    segmented("layer", LABEL.layer, [{ value: "all", label: LABEL.all }, ...layerOptions]),
    segmented("vendor", LABEL.vendor, [{ value: "all", label: LABEL.all }, ...vendorOptions]),
    segmented("status", LABEL.status, [{ value: "all", label: LABEL.all }, ...statusOptions]),
    el("label", { class: "toggle" }, [
      el("input", { type: "checkbox", id: "split" }),
      el("span", { class: "toggle-track", "aria-hidden": "true" }),
      el("span", {}, [LABEL.split]),
    ]),
    el("div", { class: "filter-end" }, [
      node("span", "", "count"),
      el("button", { type: "button", class: "ghost", id: "clear", hidden: true, onclick: clearFilters }, [LABEL.clear]),
    ]),
  );
  document.querySelector(".filter-end .count").id = "count";
  document.querySelector("#split").addEventListener("change", (event) => {
    state.filter.split = event.target.checked;
    syncFilters();
    applyFilters();
  });
  const toggle = document.querySelector("#filter-toggle");
  toggle.append(icon("funnel"), node("span", LABEL.filter));
  toggle.addEventListener("click", () => {
    const open = document.body.dataset.filters !== "open";
    document.body.dataset.filters = open ? "open" : "";
    toggle.setAttribute("aria-expanded", String(open));
  });
}

function setFilter(name, value) {
  state.filter[name] = value;
  syncFilters();
  applyFilters();
}

function query() {
  return document.querySelector("#search").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function activeFilters() {
  const { vendor, layer, status, split } = state.filter;
  return [vendor, layer, status].filter((value) => value !== "all").length + (split ? 1 : 0) + (query().length ? 1 : 0);
}

function syncFilters() {
  for (const button of document.querySelectorAll("[data-filter]")) {
    button.setAttribute("aria-pressed", String(button.dataset.value === state.filter[button.dataset.filter]));
  }
  document.querySelector("#split").checked = state.filter.split;
  const active = activeFilters();
  document.querySelector("#clear").hidden = !active;
  const toggle = document.querySelector("#filter-toggle");
  toggle.classList.toggle("on", active > 0);
  toggle.querySelector("span").textContent = active ? `${LABEL.filter} ${active}` : LABEL.filter;
}

function clearFilters() {
  state.filter = { vendor: "all", layer: "all", status: "all", split: false };
  document.querySelector("#search").value = "";
  syncFilters();
  applyFilters();
}

function matches(chip, change, filter) {
  if (filter.layer !== "all" && change.kind !== filter.layer && !change.also?.includes(filter.layer)) return false;
  // A vendor filter keeps the entries that apply to both vendors.
  if (filter.vendor !== "all" && chip.vendor !== filter.vendor && chip.vendor !== "both") return false;
  if (filter.status !== "all" && change.status !== filter.status) return false;
  if (filter.split && !change.versus) return false;
  if (filter.q.length && !every(index.haystack.get(change.id), filter.q)) return false;
  return true;
}

function applyFilters() {
  if (!catalog) return;
  const filter = { ...state.filter, q: query() };
  const count = LABEL.count;
  let shown = 0;
  let shownChips = 0;
  let shownThread = 0;
  const visibleEras = new Set();
  for (const chip of catalog.chips) {
    let any = false;
    for (const change of chip.changes) {
      const ok = matches(chip, change, filter);
      const card = document.getElementById(change.id);
      card.hidden = !ok;
      if (card.parentElement.classList.contains("thread-item")) card.parentElement.hidden = !ok;
      if (!ok) continue;
      any = true;
      shown += 1;
      if (state.thread && change.threads.includes(state.thread)) shownThread += 1;
    }
    document.getElementById(chip.id).hidden = !any;
    index.railItem.get(chip.id).hidden = !any;
    if (any) {
      shownChips += 1;
      visibleEras.add(chip.era);
    }
  }
  for (const head of document.querySelectorAll("[data-era]")) head.hidden = !visibleEras.has(head.dataset.era);

  let termsShown = 0;
  for (const entry of document.querySelectorAll("#glossary .term-entry")) {
    entry.hidden = !every(entry.dataset.search, filter.q);
    if (!entry.hidden) termsShown += 1;
  }
  const sources = Object.keys(catalog.documents).length;
  let sourcesShown = 0;
  for (const source of document.querySelectorAll(".source")) {
    source.hidden = !every(source.dataset.search, filter.q);
    if (!source.hidden) sourcesShown += 1;
  }

  const total = index.changes.size;
  let message = [shown === total ? count.change(shown) : `${shown} of ${count.change(total)}`, count.generation(shownChips)];
  if (state.view === "glossary") message = [termsShown === catalog.glossary.length ? count.term(termsShown) : `${termsShown} of ${count.term(catalog.glossary.length)}`];
  if (state.view === "sources") message = [sourcesShown === sources ? count.source(sourcesShown) : `${sourcesShown} of ${count.source(sources)}`];
  document.querySelector("#count").textContent = message.join(" · ");

  document.querySelector("#empty-chronology").hidden = shownChips > 0;
  document.querySelector("#empty-threads").hidden = !state.thread || shownThread > 0;
  document.querySelector("#empty-glossary").hidden = termsShown > 0;
  document.querySelector("#empty-sources").hidden = sourcesShown > 0;
}

// ---------- Chronology ----------

function formatDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function haystackOf(chip, change) {
  const text = [
    chip.name, chip.line, chip.covers, chip.summary,
    change.title, change.brief, change.what, change.problem, change.how, change.benefit, change.cost, change.statusWhy,
    change.versus?.intel, change.versus?.amd,
    index.layers.get(change.kind).label, index.legend.get(change.status).label,
    ...(change.also || []).map((id) => index.layers.get(id).label),
    ...change.threads.map((id) => `${index.threads.get(id).label} ${index.threads.get(id).title}`),
  ];
  return text.filter(Boolean).join(" ").toLowerCase();
}

function renderHero() {
  const count = LABEL.count;
  const stats = [
    count.generation(catalog.chips.length),
    count.change(index.changes.size),
    count.thread(catalog.threads.length),
    count.term(catalog.glossary.length),
    count.source(Object.keys(catalog.documents).length),
  ];
  const cells = catalog.eras.map((era) => el("a", { class: "era", href: `#era-${era.id}` }, [
    node("span", era.years, "era-years"),
    node("span", era.label, "era-label"),
    node("span", count.generation(catalog.chips.filter((chip) => chip.era === era.id).length), "era-count"),
  ]));
  return el("header", { class: "hero" }, [
    el("div", { class: "hero-top" }, [node("p", ui("heroKicker"), "kicker"), node("p", `${LABEL.updated} ${formatDate(catalog.updated)}`, "updated")]),
    el("h1", {}, ["x86 ", el("em", {}, ["evolution"])]),
    prose(catalog.intro, "lede"),
    el("p", { class: "stats" }, stats.flatMap((item, at) => (at ? [node("span", "·", "sep"), node("span", item)] : [node("span", item)]))),
    el("section", { class: "eras", "aria-label": ui("eraLead") }, [node("p", ui("eraLead"), "caption"), el("div", { class: "era-grid" }, cells)]),
  ]);
}

// The three layers are always in view. The four notes share one panel so the first generation stays close.
function renderGuide() {
  const panel = el("div", { class: "guide-panel", id: "guide-panel", role: "tabpanel", "aria-label": ui("guideTitle"), tabindex: "0" });
  const tabs = el("div", { class: "guide-tabs", role: "tablist", "aria-label": ui("guideTitle") });
  const show = (at) => {
    panel.replaceChildren(prose(catalog.guide[at].text, "guide-text", new Set()));
    panel.setAttribute("aria-labelledby", `guide-tab-${at}`);
    for (const [position, tab] of [...tabs.children].entries()) {
      tab.setAttribute("aria-selected", String(position === at));
      tab.tabIndex = position === at ? 0 : -1;
    }
  };
  catalog.guide.forEach((item, at) => {
    tabs.append(el("button", { type: "button", class: "guide-tab", role: "tab", id: `guide-tab-${at}`, "aria-controls": "guide-panel", onclick: () => show(at) }, [
      node("span", String(at + 1).padStart(2, "0"), "guide-num"),
      item.title,
    ]));
  });
  tabs.addEventListener("keydown", (event) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = [...tabs.children].findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    const next = (at + step + tabs.children.length) % tabs.children.length;
    show(next);
    tabs.children[next].focus();
  });
  show(0);
  return el("section", { class: "guide" }, [
    node("h2", ui("guideTitle"), "section-title"),
    el("div", { class: "layer-grid" }, catalog.layers.map((layer) => el("div", { class: "layer-tile" }, [
      el("div", { class: "layer-tile-head" }, [icon(layer.id), node("b", layer.title)]),
      node("p", layer.question, "layer-question"),
      prose(layer.text, "layer-text", new Set()),
    ]))),
    tabs,
    panel,
  ]);
}

function renderEmpty(id, narrow) {
  return el("div", { class: "empty", id: `empty-${id}`, hidden: true }, [
    node("h2", ui("emptyTitle")),
    node("p", narrow ? ui("emptySearch") : ui("emptyText")),
    el("button", { type: "button", class: "ghost", onclick: clearFilters }, [LABEL.clear]),
  ]);
}

function renderBrief(chip) {
  const rows = catalog.layers.map((layer) => {
    const touches = (change) => change.kind === layer.id || change.also?.includes(layer.id);
    const changes = chip.changes.filter(touches);
    const row = el("div", { class: "brief-row" }, [
      el("div", { class: "brief-label" }, [el("b", {}, [icon(layer.id), layer.label]), node("span", layer.question, "brief-question")]),
    ]);
    if (changes.length) {
      const list = el("ul", { class: "brief-list" });
      for (const change of changes) list.append(el("li", {}, [el("i", { class: `dot ${change.status}`, "aria-hidden": "true" }), el("a", { href: `#${change.id}` }, [change.kind === layer.id ? change.brief : change.alsoBrief[layer.id]])]));
      row.append(list);
    } else {
      row.classList.add("absent");
      row.append(node("p", chip.absent?.[layer.id] || "", "brief-absent"));
    }
    return row;
  });
  return el("section", { class: "brief", "aria-label": ui("briefTitle") }, [
    el("div", { class: "brief-head" }, [node("h3", ui("briefTitle")), node("p", ui("briefLead"))]),
    el("div", { class: "brief-rows" }, rows),
  ]);
}

function question(id, value, scope) {
  return el("section", { class: `q q-${id}` }, [node("p", index.questions.get(id), "q-label"), prose(value, null, scope)]);
}

function citeButton(cite) {
  const doc = catalog.documents[cite.doc];
  const button = el("button", { type: "button", class: "cite" }, [
    icon("book"),
    el("span", { class: "cite-text" }, [el("b", {}, [doc.title]), node("span", ` ${cite.locator}`, "cite-locator")]),
  ]);
  button.addEventListener("click", () => openCite(cite.doc, cite.locator, button));
  return button;
}

function renderChange(chip, change) {
  const scope = new Set();
  const article = el("article", { class: `change ${change.status}`, id: change.id, tabindex: "-1" }, [
    el("div", { class: "change-head" }, [
      el("div", { class: "change-tags" }, [
        el("span", { class: "layer-tag" }, [icon(change.kind), index.layers.get(change.kind).label]),
        ...(change.also || []).map((id) => el("span", { class: "layer-tag extra" }, [icon(id), index.layers.get(id).label])),
      ]),
      statusBadge(change.status),
    ]),
    node("h4", change.title, "change-title"),
    el("div", { class: "change-body" }, [
      question("what", change.what, scope),
      el("div", { class: "q-pair" }, [question("problem", change.problem, scope), question("how", change.how, scope)]),
      el("div", { class: "q-pair" }, [question("benefit", change.benefit, scope), question("cost", change.cost, scope)]),
      question("status", change.statusWhy, scope),
    ]),
  ]);
  if (change.versus) {
    const side = (vendor) => el("div", { class: `versus-side ${vendor}` }, [el("h5", {}, [mark(vendor), LABEL.vendors[vendor]]), prose(change.versus[vendor], null, scope)]);
    article.append(el("section", { class: "versus" }, [node("p", ui("versusLabel"), "q-label"), el("div", { class: "versus-grid" }, [side("intel"), side("amd")])]));
  }
  if (change.diagram) article.append(drawDiagram(catalog.diagrams[change.diagram], change.diagram));
  article.append(el("footer", { class: "change-foot" }, [
    el("div", { class: "foot-row" }, [node("span", ui("threadsLabel"), "foot-label"), el("div", { class: "tag-list" }, change.threads.map((id) => el("a", { class: "thread-tag", href: `#threads/${id}` }, [index.threads.get(id).label])))]),
    el("div", { class: "foot-row" }, [node("span", ui("sourcesLabel"), "foot-label"), el("div", { class: "cite-list" }, change.cites.map(citeButton))]),
  ]));
  return article;
}

function renderChip(chip) {
  const scope = new Set();
  const section = el("section", { class: `chip ${chip.vendor}`, id: chip.id, tabindex: "-1" }, [
    el("header", { class: "chip-head" }, [
      el("p", { class: "chip-meta" }, [
        node("span", String(chip.year), "chip-year"),
        mark(chip.vendor),
        node("span", LABEL.vendors[chip.vendor], "chip-vendor"),
        node("span", index.eras.get(chip.era).label, "chip-era"),
      ]),
      node("h3", chip.name, "chip-name"),
      node("p", chip.line, "chip-line"),
      prose(chip.summary, "chip-summary", scope),
      el("p", { class: "chip-covers" }, [node("b", ui("coversLabel")), rich(chip.covers, scope)]),
    ]),
    renderBrief(chip),
  ]);
  for (const change of chip.changes) {
    // The comment marks the card's home. A thread view borrows the card and puts it back here.
    const home = document.createComment(change.id);
    section.append(home, renderChange(chip, change));
    index.home.set(change.id, home);
  }
  return section;
}

function buildChronology() {
  const view = el("section", { class: "view", id: "chronology" }, [
    renderHero(),
    renderGuide(),
    el("div", { class: "timeline-start" }, [node("p", ui("chronologyTitle"), "kicker"), prose(ui("chronologyLead"), "caption", new Set())]),
  ]);
  for (const era of catalog.eras) {
    view.append(el("header", { class: "era-head", id: `era-${era.id}`, "data-era": era.id, tabindex: "-1" }, [
      node("h2", era.label, "era-title"),
      node("p", era.years, "era-years"),
      prose(era.blurb, "era-blurb"),
    ]));
    for (const chip of catalog.chips.filter((item) => item.era === era.id)) view.append(renderChip(chip));
  }
  view.append(renderEmpty("chronology"), el("footer", { class: "site" }, [node("p", catalog.footer)]));
  return view;
}

function buildRail() {
  const inner = el("div", { class: "rail-inner" });
  for (const era of catalog.eras) {
    inner.append(el("a", { class: "rail-era", href: `#era-${era.id}`, "data-era": era.id }, [node("span", era.label), node("small", era.years)]));
    for (const chip of catalog.chips.filter((item) => item.era === era.id)) {
      const item = el("a", { class: `rail-item ${chip.vendor}`, href: `#${chip.id}`, "data-chip": chip.id }, [
        node("span", String(chip.year), "rail-year"),
        mark(chip.vendor),
        node("span", chip.name, "rail-name"),
      ]);
      index.railItem.set(chip.id, item);
      inner.append(item);
    }
  }
  rail.append(inner);
}

// ---------- Threads ----------

function buildThreads() {
  const grid = el("div", { class: "thread-grid" });
  for (const thread of catalog.threads) {
    const path = [];
    let total = 0;
    for (const chip of catalog.chips) {
      const hits = chip.changes.filter((change) => change.threads.includes(thread.id)).length;
      total += hits;
      if (hits) path.push(chip);
    }
    grid.append(el("a", { class: "thread-card", href: `#threads/${thread.id}`, "data-thread": thread.id, id: `thread-${thread.id}` }, [
      node("p", LABEL.count.change(total), "thread-count"),
      node("h2", thread.title, "thread-title"),
      node("p", thread.blurb, "thread-blurb"),
      el("p", { class: "thread-path" }, path.map((chip) => node("span", chip.name, `path-chip ${chip.vendor}`))),
    ]));
  }
  return el("section", { class: "view", id: "threads", hidden: true }, [
    el("header", { class: "view-head" }, [
      node("p", LABEL.count.thread(catalog.threads.length), "kicker"),
      node("h1", ui("threadsTitle")),
      prose(ui("threadLead"), "lede"),
      prose(ui("threadPick"), "caption"),
    ]),
    grid,
    el("section", { class: "thread-read", id: "thread-read", hidden: true, tabindex: "-1" }, [
      el("a", { class: "back", href: "#threads" }, [LABEL.allThreads]),
      node("h2", "", "thread-heading"),
      prose("", "thread-blurb"),
      el("div", { class: "thread-list" }),
    ]),
    renderEmpty("threads"),
  ]);
}

function setThread(id) {
  const read = document.querySelector("#thread-read");
  const list = read.querySelector(".thread-list");
  if (!index.threads.has(id)) id = null;
  if (state.thread === id) return;
  for (const [changeId, home] of index.home) home.after(document.getElementById(changeId));
  state.thread = id;
  for (const card of document.querySelectorAll(".thread-card")) {
    const on = card.dataset.thread === id;
    card.classList.toggle("on", on);
    if (on) card.setAttribute("aria-current", "true"); else card.removeAttribute("aria-current");
  }
  read.hidden = !id;
  list.replaceChildren();
  if (!id) return;
  const thread = index.threads.get(id);
  read.querySelector(".thread-heading").textContent = thread.title;
  read.querySelector(".thread-blurb").textContent = thread.blurb;
  for (const chip of catalog.chips) {
    for (const change of chip.changes) {
      if (!change.threads.includes(id)) continue;
      list.append(el("div", { class: "thread-item" }, [
        el("h3", { class: "ctx" }, [node("span", String(chip.year), "ctx-year"), mark(chip.vendor), el("a", { href: `#${chip.id}` }, [chip.name])]),
        document.getElementById(change.id),
      ]));
    }
  }
}

// ---------- Glossary ----------

function termEntry(entry, prefix) {
  return el("div", { class: "term-entry", id: `${prefix}${entry.slug}`, "data-search": `${entry.term} ${entry.text}`.toLowerCase(), tabindex: "-1" }, [
    node("dt", entry.term),
    el("dd", {}, [rich(entry.text, new Set())]),
  ]);
}

function buildGlossary() {
  const columns = el("div", { class: "term-columns" });
  const letters = el("nav", { class: "letters", "aria-label": ui("glossaryTitle") });
  const byLetter = new Map();
  for (const entry of terms.bySlug.values()) {
    const letter = entry.term[0].toUpperCase();
    if (!byLetter.has(letter)) byLetter.set(letter, []);
    byLetter.get(letter).push(entry);
  }
  for (const [letter, entries] of byLetter) {
    letters.append(el("a", { href: `#letter-${letter}` }, [letter]));
    const group = el("section", { class: "letter-group", id: `letter-${letter}` }, [node("h2", letter, "letter")]);
    const list = el("dl", { class: "term-list" });
    for (const entry of entries) list.append(termEntry(entry, "term-"));
    group.append(list);
    columns.append(group);
  }
  return el("section", { class: "view", id: "glossary", hidden: true }, [
    el("header", { class: "view-head" }, [
      node("p", LABEL.count.term(catalog.glossary.length), "kicker"),
      node("h1", ui("glossaryTitle")),
      prose(ui("glossaryLead"), "lede"),
    ]),
    letters,
    columns,
    renderEmpty("glossary", true),
  ]);
}

function buildTermDialog() {
  const dialog = document.querySelector("#terms");
  const list = el("dl", { class: "term-list" });
  for (const entry of terms.bySlug.values()) list.append(termEntry(entry, "dialog-"));
  const filter = el("input", { type: "search", placeholder: LABEL.termFilter, autocomplete: "off", "aria-label": LABEL.termFilter });
  filter.addEventListener("input", () => {
    const tokens = filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const entry of list.children) entry.hidden = !every(entry.dataset.search, tokens);
  });
  dialog.append(
    el("div", { class: "dialog-head" }, [
      el("div", {}, [node("p", ui("glossaryTitle"), "kicker"), node("h2", ui("glossaryLead"), "dialog-title")]),
      el("button", { type: "button", class: "icon-button", "aria-label": LABEL.close, onclick: () => dialog.close() }, [icon("close")]),
    ]),
    filter,
    el("div", { class: "dialog-body" }, [list]),
  );
}

function openTerm(slug) {
  const dialog = document.querySelector("#terms");
  const entry = document.getElementById(`dialog-${slug}`);
  if (!entry) return;
  const filter = dialog.querySelector("input");
  if (!dialog.open || entry.hidden) {
    filter.value = "";
    filter.dispatchEvent(new Event("input"));
  }
  if (!dialog.open) dialog.showModal();
  for (const peer of dialog.querySelectorAll(".term-entry.on")) peer.classList.remove("on");
  entry.classList.add("on");
  const body = dialog.querySelector(".dialog-body");
  body.scrollTop += entry.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 3;
}

function initTooltip() {
  if (!window.matchMedia("(hover: hover)").matches) return;
  const tip = document.querySelector("#tip");
  const show = (term) => {
    const entry = terms.bySlug.get(term.dataset.term);
    if (!entry) return;
    tip.dataset.term = entry.term;
    tip.textContent = entry.text;
    tip.hidden = false;
    const rect = term.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - tip.offsetWidth / 2, window.innerWidth - tip.offsetWidth - 8));
    const above = rect.top - tip.offsetHeight - 10;
    tip.style.left = `${left}px`;
    tip.style.top = `${above >= headerHeight + 8 ? above : rect.bottom + 10}px`;
  };
  const hide = () => { tip.hidden = true; };
  document.addEventListener("pointerover", (event) => {
    const term = event.target.closest?.(".term");
    if (term && !term.contains(event.relatedTarget)) show(term);
  });
  document.addEventListener("pointerout", (event) => {
    if (event.target.closest?.(".term") && !event.target.closest(".term").contains(event.relatedTarget)) hide();
  });
  document.addEventListener("focusin", (event) => {
    const term = event.target.closest?.(".term");
    if (term?.matches(":focus-visible")) show(term);
  });
  document.addEventListener("focusout", (event) => { if (event.target.closest?.(".term")) hide(); });
  window.addEventListener("scroll", hide, { passive: true });
}

// ---------- Sources ----------

function buildSources() {
  const docs = Object.entries(catalog.documents).map(([id, doc]) => ({ id, ...doc }));
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // Intel first, then each publisher's documents in order of publication.
  const year = (doc) => Number((doc.date.match(/\d{4}/) || [9999])[0]) * 100 + months.findIndex((month) => doc.date.includes(month)) + 1;
  docs.sort((a, b) => Number(a.publisher !== "Intel") - Number(b.publisher !== "Intel") || year(a) - year(b));
  const list = el("div", { class: "source-list" });
  for (const doc of docs) {
    const cites = catalog.chips.flatMap((chip) => chip.changes.filter((change) => change.cites.some((cite) => cite.doc === doc.id)).map((change) => ({ chip, change })));
    const officialIsPdf = /\.pdf(?:$|\?)/i.test(doc.official);
    const officialLabel = doc.pdf ? (officialIsPdf ? ui("readerPublisherPdf") : ui("readerPublisherPage")) : ui("readerDocument");
    const actions = el("div", { class: "source-actions" });
    if (doc.pdf) {
      const open = el("button", { type: "button", class: "action primary" }, [icon("book"), ui("readerPdf")]);
      open.addEventListener("click", () => openCite(doc.id, null, open));
      actions.append(open);
    }
    actions.append(el("a", { class: "action", href: doc.official, target: "_blank", rel: "noreferrer" }, [officialLabel, icon("arrow")]));
    list.append(el("article", { class: "source", id: `doc-${doc.id}`, "data-search": `${doc.title} ${doc.publisher} ${doc.date} ${doc.note}`.toLowerCase() }, [
      node("h2", doc.title),
      node("p", `${doc.publisher} · ${doc.date}`, "source-meta"),
      node("p", doc.note, "source-note"),
      actions,
      el("div", { class: "cited" }, [
        node("p", `${ui("citedBy")} ${LABEL.count.change(cites.length)}`, "q-label"),
        el("ul", {}, cites.map(({ chip, change }) => el("li", {}, [el("a", { href: `#${change.id}` }, [node("b", chip.name), ` ${change.title}`])]))),
      ]),
    ]));
  }
  return el("section", { class: "view", id: "sources", hidden: true }, [
    el("header", { class: "view-head" }, [
      node("p", LABEL.count.source(docs.length), "kicker"),
      node("h1", ui("sourcesTitle")),
      prose(ui("sourcesLead"), "lede"),
    ]),
    list,
    renderEmpty("sources", true),
  ]);
}

// ---------- Navigation ----------

function buildViews() {
  const nav = document.querySelector("#views");
  for (const [id, title] of LABEL.views) {
    nav.append(el("a", { href: `#${id}`, "data-view": id }, [title ? ui(title) : LABEL.chronology]));
  }
}

function setView(view) {
  if (!LABEL.views.some(([id]) => id === view)) view = "chronology";
  if (view !== "threads") setThread(null);
  state.view = view;
  document.body.dataset.view = view;
  for (const section of stage.querySelectorAll(":scope > .view")) section.hidden = section.id !== view;
  for (const tab of document.querySelectorAll("#views a")) {
    if (tab.dataset.view === view) tab.setAttribute("aria-current", "page"); else tab.removeAttribute("aria-current");
  }
  applyFilters();
}

function flash(target) {
  if (!target.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  target.animate(
    [{ boxShadow: "0 0 0 6px color-mix(in srgb, var(--ink) 40%, transparent)" }, { boxShadow: "0 0 0 6px transparent" }],
    { duration: 1600, easing: "ease-out" },
  );
}

function scrollToNode(target) {
  const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerHeight - 20);
  const smooth = Math.abs(top - window.scrollY) < window.innerHeight * 2.5 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
  target.focus({ preventScroll: true });
  flash(target);
}

function route() {
  const raw = decodeURIComponent(location.hash.slice(1));
  const isView = (id) => LABEL.views.some(([view]) => view === id);
  if (!raw) {
    setView("chronology");
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const [first, arg] = raw.split("/");
  if (isView(first)) {
    let target = null;
    if (first === "threads") {
      setThread(arg || null);
      target = index.threads.has(arg) ? document.querySelector("#thread-read") : null;
    }
    if (first === "glossary" && arg) {
      target = document.getElementById(`term-${arg}`);
      if (target?.hidden) clearFilters();
    }
    if (first === "chronology" && arg) target = document.getElementById(arg);
    setView(first);
    if (target) scrollToNode(target); else window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const target = document.getElementById(first);
  if (!target) return;
  // A card borrowed by a thread view lives in that view. Any other target returns to its own view.
  setView(target.closest(".view")?.id || "chronology");
  scrollToNode(target);
}

function spy() {
  const visible = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id); else visible.delete(entry.target.id);
    }
    let current = null;
    for (const chip of catalog.chips) if (visible.has(chip.id)) current = chip.id;
    for (const [chipId, item] of index.railItem) {
      const on = chipId === current;
      item.classList.toggle("active", on);
      if (on) item.setAttribute("aria-current", "true"); else item.removeAttribute("aria-current");
    }
    const active = current && index.railItem.get(current);
    if (active && window.matchMedia("(min-width: 1100px)").matches) {
      const box = rail.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom) rail.scrollTop += rect.top - box.top - box.height / 3;
    }
  }, { rootMargin: `-${headerHeight + 70}px 0px -55% 0px` });
  for (const chip of catalog.chips) observer.observe(document.getElementById(chip.id));
}

// ---------- Reader ----------

const frames = new Map();
const frameOrder = [];
const localPdf = new Map();
let citeToken = 0;
const drawerMedia = window.matchMedia("(max-width: 1359px)");

function buildReader() {
  reader.append(
    el("div", { class: "reader-idle" }, [
      node("p", ui("readerKicker"), "kicker"),
      node("h2", ui("readerIdleTitle"), "reader-title"),
      node("p", ui("readerIdleNote"), "reader-note"),
      node("h3", ui("statusLead"), "reader-sub"),
      el("ul", { class: "legend" }, catalog.legend.map((item) => {
        const button = el("button", { type: "button", class: `status-badge legend-btn ${item.id}`, "data-filter": "status", "data-value": item.id }, [el("i", { class: "dot", "aria-hidden": "true" }), item.label]);
        button.addEventListener("click", () => setFilter("status", state.filter.status === item.id ? "all" : item.id));
        return el("li", {}, [button, node("span", item.text, "legend-text")]);
      })),
    ]),
    el("div", { class: "reader-doc", hidden: true }, [
      el("div", { class: "reader-bar" }, [
        el("div", {}, [node("p", "", "kicker reader-kicker"), node("h2", "", "reader-title")]),
        el("div", { class: "reader-bar-actions" }, [
          el("button", { type: "button", class: "ghost reader-back", onclick: showIdle }, [LABEL.legend]),
          el("button", { type: "button", class: "icon-button reader-close", "aria-label": LABEL.close, onclick: closeDrawer }, [icon("close")]),
        ]),
      ]),
      node("blockquote", "", "locator"),
      el("div", { class: "reader-actions" }, [
        el("a", { class: "action primary reader-pdf", target: "_blank", rel: "noreferrer", hidden: true }),
        el("a", { class: "action reader-official", target: "_blank", rel: "noreferrer" }),
      ]),
      node("p", "", "wait"),
      el("div", { class: "frame" }),
    ]),
  );
}

async function pdfUrl(id, doc) {
  if (!doc.pdf) return null;
  if (localPdf.has(id)) return localPdf.get(id);
  const local = `pdf/${id}.pdf`;
  let url = doc.pdf;
  try {
    const res = await fetch(local, { method: "HEAD" });
    if (res.ok && res.headers.get("content-type")?.includes("pdf")) url = local;
  } catch (e) {}
  localPdf.set(id, url);
  return url;
}

function showIdle() {
  reader.querySelector(".reader-idle").hidden = false;
  reader.querySelector(".reader-doc").hidden = true;
  for (const cite of document.querySelectorAll(".cite.on")) cite.classList.remove("on");
}

function openDrawer() {
  if (!drawerMedia.matches) return;
  reader.classList.add("open");
  document.querySelector("#scrim").hidden = false;
}

function closeDrawer() {
  reader.classList.remove("open");
  document.querySelector("#scrim").hidden = true;
}

async function openCite(docId, locator, trigger) {
  const token = ++citeToken;
  const doc = catalog.documents[docId];
  const box = reader.querySelector(".reader-doc");
  for (const cite of document.querySelectorAll(".cite.on")) cite.classList.remove("on");
  trigger?.classList.add("on");
  reader.querySelector(".reader-idle").hidden = true;
  box.hidden = false;
  box.querySelector(".reader-kicker").textContent = `${doc.publisher} · ${doc.date}`;
  box.querySelector(".reader-title").textContent = doc.title;
  const place = box.querySelector(".locator");
  place.hidden = !locator;
  place.textContent = locator || "";
  const officialIsPdf = /\.pdf(?:$|\?)/i.test(doc.official);
  const pdfLink = box.querySelector(".reader-pdf");
  const official = box.querySelector(".reader-official");
  pdfLink.hidden = !doc.pdf;
  official.hidden = Boolean(doc.pdf) && doc.official === doc.pdf;
  official.href = doc.official;
  official.replaceChildren(!doc.pdf ? ui("readerDocument") : officialIsPdf ? ui("readerPublisherPdf") : ui("readerPublisherPage"), icon("arrow"));
  const wait = box.querySelector(".wait");
  wait.hidden = !doc.pdf;
  wait.textContent = ui("readerWait");
  openDrawer();
  const url = await pdfUrl(docId, doc);
  if (token !== citeToken) return;
  if (url) {
    pdfLink.href = url;
    pdfLink.replaceChildren(icon("book"), ui("readerOpenPdf"));
  }
  mountPdf(doc, url);
}

function mountPdf(doc, url) {
  const box = reader.querySelector(".reader-doc");
  const wait = box.querySelector(".wait");
  const host = box.querySelector(".frame");
  if (!url) {
    wait.hidden = false;
    wait.textContent = ui("readerWeb");
    for (const frame of frames.values()) frame.classList.add("hidden-frame");
    return;
  }
  const src = `${url}#navpanes=0&toolbar=1`;
  let frame = frames.get(url);
  if (!frame) {
    frame = document.createElement("iframe");
    frame.title = doc.title;
    frame.addEventListener("load", () => { wait.hidden = true; });
    frames.set(url, frame);
    host.append(frame);
  }
  const existing = frameOrder.indexOf(url);
  if (existing >= 0) frameOrder.splice(existing, 1);
  frameOrder.push(url);
  while (frameOrder.length > 2) {
    const old = frameOrder.shift();
    frames.get(old)?.remove();
    frames.delete(old);
  }
  for (const [key, node] of frames) node.classList.toggle("hidden-frame", key !== url);
  if (frame.dataset.src !== src) {
    wait.hidden = false;
    wait.textContent = ui("readerWait");
    frame.dataset.src = src;
    frame.src = src;
  } else {
    wait.hidden = true;
  }
}

// ---------- Diagrams ----------

function drawDiagram(diagram, id) {
  const host = el("section", { class: "diagram" }, [node("h5", diagram.title), node("p", diagram.blurb, "diagram-blurb")]);
  if (id === "segments") host.append(segmentWidget());
  if (id === "registers") host.append(registerWidget(diagram));
  if (id === "pins8086") host.append(choiceList(diagram.groups, "pin", "pin-list"));
  if (id === "widths") host.append(choiceList(diagram.rows, "lane", "lane-list"));
  if (id === "modes") host.append(choiceList(diagram.nodes, "mode", "mode-grid"));
  if (id === "simd") host.append(simdWidget(diagram));
  if (id === "pipelines") host.append(pipelineWidget(diagram));
  if (id === "splitfork") host.append(forkWidget(diagram));
  return host;
}

function chooser(wrap, note, selector) {
  return (button, text) => {
    for (const peer of wrap.querySelectorAll(selector)) togglePressed(peer, peer === button);
    note.textContent = text;
  };
}

function choiceList(items, className, wrapClass) {
  const wrap = el("div", {});
  const note = node("p", LABEL.pick, "widget-note");
  const row = el("div", { class: wrapClass });
  const select = chooser(wrap, note, "button");
  for (const item of items) {
    const button = el("button", { type: "button", class: className, "aria-pressed": "false" }, [item.name]);
    button.addEventListener("click", () => select(button, item.text));
    row.append(button);
  }
  wrap.append(row, note);
  return wrap;
}

function segmentWidget() {
  const wrap = el("div", {});
  const seg = numberInput("Segment", 0x1234);
  const off = numberInput("Offset", 0x0010);
  const out = node("p", "", "address");
  const alias = node("p", "", "alias");
  const hex = (value, width) => value.toString(16).toUpperCase().padStart(width, "0");
  const update = () => {
    const segment = clamp(seg.input.value);
    const offset = clamp(off.input.value);
    const sum = segment * 16 + offset;
    const physical = sum & 0xfffff;
    out.textContent = `${hex(segment, 4)}0 + ${hex(offset, 4)} = ${hex(physical, 5)}h${sum !== physical ? " (wrapped to 20 bits)" : ""}`;
    const alts = [];
    if (offset >= 16 && segment < 0xffff) alts.push([segment + 1, offset - 16]);
    if (segment > 0 && offset <= 0xffff - 16) alts.push([segment - 1, offset + 16]);
    alias.textContent = alts.length
      ? `Same address as ${alts.map(([s, o]) => `${hex(s, 4)}:${hex(o, 4)}`).join(" and ")}. Different pairs, one physical byte.`
      : "Move the offset by at least 16 to see a second segment:offset pair for the same byte.";
  };
  seg.input.addEventListener("input", update);
  off.input.addEventListener("input", update);
  update();
  wrap.append(el("div", { class: "controls" }, [seg.label, off.label]), out, alias);
  return wrap;
}

function numberInput(name, value) {
  const input = el("input", { type: "number", min: "0", max: "65535", value: String(value) });
  return { label: el("label", {}, [name, input]), input };
}

function clamp(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(0xffff, Math.trunc(number)));
}

function registerWidget(diagram) {
  const wrap = el("div", {});
  const grid = el("div", { class: "reg-grid" });
  const note = node("p", LABEL.pick, "widget-note");
  const buttons = [];
  for (const column of diagram.columns) {
    const col = el("div", { class: "reg-col" }, [node("h6", column.era)]);
    for (const reg of column.regs) {
      const button = el("button", { type: "button", class: "reg", "aria-pressed": "false" }, [reg.name]);
      // One register name continues across eras, so every button on that line lights together.
      button.addEventListener("click", () => {
        for (const peer of buttons) togglePressed(peer, peer.dataset.line === reg.line);
        note.textContent = reg.text;
      });
      button.dataset.line = reg.line;
      buttons.push(button);
      col.append(button);
    }
    grid.append(col);
  }
  wrap.append(grid, note);
  return wrap;
}

function barWidget(rows, describe, className, tint) {
  const wrap = el("div", {});
  const note = node("p", LABEL.pick, "widget-note");
  const select = chooser(wrap, note, "button");
  for (const row of rows) {
    const button = el("button", { type: "button", class: className, "aria-pressed": "false" });
    const bar = document.createElement("i");
    if (tint(row)) bar.className = tint(row);
    bar.style.width = describe(row).width;
    button.append(document.createTextNode(describe(row).label), bar);
    button.addEventListener("click", () => select(button, row.text));
    wrap.append(button);
  }
  wrap.append(note);
  return wrap;
}

function simdWidget(diagram) {
  const max = Math.max(...diagram.lanes.map((lane) => lane.bits));
  return barWidget(diagram.lanes, (lane) => ({ label: `${lane.year} ${lane.name} · ${lane.bits}-bit`, width: `${Math.max(8, (lane.bits / max) * 100)}%` }), "lane", (lane) => lane.age);
}

function pipelineWidget(diagram) {
  const max = Math.max(...diagram.rows.filter((row) => row.stages).map((row) => row.stages));
  return barWidget(diagram.rows, (row) => ({ label: row.stages ? `${row.name} · ${row.stages}` : row.name, width: row.stages ? `${(row.stages / max) * 100}%` : "40%" }), "pipe", (row) => (row.stages ? "" : "faded"));
}

function forkWidget(diagram) {
  const wrap = el("div", { class: "fork" });
  for (const row of diagram.rows) {
    wrap.append(el("a", { class: "fork-row", href: `#${row.change}` }, [
      node("b", row.topic),
      el("span", { class: "fork-side" }, [mark("intel"), row.intel]),
      el("span", { class: "fork-side" }, [mark("amd"), row.amd]),
    ]));
  }
  return wrap;
}

// ---------- Theme, keys, and layout ----------

function initTheme() {
  const button = document.querySelector("#theme");
  const sync = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    button.replaceChildren(icon(dark ? "sun" : "moon"));
    button.setAttribute("aria-label", dark ? LABEL.theme.light : LABEL.theme.dark);
    button.title = button.getAttribute("aria-label");
  };
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("x86-theme", next); } catch (e) {}
    sync();
  });
  sync();
}

function initKeys() {
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.closest("input, textarea, select") || target.isContentEditable);
    if (event.key === "/" && !typing && !document.querySelector("#terms").open) {
      event.preventDefault();
      document.querySelector("#search").focus();
      return;
    }
    if (event.key === "Escape" && typing && target.id === "search" && target.value) {
      target.value = "";
      syncFilters();
      applyFilters();
    } else if (event.key === "Escape" && !typing && !document.querySelector("#terms").open && reader.classList.contains("open")) closeDrawer();
  });
  document.addEventListener("click", (event) => {
    const term = event.target.closest?.(".term");
    if (term) openTerm(term.dataset.term);
  });
  document.querySelector("#scrim").addEventListener("click", closeDrawer);
  const search = document.querySelector("#search");
  search.addEventListener("input", () => { syncFilters(); applyFilters(); });
}

// The search box and the generation rail sit beside the reading column on wide screens
// and move above it on narrow ones.
function placeParts() {
  const search = document.querySelector(".search");
  const bar = document.querySelector("#top .bar");
  const toolbar = document.querySelector("#toolbar");
  const wide = window.matchMedia("(min-width: 760px)").matches;
  // Only move a part when it is in the wrong place, so a resize never disturbs a focused search box.
  if (wide && search.parentElement !== bar) bar.querySelector("#views").after(search);
  if (!wide && search.parentElement !== toolbar) toolbar.prepend(search);
  const home = window.matchMedia("(min-width: 1100px)").matches ? document.querySelector(".layout") : document.querySelector(".hero");
  if (rail.parentElement !== home) {
    if (home.classList.contains("layout")) home.prepend(rail);
    else home.after(rail);
  }
}

function measureHeader() {
  const bar = document.querySelector("#top").getBoundingClientRect().height;
  const tools = window.matchMedia("(min-width: 1100px)").matches ? document.querySelector("#toolbar").getBoundingClientRect().height : 0;
  document.documentElement.style.setProperty("--bar-h", `${bar}px`);
  document.documentElement.style.setProperty("--tools-h", `${tools}px`);
  headerHeight = bar + tools;
}

function initLayout() {
  document.querySelector(".search").prepend(icon("search"));
  placeParts();
  measureHeader();
  new ResizeObserver(measureHeader).observe(document.querySelector("#top"));
  new ResizeObserver(measureHeader).observe(document.querySelector("#toolbar"));
  let frame = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { placeParts(); measureHeader(); });
  });
  window.matchMedia("(min-width: 1360px)").addEventListener("change", closeDrawer);
  window.addEventListener("hashchange", route);
}

// On first load the browser also scrolls to the fragment by itself, with no allowance for the
// sticky header. Route again after that scroll has happened.
function settleFragment() {
  const again = () => { if (location.hash) route(); };
  if (document.readyState === "complete") again();
  else window.addEventListener("load", again, { once: true });
  requestAnimationFrame(() => requestAnimationFrame(again));
  setTimeout(again, 200);
}

async function main() {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  initTheme();
  try {
    const response = await fetch("data/catalog.json");
    if (!response.ok) throw new Error(String(response.status));
    catalog = await response.json();
  } catch {
    // This is the one message that cannot come from the catalog, because the catalog is what failed.
    stage.replaceChildren(node("p", "The catalog did not load. Start the page with node scripts/serve.mjs and open http://127.0.0.1:4174.", "lede"));
    return;
  }
  for (const layer of catalog.layers) index.layers.set(layer.id, layer);
  for (const item of catalog.legend) index.legend.set(item.id, item);
  for (const thread of catalog.threads) index.threads.set(thread.id, thread);
  for (const era of catalog.eras) index.eras.set(era.id, era);
  for (const item of catalog.questions) index.questions.set(item.id, item.label);
  for (const chip of catalog.chips) {
    for (const change of chip.changes) {
      index.changes.set(change.id, change);
      index.haystack.set(change.id, haystackOf(chip, change));
    }
  }
  buildTerms();
  buildViews();
  buildFilters();
  buildRail();
  stage.replaceChildren(buildChronology(), buildThreads(), buildGlossary(), buildSources());
  buildReader();
  buildTermDialog();
  initKeys();
  initLayout();
  initTooltip();
  syncFilters();
  applyFilters();
  spy();
  route();
  settleFragment();
}

main();
