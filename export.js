const fs = require("node:fs/promises");
const { createReadStream, constants } = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

async function digest(filename) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  return hash.digest("hex");
}
// Exclusive writes keep pre-existing tracks and unrelated cloud files untouched.
async function copyTrack(src, dir) {
  const stat = await fs.lstat(src);
  if (!stat.isFile() || !stat.size) throw Error("Not a music file");
  const { name, ext } = path.parse(src);
  let sourceHash;
  for (let i = 1; ; i++) {
    const dest = path.join(dir, name + (i === 1 ? "" : " (" + i + ")") + ext);
    try {
      await fs.copyFile(src, dest, constants.COPYFILE_EXCL);
      return "added";
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      const other = await fs.lstat(dest);
      if (!other.isFile() || stat.size !== other.size) continue;
      if (path.resolve(src) === path.resolve(dest)) return "skipped";
      sourceHash ??= await digest(src);
      if (sourceHash === (await digest(dest))) return "skipped";
    }
  }
}
async function exportTracks(files, dir, progress) {
  const result = { added: 0, skipped: 0, failed: 0 };
  for (const [i, file] of files.entries()) {
    if (!progress(i + 1, files.length)) break;
    try {
      result[await copyTrack(file, dir)]++;
    } catch {
      result.failed++;
    }
  }
  return result;
}
module.exports = { exportTracks };
