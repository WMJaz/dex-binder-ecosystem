// The helper page (docs/where-build.html, built by tools/where-page.mjs): builds the Where to find lists from
// Bulbapedia in a browser that Bulbapedia lets in, packs them (gzip, base64) and posts them to a public text-drop
// service, then shows the address and a checksum to give the "Where to find import" GitHub job. Only public product
// lists are posted. Not part of the app.
import { readBulbapedia } from "../dexbinder-frontend/src/label-maker/bulbapedia.js";

const $ = (id) => document.getElementById(id);
const say = (text) => ($("status").textContent = text);

async function pack(text) {
  const gz = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  let bin = "";
  const bytes = new Uint8Array(gz);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function sha256(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// The drop: jsonblob.com (anonymous JSON storage that allows browsers on other sites)
async function drop(packed) {
  const r = await fetch("https://jsonblob.com/api/jsonBlob", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ gz: packed }),
  });
  if (!r.ok) throw new Error(`jsonblob answered ${r.status}`);
  const where = r.headers.get("location") || "";
  const id = r.headers.get("x-jsonblob-id") || where.split("/").pop();
  if (!id) throw new Error("jsonblob didn't say where the lists went");
  return `https://jsonblob.com/api/jsonBlob/${id}`;
}

$("go").onclick = async () => {
  $("go").disabled = true;
  try {
    const t0 = Date.now();
    const lists = await readBulbapedia((step, of) => say(`Reading Bulbapedia… step ${step} of ${of}`));
    const text = JSON.stringify(lists);
    say(`Packing… ${lists.products.length} products, ${Object.keys(lists.refs).length} cards, ${Math.round(text.length / 1024)} KB`);
    const packed = await pack(text);
    const sum = await sha256(packed);
    say("Posting to the drop…");
    const url = await drop(packed);
    $("url").value = url;
    $("sha").value = sum;
    say(`Done in ${Math.round((Date.now() - t0) / 1000)} s: ${lists.products.length} products, ${Object.keys(lists.refs).length} cards, ${Math.round(text.length / 1024)} KB, packed ${Math.round(packed.length / 1024)} KB`);
    document.body.dataset.done = "1";
  } catch (e) {
    say(`Failed: ${e?.message || e}`);
    document.body.dataset.failed = "1";
  } finally {
    $("go").disabled = false;
  }
};
