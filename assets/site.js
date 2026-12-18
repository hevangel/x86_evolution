const stage = document.querySelector("#stage");
const rail = document.querySelector("#rail");
const reader = document.querySelector("#reader");
const frameHost = document.querySelector("#reader-frame");
const ageLabel = {
  enduring: "Enduring",
  mixed: "Mixed",
  retired: "Retired",
  niche: "Niche",
  current: "Current",
};
const kindLabel = { pin: "Pins", instruction: "Instruction", feature: "Feature" };

const frames = new Map();
const frameOrder = [];
const localPdf = new Map();
let catalog = null;
let activeCite = null;
let citeToken = 0;

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function text(tag, value, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}

function initTheme() {
  const button = document.querySelector("#theme");
  const sync = () => {
    button.textContent = document.documentElement.dataset.theme === "dark" ? "Light mode" : "Dark mode";
  };
  sync();
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("x86-theme", next);
    sync();
  });
}

function filters() {
  return {
    vendor: document.querySelector("#vendor").value,
    kind: document.querySelector("#kind").value,
    age: document.querySelector("#age").value,
    split: document.querySelector("#split").checked,
    q: document.querySelector("#search").value.trim().toLowerCase(),
  };
}

function matches(chip, change, filter) {
  if (filter.vendor !== "all" && chip.vendor !== filter.vendor) return false;
  if (filter.kind !== "all" && change.kind !== filter.kind) return false;
  if (filter.age !== "all" && change.age !== filter.age) return false;
  if (filter.split && !change.versus) return false;
  if (!filter.q) return true;
  const hay = [chip.name, chip.covers, change.title, change.what, change.why, change.ageWhy, change.versus?.intel, change.versus?.amd]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(filter.q);
}

function applyFilters() {
  const filter = filters();
  let shown = 0;
  for (const chip of catalog.chips) {
    const section = document.getElementById(chip.id);
    let any = false;
    for (const change of chip.changes) {
      const article = document.getElementById(change.id);
      const ok = matches(chip, change, filter);
      article.hidden = !ok;
      if (ok) any = true;
    }
    section.hidden = !any;
    document.querySelector(`#rail [data-chip="${chip.id}"]`).hidden = !any;
    if (any) shown += chip.changes.filter((change) => !document.getElementById(change.id).hidden).length;
  }
  document.querySelector("#shown").textContent = `${shown} changes shown`;
}

function render() {
  stage.replaceChildren();
  rail.replaceChildren();
  stage.append(
    text("p", catalog.intro, "lede"),
    h("ul", { class: "legend" }, catalog.legend.map((item) => text("li", `${item.label}: ${item.text}`))),
    text("p", "", "count"),
  );
  document.querySelector(".count").id = "shown";

  for (const chip of catalog.chips) {
    const button = h("button", { type: "button", class: chip.vendor, "data-chip": chip.id, onclick: () => jump(chip.id) }, [
      text("small", String(chip.year)),
      h("span", {}, []),
    ]);
    button.lastChild.append(h("i", { class: "dot" }), document.createTextNode(chip.name));
    rail.append(button);

    const section = h("section", { class: "chip", id: chip.id }, [
      text("p", `${chip.year} · ${chip.vendor === "intel" ? "Intel" : "AMD"} · ${chip.line}`, "chip-meta"),
      text("h2", chip.name),
      text("p", chip.summary, "summary"),
      text("p", `Also in this generation: ${chip.covers}`, "covers"),
    ]);
    for (const change of chip.changes) section.append(renderChange(chip, change));
    stage.append(section);
  }
  stage.append(text("footer", catalog.footer, "site"));
  applyFilters();
  spy();
  const hash = location.hash.slice(1);
  if (hash) jump(hash, false);
}

function renderChange(chip, change) {
  const article = h("article", { class: "change", id: change.id }, [
    h("div", { class: "pills" }, [
      text("span", kindLabel[change.kind], "pill kind"),
      text("span", ageLabel[change.age], `pill ${change.age}`),
    ]),
    text("h3", change.title),
    paragraph("What changed", change.what),
    paragraph("Why", change.why),
    paragraph("How it aged", change.ageWhy),
  ]);
  if (change.versus) {
    article.append(h("div", { class: "versus" }, [
      h("div", { class: "intel" }, [text("h4", "Intel"), text("p", change.versus.intel)]),
      h("div", { class: "amd" }, [text("h4", "AMD"), text("p", change.versus.amd)]),
    ]));
  }
  if (change.diagram) article.append(drawDiagram(catalog.diagrams[change.diagram], change.diagram));
  const cites = h("div", { class: "cites" });
  for (const cite of change.cites) {
    const doc = catalog.documents[cite.doc];
    const button = h("button", { type: "button", class: "cite", onclick: () => openCite(cite, button) }, [
      text("b", doc.title),
      text("small", cite.locator),
    ]);
    cites.append(button);
  }
  article.append(cites);
  return article;
}

function paragraph(label, value) {
  const node = document.createElement("p");
  node.append(text("strong", label), document.createTextNode(` ${value}`));
  return node;
}

