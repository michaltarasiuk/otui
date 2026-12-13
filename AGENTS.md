# AGENTS.md

## Changes

- If existing code makes a change awkward, fix that code instead of working around it, even outside the files that the task names. Commit the fix on its own, before the change that it enables.

## Files

- Keep code close to where it's used. If its location starts to cause problems, move it.

## Types

- Use `undefined` for a missing value. Use `null` only where a library, the database, or JSON requires it. For more information, see [Intent to stop using `null` in my JS code](https://github.com/sindresorhus/meta/discussions/7).
