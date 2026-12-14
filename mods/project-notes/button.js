// The "Notes" button. It is always on screen, so it also does the two jobs that
// must run while the panel is closed: remembering which spaces have notes open,
// and deleting the notes of closed spaces.
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, machines, layout, run, theme, panes, setShared, checking, nextCommand } from "herdr";
import { orphans, spaceIdOf } from "./core.js";
import * as store from "./store.js";

const find = (node, id) => {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
};

function savedOpen() {
  try {
    return new Set(JSON.parse(localStorage.getItem("open") ?? "[]"));
  } catch {
    return new Set();
  }
}

export function init(view, cx) {
  view.open = savedOpen();
  view.missing = new Map();
  view.space = undefined;
  view.settling = false;
  if (checking()) return;
  cx.timer.every(5000, (cx) => sweep(view, cx));
  sweep(view, cx);
  cx.spawn(async (cx) => {
    for (;;) {
      if ((await nextCommand()) === "toggle") toggle(view, cx);
      cx.notify();
    }
  });
}

function sweep(view, cx) {
  if (view.sweeping) return;
  view.sweeping = true;
  cx.spawn(async () => {
    try {
      const folders = await store.folders();
      const gone = orphans({ folders, spaces: spaces(), machines: machines(), missing: view.missing, now: Date.now() });
      for (const folder of gone) {
        await store.remove(folder);
        view.missing.delete(folder);
        remember(view, spaceIdOf(folder), false);
      }
    } catch (error) {
      console.log(`project-notes cleanup: ${error}`);
    } finally {
      view.sweeping = false;
    }
  });
}

function remember(view, spaceId, open) {
  if (!spaceId || view.open.has(spaceId) === open) return;
  if (open) view.open.add(spaceId);
  else view.open.delete(spaceId);
  localStorage.setItem("open", JSON.stringify([...view.open]));
}

// Layout changes land after the call, so ignore what we see for a moment.
function settle(view, cx, ms, then) {
  const token = {};
  view.settling = token;
  cx.timer.after(ms, (cx) => {
    if (view.settling !== token) return;
    view.settling = false;
    then?.(cx);
    cx.notify();
  });
}

function show(open) {
  if (open) {
    run("layout.hide", { id: "panel" });
    run("layout.show", { id: "notes" });
  } else {
    run("layout.hide", { id: "notes" });
    // Take the keyboard back from the hidden editor.
    const pane = panes().find((p) => p.focused)?.pane;
    if (pane) run("pane.focus", { pane });
  }
}

const isShown = (node) => Boolean(node && !node.hidden);

export function toggle(view, cx) {
  const space = spaces().find((s) => s.active);
  const open = !isShown(find(layout(), "notes"));
  remember(view, space?.id, open);
  settle(view, cx, 300);
  show(open);
  if (open) setShared("project-notes.focus", Date.now());
}

function sync(view, cx) {
  const space = spaces().find((s) => s.active);
  const root = layout();
  const notes = find(root, "notes");
  if (!space || !notes) return;
  if (space.id !== view.space) {
    const first = view.space === undefined;
    view.space = space.id;
    // On start the saved layout is already right.
    if (first) return;
    // Wait for the tab bar to restore this space's Files/Changes choice first.
    settle(view, cx, 120, (cx) => {
      const want = view.open.has(view.space);
      if (want !== isShown(find(layout(), "notes"))) {
        settle(view, cx, 300);
        show(want);
      }
    });
    return;
  }
  if (view.settling) return;
  // Files or Changes was opened while Notes showed: Notes gives way.
  if (isShown(notes) && isShown(find(root, "panel"))) {
    remember(view, space.id, false);
    settle(view, cx, 300);
    run("layout.hide", { id: "notes" });
    return;
  }
  remember(view, space.id, isShown(notes));
}

export function render(view, cx) {
  sync(view, cx);
  const t = theme();
  const on = isShown(find(layout(), "notes"));
  return h_flex().size_full().pr(10).items_center().justify_end().bg(t.chrome).border_b(1).border_color(t.border)
    .child(h_flex().id("notes-toggle").h(26).px(8).gap(5).flex_none().items_center().rounded(6)
      .text_size(12).bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
      .hover((s) => s.bg(t.hover))
      .accessibility_label("Notes")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { toggle(view, cx); cx.notify(); })
      .child(svg("mods/project-notes/notes.svg").size(14))
      .child(div().child("Notes")));
}
