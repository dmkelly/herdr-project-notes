# Project notes

A Notes button at the right end of the top bar, beside Files and Changes. It
opens a markdown notes panel on the right, about 80 characters wide, with one
note for each space. Switching space switches the note.

![Project notes](preview.png)

## What you see

- **Button:** "Notes" with a page icon, 26px high, 12px text, filled with the
  theme's `selected` color while the panel is open.
- **Panel:** 660px wide (draggable, 320 to 1100), rounded 10px with a 1px
  `border`. A 32px header shows the space's name and Edit / Preview. Below it,
  a soft-wrapped 13px markdown editor in the terminal font, or the rendered
  markdown.

## How it behaves

- Typing saves after 400ms. Edits made to the file by an agent or editor appear
  within 2s. If both changed it, a banner offers Keep mine or Load disk.
- Opening Notes hides the Files/Changes panel; opening Files or Changes hides
  Notes. Each space remembers whether Notes was open.
- Closing a space deletes its note folder after 10s, permanently.
- "Toggle project notes" is in the command palette. Cmd-W in the panel closes
  the panel, not the tab.
- Agent status has no effect on this mod.

## Built from

One mod, `mods/project-notes`, placed twice in a personal layout (clone a
shipped one first with `layout.clone`):

1. **Button.** Wrap the tab bar block in a row, keeping the tab bar's height:
   `{ "id": "top-bar", "type": "row", "size": { "px": 42 }, "window_drag": true,
   "resizable": false, "children": [ <tab bar block, without size>,
   { "id": "notes-button", "type": "block", "size": { "px": 80 }, "content":
   { "mod": "project-notes", "props": { "part": "button" } } } ] }`
2. **Panel.** Add as the last child of the row holding the terminals:
   `{ "id": "notes", "type": "block", "hidden": true, "size": { "px": 660 },
   "min": 320, "max": 1100, "content": { "mod": "project-notes" } }`

The code uses the ids `notes` (required) and `panel` (the Files/Changes column,
if the layout has one). Merge `keys.json` into the person's keys.

It reads `spaces()`, `machines()`, `layout()` and `panes()`, and runs
`layout.show`, `layout.hide` and `pane.focus`. It runs no programs and makes no
network requests. It writes only under `data/project-notes/` in Herdr's folder,
and **deletes folders there** for closed spaces.

## Watch out

- The top bar's height and background should match the tab bar's (`chrome`,
  1px bottom border).
- Where the app draws window buttons (Linux, Windows, with no title bar), they
  belong to the tab bar and so sit left of Notes. Built and tried on macOS only.
- `EditorState` must be created outside `render`.
- Don't delete notes from an unloaded or empty space list: see `core.js`.

## Done when

- `herdr-app check mods/project-notes` passes.
- Notes typed in one space are absent in another and back on return.
- The text is still there after `app.restart`.
- Closing a space removes its folder within about 20s.
