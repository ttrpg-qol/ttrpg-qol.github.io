import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const mimeTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png" };

function readPdfRequest(request, limit = 20 * 1024 * 1024) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []; let size = 0;
    request.on("data", chunk => { size += chunk.length; if (size > limit) { rejectBody(new Error("PDF is too large (20 MB maximum).")); request.destroy(); return; } chunks.push(chunk); });
    request.on("end", () => resolveBody(Buffer.concat(chunks)));
    request.on("error", rejectBody);
  });
}

function extractPdfFields(pdfBytes) {
  const localAppData = process.env.LOCALAPPDATA || "";
  const userProfile = process.env.USERPROFILE || "";
  const pythonPath = process.env.PYTHON_PATH || [
    join(localAppData, ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies", "python", "python.exe"),
    join(userProfile, ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies", "python", "python.exe"),
    "python",
  ].find(candidate => candidate === "python" || existsSync(candidate));
  const script = "import sys,json; from io import BytesIO; from pypdf import PdfReader; r=PdfReader(BytesIO(sys.stdin.buffer.read())); f=r.get_fields() or {}; v={k:str(x.get('/V')) for k,x in f.items() if x.get('/V') not in (None,'','/Off','/No')}; print(json.dumps({'pages':len(r.pages),'fields':v},ensure_ascii=False))";
  return new Promise((resolveFields, rejectFields) => {
    const child = spawn(pythonPath, ["-c", script], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    const out = []; const err = [];
    child.stdout.on("data", chunk => out.push(chunk)); child.stderr.on("data", chunk => err.push(chunk));
    child.on("error", error => rejectFields(new Error(`Could not start PDF reader: ${error.message}`)));
    child.on("close", code => {
      if (code !== 0) return rejectFields(new Error(Buffer.concat(err).toString("utf8").trim() || "Could not read this PDF. Ensure pypdf is installed."));
      try { resolveFields(JSON.parse(Buffer.concat(out).toString("utf8"))); }
      catch { rejectFields(new Error("The PDF reader returned invalid form data.")); }
    });
    child.stdin.end(pdfBytes);
  });
}

async function scrapePathbuilderBuild(buildId) {
  const chromePath = process.env.CHROME_PATH || [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ].find(existsSync);
  if (!chromePath) throw new Error("Install Google Chrome or Microsoft Edge, or set CHROME_PATH, to import a Pathbuilder launch link.");

  const profileDir = await mkdtemp(join(tmpdir(), "relic-pathbuilder-"));
  const safeProfileDir = resolve(profileDir);
  const tempRoot = resolve(tmpdir()) + sep;
  if (!safeProfileDir.startsWith(tempRoot)) throw new Error("Could not create a safe temporary browser profile.");
  const child = spawn(chromePath, [
    "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--remote-debugging-port=0", `--user-data-dir=${safeProfileDir}`, "about:blank",
  ], { stdio: "ignore", windowsHide: true });
  let socket;
  try {
    const activePortPath = join(profileDir, "DevToolsActivePort");
    let port;
    for (let i = 0; i < 200 && !port; i++) {
      try { port = Number((await readFile(activePortPath, "utf8")).split(/\r?\n/)[0]); }
      catch { if (child.exitCode !== null) throw new Error("The browser closed before it could start."); await new Promise(r => setTimeout(r, 100)); }
    }
    if (!port) throw new Error("The local browser did not start its debugging endpoint.");
    let targets;
    for (let i = 0; i < 50 && !targets; i++) {
      try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
      catch { if (child.exitCode !== null) throw new Error("The local browser closed before it was ready."); await new Promise(r => setTimeout(r, 100)); }
    }
    if (!targets) throw new Error("The local browser did not expose its page for scraping.");
    const page = targets.find(target => target.type === "page");
    if (!page?.webSocketDebuggerUrl) throw new Error("Could not connect to the local browser page.");
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolveOpen, reject) => { socket.addEventListener("open", resolveOpen, { once: true }); socket.addEventListener("error", () => reject(new Error("Could not open the browser scraping session.")), { once: true }); });
    let commandId = 0;
    const pending = new Map();
    socket.addEventListener("message", event => { const message = JSON.parse(event.data); if (!message.id) return; const request = pending.get(message.id); if (!request) return; pending.delete(message.id); message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result); });
    const send = (method, params = {}) => new Promise((resolveCommand, rejectCommand) => { const id = ++commandId; pending.set(id, { resolve: resolveCommand, reject: rejectCommand }); socket.send(JSON.stringify({ id, method, params })); });
    const evaluate = async (expression, awaitPromise = false) => {
      const result = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true, userGesture: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || "Pathbuilder page evaluation failed.");
      return result.result?.value;
    };
    await send("Page.enable"); await send("Runtime.enable");
    await send("Page.navigate", { url: `https://pathbuilder2e.com/launch.html?build=${encodeURIComponent(buildId)}` });
    let launchText = "";
    for (let i = 0; i < 180; i++) { launchText = await evaluate("document.body?.innerText || ''"); if (launchText.includes("Click to open this character build")) break; await new Promise(r => setTimeout(r, 500)); }
    if (!launchText.includes("Click to open this character build")) {
      const state = await evaluate("JSON.stringify({title:document.title,url:location.href,text:(document.body?.innerText||'').slice(0,400)})");
      if (/Beveiliging wordt geverifieerd|checking your browser|verify you are human|security service/i.test(state || "")) {
        throw new Error("Pathbuilder requires browser verification. Complete the check in the Chrome window, then retry the import.");
      }
      throw new Error(`Pathbuilder did not render the shared build page. Browser state: ${state || "unavailable"}`);
    }
    await evaluate("(() => { const nodes=[...document.querySelectorAll('a,button,[role=button],div,span')].filter(el=>/Click to open this character build/i.test(el.innerText||'')); nodes.sort((a,b)=>(a.innerText||'').length-(b.innerText||'').length); const target=nodes[0]; if(!target) return false; (target.closest('a,button,[role=button]')||target).click(); return true; })()");
    let bodyText = "";
    for (let i = 0; i < 140; i++) {
      bodyText = await evaluate("document.body?.innerText || ''");
      if (/would like permission to save character information/i.test(bodyText)) {
        await evaluate("(() => { const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Accept'); b?.click(); return Boolean(b); })()");
      } else if (/Character Name|Commander DC|\bPerception\b/.test(bodyText) && !/Loading Data|^Loading\s*$/m.test(bodyText)) break;
      await new Promise(r => setTimeout(r, 200));
    }
    const scraped = await evaluate(`(async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      const collect=()=>({title:document.title,text:document.body?.innerText||'',sheet:document.querySelector('.tabbed-area')?.innerText||'',textareas:[...document.querySelectorAll('.tabbed-area textarea')].map(e=>e.value),portrait:document.querySelector('img.portrait')?.src||document.querySelector('[class*=portrait] img')?.src||'',heroPoints:document.querySelectorAll('img[alt="Available Hero Point"]').length,
        featPlan:[...document.querySelectorAll('[id="id_parent_feats"]')].map(e=>e.innerText),
        freePlan:[...document.querySelectorAll('[id="id_parent_free"]')].map(e=>e.innerText)});
      const result={overview:collect(),tabs:{}};
      for(const name of ['Defense','Gear','Spells','Pets','Details','Feats','Actions']){
        const target=[...document.querySelectorAll('button,[role=tab],a,div,span')].find(e=>e.children.length<3&&e.innerText?.trim()===name);
        if(target){(target.closest('button,[role=tab],a')||target).click();await wait(180);result.tabs[name]=collect();}
      }
      return result;
    })()`, true);
    if (!scraped?.overview?.text || !/Character Name|Commander DC|\bPerception\b/.test(scraped.overview.text)) {
      throw new Error("Pathbuilder opened, but its character sheet did not finish loading. Confirm that the share link is public and try again.");
    }
    return { success: true, scraped: true, buildId, ...scraped };
  } finally {
    try { socket?.close(); } catch {}
    // Let Chromium close its files before removing the temporary profile. On
    // Windows, Crashpad can keep its active metrics file locked briefly after
    // the browser process receives a termination signal.
    try { await new Promise(resolveClose => { if (child.exitCode !== null) return resolveClose(); const timer = setTimeout(resolveClose, 1800); child.once("close", () => { clearTimeout(timer); resolveClose(); }); child.kill(); }); } catch {}
    await rm(profileDir, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 }).catch(() => {});
  }
}

createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (pathname === "/api/pdf-import" && request.method === "POST") {
    try {
      if (!/application\/pdf/i.test(request.headers["content-type"] || "")) throw new Error("Choose a PDF file to import.");
      const bytes = await readPdfRequest(request);
      if (!bytes.subarray(0, 5).toString("ascii").startsWith("%PDF-")) throw new Error("That file is not a readable PDF.");
      const parsed = await extractPdfFields(bytes);
      if (!Object.keys(parsed.fields || {}).length) throw new Error("This PDF has no fillable form fields. Use a filled Pathfinder 2e character sheet PDF.");
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ success: true, ...parsed }));
    } catch (error) {
      response.writeHead(422, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ success: false, error: `Could not import this PDF: ${error.message}` }));
    }
    return;
  }
  if (pathname === "/api/pathbuilder-build") {
    const buildId = new URL(request.url, "http://localhost").searchParams.get("id") ?? "";
    if (!/^\d+$/.test(buildId)) {
      response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ success: false, error: "A numeric Pathbuilder build ID is required." }));
      return;
    }
    try {
      const scraped = await scrapePathbuilderBuild(buildId);
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify(scraped));
    } catch (error) {
      response.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ success: false, error: `Could not reach Pathbuilder: ${error.message}` }));
    }
    return;
  }
  if (pathname === "/strait-navigation") {
    response.writeHead(308, { Location: "/strait-navigation/" }).end();
    return;
  }
  const relativePath = pathname === "/" ? "index.html" : pathname === "/strait-navigation/" ? "strait-navigation/index.html" : pathname.slice(1);
  const filePath = normalize(join(root, relativePath));
  if (!filePath.startsWith(root)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, { "Content-Type": mimeTypes[extname(filePath)] ?? "application/octet-stream" });
    response.end(content);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(Number(process.env.PORT ?? 4174), "127.0.0.1", () => {
  console.log(`Item browser ready at http://127.0.0.1:${process.env.PORT ?? 4174}`);
});
