// The notes panel: one markdown file per space, saved as you type.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, TextView } from "gpui-base";
import { spaces, theme, settings, shared, run, checking, nextCommand } from "herdr";
import * as store from "./store.js";

const SAVE_DELAY_MS = 400;
const FONT_SIZE = 13;

export function init(view, cx) {
  view.docs = new Map();
  view.current = null;
  view.preview = localStorage.getItem("preview") === "true";
  view.focused = shared("project-notes.focus");
  if (checking()) return;
  // Picks up edits made outside the panel, by an agent or an editor.
  cx.timer.every(2000, (cx) => {
    const doc = view.docs.get(view.current);
    if (doc) refresh(view, doc, cx);
  });
  cx.spawn(async (cx) => {
    for (;;) {
      if ((await nextCommand()) === "close") run("layout.hide", { id: "notes" });
      cx.notify();
    }
  });
}

const exists = (spaceId) => spaces().some((s) => s.id === spaceId);
const unsaved = (doc) => doc.state.value() !== (doc.base ?? "");

function open(view, spaceId, cx) {
  if (view.docs.has(spaceId)) return;
  view.docs.set(spaceId, null);
  cx.spawn(async (cx) => {
    try {
      const base = await store.read(spaceId);
      cx.timer.after(0, (cx) => create(view, spaceId, base, cx));
    } catch (error) {
      view.docs.set(spaceId, { id: spaceId, error: String(error) });
      cx.notify();
    }
  });
}

// EditorState needs a live host call, so this runs from a timer.
function create(view, spaceId, base, cx) {
  const t = theme();
  const state = EditorState.new({
    language: "md", value: base ?? "", soft_wrap: true, line_numbers: false, folding: false,
    font_family: settings().font_family, font_size: FONT_SIZE,
    syntax: {
      keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1,
      heading: t.ansi5, list: t.ansi5, code: t.ansi2, quote: t.dim, link: t.ansi4, strong: t.ansi3, emphasis: t.ansi6,
    },
  });
  const doc = { id: spaceId, state, base, timer: null, saving: false, conflict: false, error: null };
  state.on("change", (_e, cx) => {
    doc.timer?.cancel();
    doc.timer = cx.timer.after(SAVE_DELAY_MS, (cx) => save(doc, cx));
    cx.notify();
  });
  view.docs.set(spaceId, doc);
  if (view.current === spaceId && !view.preview) state.focus();
  cx.notify();
}

function save(doc, cx) {
  // A closed space's notes are being deleted: don't bring them back.
  if (!doc.state || doc.saving || doc.conflict || !unsaved(doc) || !exists(doc.id)) return;
  doc.saving = true;
  const text = doc.state.value();
  cx.spawn(async (cx) => {
    try {
      await store.write(doc.id, text, doc.base);
      doc.base = text;
      doc.error = null;
    } catch (error) {
      const disk = await store.read(doc.id).catch(() => doc.base);
      if (disk !== doc.base) doc.conflict = true;
      else doc.error = String(error);
    }
    doc.saving = false;
    // Typed while writing.
    if (!doc.error && !doc.conflict) cx.timer.after(SAVE_DELAY_MS, (cx) => save(doc, cx));
    cx.notify();
  });
}

function refresh(view, doc, cx) {
  if (!doc.state || doc.saving) return;
  if (unsaved(doc)) return save(doc, cx);
  const before = doc.base;
  cx.spawn(async (cx) => {
    const disk = await store.read(doc.id);
    if (disk === before || doc.base !== before || doc.saving || unsaved(doc)) return;
    doc.base = disk;
    doc.state.set_value(disk ?? "");
    cx.notify();
  });
}

function resolve(doc, keepMine, cx) {
  cx.spawn(async (cx) => {
    doc.base = await store.read(doc.id);
    doc.conflict = false;
    if (keepMine) cx.timer.after(0, (cx) => save(doc, cx));
    else doc.state.set_value(doc.base ?? "");
    cx.notify();
  });
}

export async function close(view) {
  await Promise.all([...view.docs.values()]
    .filter((d) => d?.state && !d.conflict && unsaved(d) && exists(d.id))
    .map((d) => store.write(d.id, d.state.value(), d.base)));
}

export function render(view, cx) {
  const t = theme();
  const space = spaces().find((s) => s.active);
  if (space?.id !== view.current) {
    const last = view.docs.get(view.current);
    if (last?.state) cx.timer.after(0, (cx) => save(last, cx));
    view.current = space?.id ?? null;
  }
  if (view.current && !view.docs.has(view.current)) cx.timer.after(0, (cx) => open(view, space.id, cx));
  const doc = view.docs.get(view.current);

  const focus = shared("project-notes.focus");
  if (focus !== view.focused && doc?.state && !view.preview) {
    view.focused = focus;
    cx.timer.after(50, () => doc.state.focus());
  }

  const tab = (id, label, preview) => div().id(id).h(24).px(8).flex_none().flex().items_center().rounded(6).text_size(12)
    .when(view.preview === preview, (el) => el.bg(t.selected))
    .text_color(view.preview === preview ? t.foreground : t.muted).hover((s) => s.bg(t.hover))
    .child(label)
    .on_click((_e, cx) => {
      view.preview = preview;
      localStorage.setItem("preview", String(preview));
      if (doc?.state) preview ? doc.state.blur() : cx.timer.after(0, () => doc.state.focus());
      cx.notify();
    });

  const banner = (text, actions = []) => h_flex().w_full().flex_none().gap(8).px(12).py(6).items_center().bg(t.raised).text_size(12)
    .child(div().flex_1().min_w(0).child(text))
    .children(actions.map(([id, label, action]) => div().id(id).px(8).py(2).rounded(6).border(1).border_color(t.border)
      .hover((s) => s.bg(t.hover)).child(label).on_click(action)));

  let body;
  if (!doc?.state) body = div().p(12).text_color(t.muted).child(doc?.error ?? (space ? "Loading…" : "No space open."));
  else if (view.preview) {
    const text = doc.state.value();
    body = text.trim()
      ? div().flex_1().min_h(0).p(12).child(TextView.markdown(`notes-${doc.id}`, text).raw_html(false).selectable(true).scrollable(true))
      : div().p(12).text_color(t.muted).child("Nothing to preview yet.");
  } else {
    body = v_flex().flex_1().min_h(0).px(8).py(6)
      .child(Editor.new(doc.state).font_family(settings().font_family).text_size(FONT_SIZE).flex_1().min_h(0));
  }

  return v_flex().size_full().min_w(0).min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
    .border(1).border_color(t.border).rounded(10).overflow_hidden()
    .child(h_flex().h(32).w_full().flex_none().px(10).gap(4).items_center().border_b(1).border_color(t.border)
      .child(svg("mods/project-notes/notes.svg").size(14).text_color(t.muted))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_semibold().child(space?.name ?? "Notes"))
      .child(tab("notes-edit", "Edit", false))
      .child(tab("notes-preview", "Preview", true)))
    .when(Boolean(doc?.conflict), (el) => el.child(banner("The file changed on disk while you were typing.", [
      ["notes-mine", "Keep mine", (_e, cx) => resolve(doc, true, cx)],
      ["notes-theirs", "Load disk", (_e, cx) => resolve(doc, false, cx)],
    ])))
    .when(Boolean(doc?.state && doc.error), (el) => el.child(banner(`Not saved: ${doc.error}`)))
    .child(body);
}
