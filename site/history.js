// Copy link uses the reducer even while the address bar is catching up.
import { linkFor } from "./state.js";

const BURST_MS = 180;
const RETRY_MS = 500;
const CLOSE_MS = 1000;

export function setupHistory(model) {
  const notice = document.getElementById("history-warning");
  // Each pending entry contains only public URL data. The head is retained
  // across errors, so a later inspector cannot bypass a failed destination.
  const pending = [];
  let write = { phase: "idle" };
  let gesture;

  function move(phase, delay = 0) {
    clearTimeout(write.timer);
    const next = { phase };
    write = next;
    notice.hidden = !["retry", "failed", "overdue"].includes(phase);
    if (delay) next.timer = setTimeout(() => {
      if (write !== next) return;
      if (phase === "closing") move("overdue");
      else drain();
    }, delay);
  }

  function depth() {
    const n = history.state?.atlasDialogDepth;
    return Number.isSafeInteger(n) && n > 0 && n < history.length ? n : 0;
  }

  function drain(deliberate = false) {
    while (pending.length) {
      const job = pending[0];
      try {
        if (job.kind === "close" && depth() && !job.recover) {
          // The UI has already closed. Wait for the matching base entry.
          move("closing", CLOSE_MS);
          history.go(-depth());
          return;
        }
        if (job.kind === "paste" && !depth()) {
          // A pasted inspector link needs an underlying entry. If the push
          // fails, the retry resumes at the push without rewriting the base.
          history.replaceState(null, "", job.base);
          job.kind = "inspect";
        }
        if (location.hash !== job.hash || job.recover) {
          if (job.kind === "inspect" || job.kind === "push") {
            const marker = job.kind === "inspect" ? { atlasDialogDepth: depth() + 1 } : null;
            history.pushState(marker, "", job.hash);
          } else {
            history.replaceState(job.kind === "paste" ? history.state : null, "", job.hash);
          }
        }
      } catch (error) {
        if (error.name !== "SecurityError") throw error;
        if (job.kind === "close") job.recover = true;
        if (job.kind === "replace" && !job.retried) {
          job.retried = true;
          if (deliberate) continue;
          move("retry", RETRY_MS);
        } else move("failed");
        return;
      }
      pending.shift();
    }
    move("idle");
  }

  window.addEventListener("popstate", () => {
    gesture = null;
    const closing = write.phase === "closing" || write.phase === "overdue";
    if (closing && location.hash === pending[0].hash && !depth()) {
      pending.shift();
      drain(true);
    } else {
      // A different traversal supersedes every pending write.
      pending.length = 0;
      move("idle");
    }
  });
  window.addEventListener("pagehide", () => {
    gesture = null;
    if (write.phase === "scheduled" || write.phase === "retry") drain();
    pending.length = 0;
    move("idle");
  });

  function writeLocation(action, state) {
    const hash = linkFor(model, state);
    const destination = ["navigate", "tab", "followPlate", "cloud", "preset"].includes(action.type)
      || action.type === "change" && ["system", "circuit", "node", "question"].includes(action.key);
    const kind = action.type === "link" && state.inspect ? "paste"
      : ["inspect", "close"].includes(action.type) ? action.type : destination ? "push" : "replace";
    const job = { kind, hash };
    if (kind === "paste") job.base = linkFor(model, { ...state, inspect: null });
    const now = performance.now();
    const burst = action.continuous && gesture && gesture.key === action.key && now - gesture.time < BURST_MS;
    gesture = action.continuous ? { key: action.key, time: now } : null;
    if (kind === "replace" && pending.at(-1)?.kind === "replace") pending.pop();
    pending.push(job);
    if (write.phase === "closing") return;
    if (write.phase === "overdue") {
      // A late pop can still finish the close until the next deliberate action.
      // If go was ignored, repair this entry before writing queued destinations.
      pending[0].recover = true;
    }
    if (burst && pending.length === 1) move("scheduled", BURST_MS);
    else drain(kind !== "replace");
  }

  // A matching popstate can replay a queued action whose write then fails.
  // Its following hashchange must not undo the newer UI state or its warning.
  writeLocation.settled = () => write.phase === "idle";
  return writeLocation;
}