function jump(id, update = true) {
  const node = document.getElementById(id);
  if (!node) return;
  node.scrollIntoView({ block: "start" });
  if (update) history.replaceState(null, "", `#${id}`);
}

function spy() {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const button of rail.querySelectorAll("button")) {
        button.classList.toggle("active", button.dataset.chip === entry.target.id);
      }
    }
  }, { rootMargin: "-20% 0px -70% 0px" });
  for (const section of stage.querySelectorAll(".chip")) observer.observe(section);
}

async function pdfUrl(id, doc) {
  if (!doc.pdf) return null;
  if (localPdf.has(id)) return localPdf.get(id);
  const local = `pdf/${id}.pdf`;
  try {
    const res = await fetch(local, { method: "HEAD" });
    const url = res.ok && res.headers.get("content-type")?.includes("pdf") ? local : doc.pdf;
    localPdf.set(id, url);
    return url;
  } catch {
    localPdf.set(id, doc.pdf);
    return doc.pdf;
  }
}

async function openCite(cite, button) {
  const token = ++citeToken;
  const doc = catalog.documents[cite.doc];
  activeCite = cite;
  for (const node of document.querySelectorAll(".cite")) node.classList.remove("active");
  button.classList.add("active");
  document.querySelector("#reader-kicker").textContent = `${doc.publisher} · ${doc.date}`;
  document.querySelector("#reader-title").textContent = doc.title;
  const note = document.querySelector("#reader-note");
  note.textContent = doc.note;
  const locator = document.querySelector("#reader-locator");
  locator.hidden = false;
  locator.textContent = cite.locator;
  const pdfLink = document.querySelector("#reader-pdf");
  const official = document.querySelector("#reader-official");
  const same = doc.pdf && doc.official === doc.pdf;
  pdfLink.hidden = !doc.pdf;
  official.hidden = same;
  official.href = doc.official;
  const officialIsPdf = /\.pdf(?:$|\?)/i.test(doc.official);
  official.textContent = !doc.pdf ? "Open the document" : officialIsPdf ? "Publisher PDF" : "Publisher page";
  reader.classList.add("open");
  const wait = document.querySelector("#reader-wait");
  if (doc.pdf) {
    wait.hidden = false;
    wait.textContent = "Opening the manual…";
  }
  const url = await pdfUrl(cite.doc, doc);
  if (token !== citeToken) return;
  if (url) {
    pdfLink.href = url + (cite.page ? `#page=${cite.page}` : "");
    pdfLink.textContent = "Open PDF in a new tab";
  }
  mountPdf(doc, cite.page, url);
}

function mountPdf(doc, page, url) {
  const wait = document.querySelector("#reader-wait");
  if (!url) {
    wait.hidden = false;
    wait.textContent = "This source is a web page, so it stays behind the publisher link rather than in the frame.";
    for (const frame of frames.values()) frame.classList.add("hidden-frame");
    return;
  }
  const src = `${url}#navpanes=0&toolbar=1${page ? `&page=${page}` : ""}`;
  let frame = frames.get(url);
  if (!frame) {
    frame = document.createElement("iframe");
    frame.title = doc.title;
    frame.addEventListener("load", () => { wait.hidden = true; });
    frames.set(url, frame);
    frameHost.append(frame);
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
    wait.textContent = page ? `Opening page ${page}…` : "Opening the manual…";
    frame.dataset.src = src;
    frame.src = src;
  } else {
    wait.hidden = true;
  }
}

function drawDiagram(diagram, id) {
  const host = h("div", { class: "diagram" }, [text("h4", diagram.title), text("p", diagram.blurb)]);
  if (id === "segments") host.append(segmentWidget());
  if (id === "registers") host.append(registerWidget(diagram));
  if (id === "pins8086") host.append(choiceList(diagram.groups, "pin"));
  if (id === "widths") host.append(choiceList(diagram.rows, "lane"));
  if (id === "modes") host.append(choiceList(diagram.nodes, "mode"));
  if (id === "simd") host.append(simdWidget(diagram));
  if (id === "pipelines") host.append(pipelineWidget(diagram));
  if (id === "splitfork") host.append(forkWidget(diagram));
  return host;
}

function choiceList(items, className) {
  const wrap = h("div", {});
  const note = text("p", "Select a block.", "reg-note");
  const row = h("div", { class: className === "mode" ? "mode-grid" : "" });
  for (const item of items) {
    const button = h("button", { type: "button", class: className, onclick: () => {
      for (const peer of row.querySelectorAll("button")) peer.classList.remove("on");
      button.classList.add("on");
      note.textContent = item.text;
    } }, [item.name]);
    row.append(button);
  }
  wrap.append(row, note);
  return wrap;
}

