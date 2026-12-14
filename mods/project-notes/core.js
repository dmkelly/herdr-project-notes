// Pure rules, no Herdr imports, so `node --test` can run them.

/** How long a space must be gone before its notes are deleted. */
export const GRACE_MS = 10000;

/** A space id as a folder name. Remote ids look like "machine/sp1". */
export function folderName(spaceId) {
  const name = encodeURIComponent(spaceId);
  if (!name || name === "." || name === "..") throw new Error(`Unusable space id: ${spaceId}`);
  return name;
}

export function spaceIdOf(name) {
  try {
    return decodeURIComponent(name);
  } catch {
    return null;
  }
}

/**
 * Which note folders belong to spaces that were closed. Deleting is permanent,
 * so anything uncertain is kept: the space's machine must be loaded and show at
 * least one space (an empty list looks the same as a lost one), and the space
 * must stay missing for GRACE_MS.
 *
 * `missing` (folder name -> first time seen missing) is updated in place.
 */
export function orphans({ folders, spaces, machines, missing, now }) {
  const live = new Set(spaces.map((s) => s.id));
  const populated = new Set(spaces.map((s) => s.machine ?? null));
  const ready = new Set(machines.filter((m) => m.layout === "ready").map((m) => m.name));
  const gone = [];
  for (const folder of folders) {
    const id = spaceIdOf(folder);
    if (id === null) continue;
    const slash = id.indexOf("/");
    const machine = slash < 0 ? null : id.slice(0, slash);
    if (live.has(id) || !ready.has(machine) || !populated.has(machine)) {
      missing.delete(folder);
      continue;
    }
    if (!missing.has(folder)) missing.set(folder, now);
    else if (now - missing.get(folder) >= GRACE_MS) gone.push(folder);
  }
  return gone;
}
