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

function readDraft() {
  const data = { version: 1, snapshot, revision, kind: byId("kind").value,
    assistance: byId("assistance").value, credit: byId("credit").value };
  for (const key of ["route", "location", "proposal", "reason", "source"]) {
    const field = byId(key);
    const trimmed = field.value.trim();
    const value = key === "route" ? atlasRoute(trimmed) : trimmed;
    let error = "";
    if (key === "route" && !value) error = "Use Copy link in this atlas. Clear any search text first.";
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
  if (event.target.id === "route") {
    const route = atlasRoute(event.target.value.trim());
    byId("reopen").hidden = !route;
    byId("reopen").querySelector("a").href = "/" + route;
  }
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
  for (const choice of draft.querySelectorAll("select")) choice.selectedIndex = 0;
  byId("reopen").hidden = true;
  byId("reopen").querySelector("a").removeAttribute("href");
  updateSource();
});
