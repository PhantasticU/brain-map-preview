// A reply stays in this tab until the visitor copies it or downloads a file.
const byId = id => document.getElementById(id);
const draft = byId("draft");
const { snapshot, revision } = draft.dataset;
const keys = JSON.parse(draft.dataset.keys);
const statusLine = byId("status");
const initial = statusLine.textContent;

// Accept only the public route in an atlas link. Never retain the host, a
// request parameter, ledger search text or an arbitrary fragment.
function atlasRoute(text) {
  const prefix = ["/", "/index.html"].map(path => location.origin + path)
    .find(root => text.startsWith(root + "#"));
  const hash = prefix ? text.slice(prefix.length) : text;
  if (hash.length > 1024 || !hash.startsWith("#tab=")) return "";
  const [tab, ...pairs] = hash.slice(5).split("&");
  if (!Object.hasOwn(keys, tab)) return "";
  const allowed = new Set([...keys[tab], "inspect"]);
  for (const pair of pairs) {
    const [key, value, ...extra] = pair.split("=");
    if (extra.length || !allowed.delete(key) || !value || !/^(?:[A-Za-z0-9_.,:+-]|%[0-9a-f]{2})+$/i.test(value)) return "";
    let decoded;
    try { decoded = decodeURIComponent(value); } catch { return ""; }
    if (key === "origin" && /^10\.\d{4,9}\/[A-Za-z0-9_.,:+-]+$/.test(decoded)) continue;
    if (!/^[A-Za-z0-9_.,:+#-]+$/.test(decoded)) return "";
  }
  return hash;
}

// Load the same-origin edition only for an inspection link. Never fetch the pasted
// URL or send the fragment, and never let a delayed check validate a later edit.
let targets, checkedRoute = "", routeChange = 0;
async function validateRoute() {
  const request = ++routeChange;
  const field = byId("route");
  const route = atlasRoute(field.value.trim());
  const reopen = byId("reopen");
  const hint = byId("target-status");
  checkedRoute = "";
  hint.textContent = "";
  reopen.hidden = true;
  reopen.querySelector("a").removeAttribute("href");
  byId("copy").disabled = byId("download").disabled = false;
  if (!route) return;
  const target = new URLSearchParams(route.slice(1)).get("inspect");
  if (target) {
    hint.textContent = "Checking this record in the preview…";
    byId("copy").disabled = byId("download").disabled = true;
    try {
      targets ??= Promise.all([import("../state.js"), fetch("../data/atlas.json", { redirect: "error" })])
        .then(async ([state, response]) => {
          if (!response.ok) throw new Error();
          const atlas = await response.json();
          if (atlas.manifest.git_commit !== revision) throw new Error();
          return state.inspectionTargets(atlas);
        });
      const ids = await targets;
      if (request !== routeChange) return;
      if (!ids.has(target)) {
        hint.textContent = "This record is missing from this edition. Copy the link again from the atlas.";
        return;
      }
    } catch {
      targets = undefined;
      if (request !== routeChange) return;
      hint.textContent = "The record could not be checked. Reopen the preview or reply privately in plain text.";
      return;
    }
    hint.textContent = "";
    byId("copy").disabled = byId("download").disabled = false;
  }
  checkedRoute = route;
  reopen.querySelector("a").href = "/" + route;
  reopen.hidden = false;
}

function readDraft() {
  const data = { version: 1, snapshot, revision, kind: byId("kind").value,
    assistance: byId("assistance").value, credit: byId("credit").value };
  for (const key of ["route", "location", "proposal", "reason", "source"]) {
    const field = byId(key);
    const trimmed = field.value.trim();
    const value = key === "route" ? atlasRoute(trimmed) : trimmed;
    let error = "";
    if (key === "route" && (!value || value !== checkedRoute)) error = "Use Copy claim without search in the ledger, or clear search and copy the link again.";
    else if (!value && field.required) error = "Please complete this field.";
    else if ([...value].length > 1200) error = "Please use 1,200 characters or fewer.";
    else if (/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value)) {
      error = "Please remove tabs and hidden formatting.";
    }
    field.setCustomValidity(error);
    if (!field.reportValidity()) {
      statusLine.textContent = error;
      return;
    }
    data[key] = value;
  }
  return data;
}

function message(data) {
  const choice = key => byId(key).selectedOptions[0].text;
  return [
    `brain-map · ${data.revision} · ${choice("kind")}`,
    `View ${data.route}`,
    `Where\n${data.location}`,
    `Suggestion\n${data.proposal}`,
    `Reason\n${data.reason}`,
    data.source && `Evidence\n${data.source}`,
    `Prepared · ${choice("assistance")}\nAttribution · ${choice("credit")}`,
    `Snapshot · ${data.snapshot}`
  ].filter(Boolean).join("\n\n");
}

// Delayed clipboard results belong to the exact version the visitor copied.
let action = 0;
function clearResult() {
  action++;
  byId("manual").hidden = true;
  byId("reply").value = "";
  if (statusLine.textContent !== initial) statusLine.textContent = initial;
}

function updateSource() {
  const required = byId("kind").value === "evidence";
  byId("source").required = required;
  byId("source-note").textContent = required ? "Required" : "Optional";
}

draft.addEventListener("input", event => {
  event.target.setCustomValidity("");
  clearResult();
  if (event.target.id === "kind") updateSource();
  if (event.target.id === "route") validateRoute();
});

byId("copy").addEventListener("click", async () => {
  clearResult();
  const data = readDraft();
  if (!data) return;
  const text = message(data);
  const token = action;
  try {
    await navigator.clipboard.writeText(text);
    if (token === action) statusLine.textContent = "Copied. Paste the text into your private reply.";
  } catch {
    if (token !== action) return;
    statusLine.textContent = "Automatic copying was unavailable. Copy the selected text into your private reply.";
    byId("manual").hidden = false;
    byId("reply").value = text;
    byId("reply").focus();
    byId("reply").select();
  }
});

byId("download").addEventListener("click", () => {
  clearResult();
  const data = readDraft();
  if (!data) return;
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `brain-map-proposal-${revision}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  statusLine.textContent = "Check your downloads. Attach the JSON file to your private reply.";
});

updateSource();
draft.hidden = false;

// Don't restore private notes from the browser's back/forward cache after sign-out.
document.querySelector('form[action="/logout"]').addEventListener("submit", () => {
  clearResult();
  for (const field of draft.querySelectorAll("input, textarea")) field.value = "";
  targets = undefined;
  validateRoute();
  for (const choice of draft.querySelectorAll("select")) choice.selectedIndex = 0;
  byId("reopen").hidden = true;
  byId("reopen").querySelector("a").removeAttribute("href");
  updateSource();
});
