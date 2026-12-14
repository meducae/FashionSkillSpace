import { access } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium, type BrowserContext, type Page, type Route } from "@playwright/test";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import { closeDb, getDb } from "@/server/db";
import { versionPreviews, versions } from "@/server/db/schema";
import { dbFile } from "@/server/env";
import { attachPreviewImages } from "@/server/services/assets";
import { getBlobStore, type BlobStore } from "@/server/storage/blobs";

const timeoutMs = 90_000;
const size = 1024;
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

function options() {
  const { values } = parseArgs({ options: {
    seeded: {type:"boolean"}, "data-dir": {type:"string"}, "base-url": {type:"string"},
    "only-missing": {type:"boolean"}, limit: {type:"string"},
  }});
  if (!values.seeded || !values["data-dir"] || !values["base-url"])
    throw new Error("Usage: tsx scripts/3d-render-previews.ts --seeded --data-dir DIR --base-url http://127.0.0.1:3006 [--only-missing] [--limit N]");
  const url = new URL(values["base-url"]);
  if (url.protocol !== "http:" || !["127.0.0.1","localhost","[::1]"].includes(url.hostname) || url.username || url.password)
    throw new Error("Use a local HTTP development server for seeded previews");
  return { origin:url.origin, dir:path.resolve(values["data-dir"]), missing:!!values["only-missing"],
    limit:z.coerce.number().int().positive().safe().optional().parse(values.limit) };
}

async function renderVersion(page:Page, origin:string, state:DesignState, blobs:BlobStore) {
  const fixtureUrl = origin + "/internal/render/fixture";
  const hashes = new Set([state.base.blobHash, ...state.accessories.filter(a=>a.visible).map(a=>a.blobHash)]);
  const fixture = (route:Route) => route.fulfill({json:state, headers:{"Cache-Control":"no-store"}});
  const serveBlob = async (route:Route) => {
    const hash = new URL(route.request().url()).pathname.slice("/api/blobs/".length);
    if (!hashes.has(hash)) { await route.fulfill({status:404}); return; }
    try {
      const bytes = await blobs.read(hash);
      await route.fulfill({body:bytes,contentType:"model/gltf-binary",headers:{"Content-Length":String(bytes.length)}});
    } catch (error) {
      console.error("Asset read failed:",message(error));
      if (!page.isClosed()) await route.fulfill({status:404}).catch(()=>{});
    }
  };

  // These handlers exist only in this local page. Even a large state uses the same short URL.
  await page.route(fixtureUrl, fixture);
  await page.route(origin + "/api/blobs/*", serveBlob);
  try {
    const url = new URL("/internal/render",origin);
    url.search = new URLSearchParams({fixture:"seed-preview", batch:"1", size:String(size)}).toString();
    const response = await page.goto(url.toString(), {waitUntil:"domcontentloaded"});
    if (!response?.ok()) throw new Error("Render page returned HTTP " + response?.status());
    await page.waitForFunction(() => window.__ATELIER_READY__ || window.__ATELIER_ERROR__);
    const encoded = await page.evaluate(async (resolution) => {
      if (window.__ATELIER_ERROR__) throw new Error(window.__ATELIER_ERROR__);
      const api = window.__ATELIER_API__;
      if (!api) throw new Error("Render page did not expose the capture API");
      const images = await api.captureViews({views:["front","back","three_quarter"],size:resolution,background:"transparent"});
      return Promise.all(images.map(async ({view,blob}) => {
        const data = await new Promise<string>((resolve,reject)=>{
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        return {view,data};
      }));
    },size);
    return encoded.map(({view,data}) => ({view,bytes:Buffer.from(data,"base64")}));
  } finally {
    if (!page.isClosed()) await page.unrouteAll({behavior:"ignoreErrors"});
  }
}

async function renderWithDeadline(page:Page, origin:string, state:DesignState, blobs:BlobStore) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([renderVersion(page,origin,state,blobs),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("Rendering exceeded the 90-second version deadline")),timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}

async function main() {
  const opts=options();
  process.env.ATELIER_DATA_DIR=opts.dir;
  await access(dbFile()); // Catch a mistyped directory before getDb() creates an empty database.
  const db=getDb(), blobs=getBlobStore(), ctx={db,blobs,now:()=>new Date(),publish:()=>{}};
  const rows=db.select({id:versions.id,state:versions.state}).from(versions)
    .where(eq(versions.isSeed,true)).orderBy(versions.designId,versions.number).all();
  const existing=new Map<string,Set<string>>();
  for (const {versionId,view} of db.select({versionId:versionPreviews.versionId,view:versionPreviews.view}).from(versionPreviews).all()) {
    const views=existing.get(versionId) ?? new Set<string>();
    views.add(view); existing.set(versionId,views);
  }
  const eligible=rows.filter(row=>{
    const views=existing.get(row.id);
    return !views || (!opts.missing && ["front","back","three_quarter"].some(view=>!views.has(view)));
  });
  const queue=eligible.slice(0,opts.limit ?? eligible.length);
  let skipped=rows.length-queue.length;
  const failures:{id:string; reason:string}[]=[];
  let rendered=0;
  let context: BrowserContext | undefined;
  const browser=queue.length ? await chromium.launch({channel:"chrome",headless:true,
    args:["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist"]}) : undefined;
  try {
    if(browser) context=await browser.newContext({viewport:{width:size,height:size},deviceScaleFactor:1,
      reducedMotion:"reduce",serviceWorkers:"block"});
    let page:Page | undefined;
    for(const row of queue) {
      try {
        const state=designStateSchema.parse(JSON.parse(row.state));
        page ??= await context!.newPage();
        const images=await renderWithDeadline(page,opts.origin,state,blobs);
        // Preview attachments are insert-only. Re-check after rendering in case another job finished.
        const attached=new Set(db.select({view:versionPreviews.view}).from(versionPreviews)
          .where(eq(versionPreviews.versionId,row.id)).all().map(entry=>entry.view));
        const missing=images.filter(image=>!attached.has(image.view));
        if (!missing.length || (opts.missing && attached.size)) { skipped++; continue; }
        await attachPreviewImages(ctx,row.id,missing);
        rendered++;
        console.log("Rendered",row.id);
      } catch(error) {
        const reason=message(error);
        failures.push({id:row.id,reason});console.error("Failed",row.id,reason);
        // Closing the failed page also cancels any outstanding capture or fixture requests.
        await page?.close().catch(()=>{});page=undefined;
      }
    }
  } finally { await browser?.close(); }
  console.log(JSON.stringify({rendered,skipped,alreadyHavePreviews:rows.length-eligible.length,
    beyondLimit:eligible.length-queue.length,failed:failures.length,failures},null,2));
  if(failures.length) process.exitCode=1;
}

main().catch(error=>{console.error(message(error));process.exitCode=1;}).finally(closeDb);
