import fs from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { NtExecutable, NtExecutableResource } from "pe-library";
import { Data, Resource } from "resedit";

// Render the same sticker vectors at the sizes used by Explorer and iOS.
const art = fs.readFileSync("art.svg", "utf8");
const sticker = art.slice(art.indexOf('<path fill="#fbb416"'));
function render(size, ios = false) {
  const view = ios ? "126 94 250 250" : "150 118 202 202";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    view +
    '" width="' +
    size +
    '" height="' +
    size +
    '">' +
    sticker;
  return new Resvg(svg, { background: ios ? "#24252a" : "transparent" })
    .render()
    .asPng();
}
fs.writeFileSync("icon.png", render(256));
fs.writeFileSync("touch.png", render(180, true));
const [input, output] = process.argv.slice(2);
if (input && output) {
  const exe = NtExecutable.from(fs.readFileSync(input));
  const resources = NtExecutableResource.from(exe);
  const groups = Resource.IconGroupEntry.fromEntries(resources.entries);
  if (!groups.length) throw Error("Missing icon group");
  const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  const icons = sizes.map((n) => Data.RawIconItem.from(render(n), n, n, 32));
  for (const g of groups) {
    Resource.IconGroupEntry.replaceIconsForResource(
      resources.entries,
      g.id,
      g.lang,
      icons,
    );
  }
  resources.outputResource(exe);
  fs.writeFileSync(output, Buffer.from(exe.generate()));
  console.log(
    "Updated icon groups:",
    groups.map((g) => g.id),
  );
}
