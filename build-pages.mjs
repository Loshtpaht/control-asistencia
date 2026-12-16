import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const destination = process.argv[2];
if (!destination) throw new Error("Indica el directorio de GitHub Pages.");
const source = await readFile("static/index.html", "utf8");
const backend = "https://control-asistencia.magustin2007.chatgpt.site";
const page = source.replace("<meta charset=\"utf-8\">",
  `<meta charset="utf-8">\n  <meta name="asistencia-api" content="${backend}">`)
  .replaceAll('="/static/', '="./static/');
await mkdir(destination, {recursive: true});
await cp("static", join(destination, "static"), {recursive: true, filter: file => !file.endsWith("index.html")});
await writeFile(join(destination, "index.html"), page);
await writeFile(join(destination, ".nojekyll"), "");
