// Pan is local to the viewport. The selected region and zoom belong to the shared view.
const ns = "http://www.w3.org/2000/svg";
function shape(name, attrs) {
  const el = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

export function setupPlate(change, dispatch) {
  const filters = document.getElementById("plate-filters");
  const compact = matchMedia("(max-width: 1100px)");
  const adapt = () => { filters.open = !compact.matches; };
  compact.addEventListener("change", adapt);
  adapt();
  const region = document.getElementById("wiring-region");
  const clear = document.getElementById("wiring-reset-selection");
  const reset = document.getElementById("wiring-reset-filters");
  region.addEventListener("change", () => change("node", region.value));
  clear.addEventListener("click", () => {
    change("node", "");
    region.focus({ preventScroll: true });
  });
  reset.addEventListener("click", () => {
    dispatch({ type: "resetFilters" });
    filters.querySelector("select").focus({ preventScroll: true });
  });

  const box = document.getElementById("wiring-svg-wrap");
  const overview = document.getElementById("plate-overview");
  const map = shape("svg", { "aria-hidden": true });
  const frame = shape("rect", { id: "plate-window" });
  const hint = document.createElement("span");
  hint.textContent = "Drag the overview or scroll the diagram to move around.";
  overview.replaceChildren(map, hint);
  let previous, layout, anchor;

  function sync() {
    const svg = box.querySelector("svg");
    const { clientWidth, clientHeight } = box;
    if (!layout || !svg || !clientWidth || !clientHeight) return;
    const width = svg.clientWidth, height = svg.clientHeight;
    if (!width || !height) return;
    // Keep the chosen region in sight after a deep link or plate switch, including
    // when the panel was hidden during its initial render.
    if (anchor) {
      box.scrollLeft = anchor.x * width - clientWidth / 2;
      box.scrollTop = anchor.y * height - clientHeight / 2;
      anchor = null;
    }
    const overflow = box.scrollWidth > clientWidth + 1 || box.scrollHeight > clientHeight + 1;
    overview.hidden = !overflow;
    box.tabIndex = overflow ? 0 : -1;
    if (!overflow) return;
    const view = box.getBoundingClientRect(), rect = svg.getBoundingClientRect();
    const x = Math.max(0, view.left - rect.left), y = Math.max(0, view.top - rect.top);
    frame.setAttribute("x", x * layout.width / width);
    frame.setAttribute("y", y * layout.height / height);
    frame.setAttribute("width", (Math.min(view.right, rect.right) - rect.left - x) * layout.width / width);
    frame.setAttribute("height", (Math.min(view.bottom, rect.bottom) - rect.top - y) * layout.height / height);
  }

  function pan(event) {
    const svg = box.querySelector("svg");
    const transform = map.getScreenCTM();
    if (!svg || !transform || overview.hidden) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    box.scrollLeft = point.x / layout.width * svg.clientWidth - box.clientWidth / 2;
    box.scrollTop = point.y / layout.height * svg.clientHeight - box.clientHeight / 2;
  }
  map.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    map.setPointerCapture(event.pointerId);
    pan(event);
  });
  map.addEventListener("pointermove", event => {
    if (map.hasPointerCapture(event.pointerId)) pan(event);
  });
  new ResizeObserver(sync).observe(box);
  box.addEventListener("scroll", sync, { passive: true });

  return function updatePlate(view, defaults, current) {
    const changed = ["species", "color", "tier", "scope", "primary", "hide"]
      .filter(key => view[key] !== defaults[key]).length;
    reset.disabled = !changed;
    document.getElementById("filter-count").textContent = changed || "";
    const nodes = Object.values(current.nodes);
    if (layout !== current) {
      region.replaceChildren(new Option("Find a region", ""),
        ...nodes.sort((a, b) => a.label.localeCompare(b.label)).map(n => new Option(n.label, n.id)));
    }
    region.value = view.node;
    clear.hidden = !view.node;
    region.parentElement.hidden = view.mode === "matrix";
    overview.hidden = true;
    if (view.mode !== "schematic" || (!view.node && previous?.node)) anchor = null;
    if (view.mode === "schematic") {
      const selected = current.nodes[view.node];
      if (selected && (layout !== current || previous.node !== view.node || previous.zoom !== view.zoom ||
          previous.mode !== view.mode)) {
        anchor = { x: (selected.x + selected.w / 2) / current.width, y: (selected.y + selected.h / 2) / current.height };
      } else if (layout !== current) {
        anchor = { x: 0, y: 0 };
      }
      map.setAttribute("viewBox", `0 0 ${current.width} ${current.height}`);
      // Reuse the rendered curves. Never duplicate the SVG's interactive nodes, markers or IDs.
      map.replaceChildren(
        ...Array.from(box.querySelectorAll(".svg-edge"), edge =>
          shape("path", { d: edge.getAttribute("d"), stroke: "var(--border-strong)", "stroke-width": 5, fill: "none" })),
        ...nodes.map(n => shape("rect", { x: n.x, y: n.y, width: n.w, height: n.h,
          fill: n === selected ? "var(--warn)" : "var(--ink-muted)", rx: 6 })), frame);
    }
    layout = current;
    previous = view;
    if (view.mode === "schematic") sync();
  };
}
