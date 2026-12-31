const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { exportTracks } = require("../export.js");
test("folder export preserves existing files and skips repeated copies", async (t) => {
  const root = await fs.mkdtemp(path.resolve(".export-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const out = path.join(root, "Drive");
  await fs.mkdir(out);
  const src = path.join(root, "Song.mp3");
  const existing = path.join(out, "Song.mp3");
  await fs.writeFile(src, "alpha");
  await fs.writeFile(existing, "bravo");
  const progress = () => true;
  const files = [src, path.join(root, "missing.m4a")];
  assert.deepEqual(await exportTracks(files, out, progress), {
    added: 1,
    skipped: 0,
    failed: 1,
  });
  assert.deepEqual(await exportTracks(files, out, progress), {
    added: 0,
    skipped: 1,
    failed: 1,
  });
  assert.equal(await fs.readFile(existing, "utf8"), "bravo");
  assert.equal(
    await fs.readFile(path.join(out, "Song (2).mp3"), "utf8"),
    "alpha",
  );
  assert.equal((await fs.readdir(out)).length, 2);
});
