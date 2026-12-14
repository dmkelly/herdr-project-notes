// Where notes live:
//   <app home>/data/project-notes/spaces/<space id>/notes.md
// data/<mod> is Herdr's place for mod state. It is outside mods/, so saving a
// note never hot-reloads the mod, and removing the mod leaves notes alone.
// The folder per space leaves room for more files later.
import { appHome, readTextFile, writeTextFile } from "herdr";
import * as fs from "fs/promises";
import { folderName } from "./core.js";

export const root = () => `${appHome()}/data/project-notes/spaces`;
export const folderOf = (spaceId) => `${root()}/${folderName(spaceId)}`;
export const fileOf = (spaceId) => `${folderOf(spaceId)}/notes.md`;

/** The note's text, or null when there is none yet. */
export const read = (spaceId) => readTextFile(fileOf(spaceId));

/** Replaces the note, only if the file still holds `expected`. */
export async function write(spaceId, text, expected) {
  await fs.mkdir(folderOf(spaceId), { recursive: true });
  await writeTextFile(fileOf(spaceId), text, expected);
}

export async function folders() {
  if (!(await fs.exists(root()))) return [];
  return fs.readdir(root());
}

async function removeTree(path) {
  for (const entry of await fs.readdir(path, { withFileTypes: true })) {
    const child = `${path}/${entry.name}`;
    if (entry.isDirectory()) await removeTree(child);
    else await fs.unlink(child);
  }
  await fs.rmdir(path);
}

export const remove = (folder) => removeTree(`${root()}/${folder}`);