function segmentWidget() {
  const wrap = h("div", {});
  const seg = numberInput("Segment", 0x1234);
  const off = numberInput("Offset", 0x0010);
  const out = text("p", "", "address");
  const alias = text("p", "", "alias");
  const update = () => {
    const segment = clamp(seg.input.value);
    const offset = clamp(off.input.value);
    const sum = (segment << 4) + offset;
    const physical = sum & 0xfffff;
    const hex = (value) => value.toString(16).toUpperCase().padStart(5, "0");
    out.textContent = `${segment.toString(16).toUpperCase().padStart(4, "0")}0 + ${offset.toString(16).toUpperCase().padStart(4, "0")} = ${hex(physical)}h${sum !== physical ? " (wrapped to 20 bits)" : ""}`;
    const alts = [];
    if (offset >= 16 && segment < 0xffff) alts.push([segment + 1, offset - 16]);
    if (segment > 0 && offset <= 0xffff - 16) alts.push([segment - 1, offset + 16]);
    alias.textContent = alts.length
      ? `Same address as ${alts.map(([s, o]) => `${s.toString(16).toUpperCase().padStart(4, "0")}:${o.toString(16).toUpperCase().padStart(4, "0")}`).join(" and ")}. Different pairs, one physical byte.`
      : "Move the offset by at least 16 to see a second segment:offset pair for the same byte.";
  };
  seg.input.addEventListener("input", update);
  off.input.addEventListener("input", update);
  update();
  wrap.append(h("div", { class: "controls" }, [seg.label, off.label]), out, alias);
  return wrap;
}

function numberInput(name, value) {
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.max = "65535";
  input.value = String(value);
  const label = document.createElement("label");
  label.append(document.createTextNode(name), input);
  return { label, input };
}

function clamp(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(0xffff, Math.trunc(number)));
}

function registerWidget(diagram) {
  const wrap = h("div", {});
  const grid = h("div", { class: "reg-grid" });
  const note = text("p", "Select a register.", "reg-note");
  const buttons = [];
  for (const column of diagram.columns) {
    const col = h("div", { class: "reg-col" }, [text("h5", column.era)]);
    for (const reg of column.regs) {
      const button = h("button", { type: "button", class: "reg", onclick: () => {
        for (const peer of buttons) peer.classList.toggle("on", peer.dataset.line === reg.line);
        note.textContent = reg.text;
      } }, [reg.name]);
      button.dataset.line = reg.line;
      buttons.push(button);
      col.append(button);
    }
    grid.append(col);
  }
  wrap.append(grid, note);
  return wrap;
}

function simdWidget(diagram) {
  const wrap = h("div", {});
  const note = text("p", "Select a SIMD family.", "lane-note");
  const max = Math.max(...diagram.lanes.map((lane) => lane.bits));
  for (const lane of diagram.lanes) {
    const button = h("button", { type: "button", class: "lane", onclick: () => {
      for (const peer of wrap.querySelectorAll(".lane")) peer.classList.remove("on");
      button.classList.add("on");
      note.textContent = lane.text;
    } });
    const bar = document.createElement("i");
    bar.className = lane.age;
    bar.style.width = `${Math.max(8, (lane.bits / max) * 100)}%`;
    button.append(document.createTextNode(`${lane.year} ${lane.name} · ${lane.bits}-bit`), bar);
    wrap.append(h("div", { class: "lane-row" }, [button]));
  }
  wrap.append(note);
  return wrap;
}

function pipelineWidget(diagram) {
  const wrap = h("div", {});
  const note = text("p", "Select a pipeline.", "lane-note");
  const max = Math.max(...diagram.rows.filter((row) => row.stages).map((row) => row.stages));
  for (const row of diagram.rows) {
    const button = h("button", { type: "button", class: "bar", onclick: () => {
      for (const peer of wrap.querySelectorAll(".bar")) peer.classList.remove("on");
      button.classList.add("on");
      note.textContent = row.text;
    } });
    const bar = document.createElement("i");
    bar.style.width = row.stages ? `${(row.stages / max) * 100}%` : "40%";
    if (!row.stages) bar.style.opacity = "0.45";
    button.append(document.createTextNode(row.stages ? `${row.name} · ${row.stages}` : row.name), bar);
    wrap.append(button);
  }
  wrap.append(note);
  return wrap;
}

function forkWidget(diagram) {
  const wrap = h("div", { class: "fork" });
  for (const row of diagram.rows) {
    const button = h("button", { type: "button", onclick: () => jump(row.change) }, [
      text("b", row.topic),
      text("small", `Intel: ${row.intel}`),
      text("small", `AMD: ${row.amd}`),
    ]);
    wrap.append(button);
  }
  return wrap;
}

async function main() {
  initTheme();
  document.querySelector("#manual").addEventListener("click", () => reader.classList.toggle("open"));
  document.querySelector("#reader-close").addEventListener("click", () => reader.classList.remove("open"));
  for (const id of ["vendor", "kind", "age", "split"]) {
    document.querySelector("#" + id).addEventListener("input", applyFilters);
  }
  document.querySelector("#search").addEventListener("input", applyFilters);
  try {
    const response = await fetch("data/catalog.json");
    if (!response.ok) throw new Error(String(response.status));
    catalog = await response.json();
    render();
  } catch {
    stage.replaceChildren(text("p", "The catalog did not load. Start the page with node scripts/serve.mjs and open http://127.0.0.1:4174. Opening the HTML file directly blocks the catalog fetch.", "lede"));
  }
}

main();
