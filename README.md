# Project notes for Herdr

A markdown notes panel for the [Herdr desktop app](https://herdr.dev), one note
per space. Each worktree space has its own.

![Project notes](preview.png)

## Install

Give your agent this repository's URL and ask it to add the mod. It follows
[RECIPE.md](RECIPE.md), because the mod needs two blocks in your layout.

## Your notes

    ~/.config/herdr-app/data/project-notes/spaces/<space id>/notes.md

They survive restarts and reboots. Closing a space (including closing its last
tab, or removing its worktree) **permanently deletes** its notes a few seconds
later. There is no undo.

Deletion is cautious. It waits until the space's machine has loaded, and it
needs at least one other space on that machine. It only runs while the Notes
button is on screen, so spaces closed under another layout are cleaned up when
you switch back.

## Development

    scripts/install.sh            # copy into Herdr and check (rerun after edits)
    node --test tests/*.test.js   # cleanup rules

Don't symlink the mod folder into Herdr: edits through a symlink don't reload.
