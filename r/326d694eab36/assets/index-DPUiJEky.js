(() => {
  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/📐️policy/🟦️.ts */
  var STATIC_SITE_PART_BYTES = 20 * 1024 * 1024;
  function staticSitePartSizeV1(bytes) {
    return typeof bytes === "number" && Number.isSafeInteger(bytes) && bytes >= 1 && bytes <= STATIC_SITE_PART_BYTES;
  }
  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🔌️plugin/🌐️browser-bundle/📦️distribution/🗜️packed/🧬️schema/🔣️.json */
  var __️_default = {
    $schema: "http://json-schema.org/draft-07/schema#",
    $id: "https://json.schemas.assets.semio-tech.com/os/plugin/browser-bundle/distribution/packed.json",
    title: "Semio Packed Site Files",
    $ref: "#/$defs/PackedManifestV1",
    $defs: {
      PackedSitePolicyV1: {
        const: {
          manifestFile: "🧾️packed.json",
          manifestSchema: "semio.web.packed-files/v1",
          channel: "semio.packed-load.v1",
          cachePrefix: "semio-packed/",
          partBytes: 8388608,
          parallelParts: 3,
          attempts: 5,
          retryDelayMs: 500,
          stallMs: 30000,
          cacheReadMs: 100,
          minimumPackedBytes: 1048576,
          hostFileBytes: 1e8,
          hostSiteBytes: 1e9
        }
      },
      Sha256: { type: "string", pattern: "^[a-f0-9]{64}$" },
      PackedPartV1: {
        type: "object",
        additionalProperties: false,
        required: ["path", "bytes", "sha256"],
        properties: { path: { type: "string", minLength: 1 }, bytes: { type: "integer", minimum: 1 }, sha256: { $ref: "#/$defs/Sha256" } }
      },
      PackedFileV1: {
        type: "object",
        additionalProperties: false,
        required: ["path", "bytes", "sha256", "encoding", "encodedBytes", "parts"],
        properties: {
          path: { type: "string", minLength: 1 },
          bytes: { type: "integer", minimum: 1 },
          sha256: { $ref: "#/$defs/Sha256" },
          encoding: { const: "gzip" },
          encodedBytes: { type: "integer", minimum: 1 },
          parts: { type: "array", minItems: 1, items: { $ref: "#/$defs/PackedPartV1" } }
        }
      },
      PackedManifestV1: {
        type: "object",
        additionalProperties: false,
        required: ["schema", "files"],
        properties: { schema: { const: "semio.web.packed-files/v1" }, files: { type: "array", items: { $ref: "#/$defs/PackedFileV1" } } }
      },
      PackedLoadStage: { enum: ["loading", "unpacking", "preparing", "ready", "failed", "cancelled"] },
      PackedLoadCode: { enum: ["missing", "corrupt", "incomplete", "network", "insecure", "compile", "cancelled"] }
    }
  };

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🔌️plugin/🌐️browser-bundle/📦️distribution/🗜️packed/📥️loader/🟦️.ts */
  var PACKED_LOAD_SCOPE_PREFIX = "semio-packed:";

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🛰️routes/🟦️.ts */
  var STATIC_SITE_DATABASE = "semio-static-store";
  var STATIC_SITE_PARTS_CACHE = "semio-parts";
  var LIMIT = 256 * 1024 * 1024;
  var STORES = ["documents", "owners", "blobs"];
  function staticSitePartDigestV1(path) {
    return /^(?:\/r\/[a-f0-9]{12})?\/semio-parts\/([a-f0-9]{64})\.gzpart$/u.exec(path)?.[1];
  }
  function staticSitePartCacheV1(path) {
    const name = path.startsWith("/r/") ? "semio-versioned-parts" : STATIC_SITE_PARTS_CACHE;
    return { name, key: path.replace(/^\/r\/[a-f0-9]{12}(?=\/semio-parts\/)/u, "") };
  }
  async function openStaticSitePartCacheV1(scope, name) {
    try {
      return await scope.caches?.open(name);
    } catch {
      return;
    }
  }
  function staticSitePartDigestRequiredV1(part) {
    const expected = staticSitePartDigestV1(part.path);
    if (!expected)
      throw new Error(`Invalid static site part address: ${part.path}`);
    if (!staticSitePartSizeV1(part.bytes))
      throw new Error(`Invalid static site part size: ${part.path}`);
    return expected;
  }
  async function readStaticSitePartV1(part, response, progress, crypto2 = globalThis.crypto, signal) {
    if (!response.ok || !response.body)
      throw new Error(`Static site part ${part.path} answered ${response.status} without a usable body`);
    const expected = staticSitePartDigestRequiredV1(part);
    const reader = response.body.getReader();
    let bytes = 0, body;
    const cancel = () => {
      reader.cancel(signal?.reason).catch(() => {
        return;
      });
    };
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      if (signal?.aborted)
        cancel();
      signal?.throwIfAborted();
      body = new Uint8Array(part.bytes);
      for (let step = await reader.read();!step.done; step = await reader.read()) {
        signal?.throwIfAborted();
        if (step.value.byteLength > part.bytes - bytes) {
          const error = new Error(`Static site part exceeds its declared size: ${part.path}`);
          reader.cancel(error).catch(() => {
            return;
          });
          throw error;
        }
        body.set(step.value, bytes);
        bytes += step.value.byteLength;
        progress?.(step.value.byteLength);
      }
      signal?.throwIfAborted();
    } finally {
      signal?.removeEventListener("abort", cancel);
      reader.releaseLock();
    }
    if (bytes !== part.bytes)
      throw new Error(`Invalid static site part size: ${part.path}`);
    const digest = new Uint8Array(await crypto2.subtle.digest("SHA-256", body.buffer));
    signal?.throwIfAborted();
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (hex !== expected)
      throw new Error(`Invalid static site part checksum: ${part.path}`);
    return new Blob([body.buffer]);
  }
  async function cachedStaticSitePartV1(part, cache, signal, crypto2 = globalThis.crypto) {
    signal.throwIfAborted();
    staticSitePartDigestRequiredV1(part);
    const { key } = staticSitePartCacheV1(part.path);
    const held = await cache?.match(key).catch(() => {
      return;
    });
    signal.throwIfAborted();
    if (!held)
      return;
    try {
      const body = await readStaticSitePartV1(part, held, undefined, crypto2, signal);
      signal.throwIfAborted();
      return new Response(body, { status: held.status, statusText: held.statusText, headers: held.headers });
    } catch {
      signal.throwIfAborted();
      await cache?.delete(key).catch(() => false);
      signal.throwIfAborted();
      return;
    }
  }

  class Refusal extends Error {
    status;
    constructor(status) {
      super(`refused ${status}`);
      this.status = status;
    }
  }
  function splitRoutePath(path) {
    try {
      return decodeURIComponent(path);
    } catch {
      return;
    }
  }
  function installStaticRoutesV1(site, scope = globalThis) {
    if (scope.__semioRoutes)
      return;
    scope.__semioStaticDocumentStorage = site.documentStorage;
    const network = scope.fetch.bind(scope), seen = new Map;
    const splitFiles = new Map;
    for (const file of site.files) {
      const path = splitRoutePath(file.path);
      if (path !== undefined && !splitFiles.has(path))
        splitFiles.set(path, file);
    }
    const splitFile = (pathname) => {
      const path = splitRoutePath(pathname);
      return path === undefined ? undefined : splitFiles.get(path);
    };
    const releases = [...new Set(site.entries.flatMap((entry) => /^\/r\/([a-f0-9]{12})\//u.exec(entry)?.[1] ?? []))];
    scope.__semioRoutes = (url) => url.origin === scope.location.origin && (splitFile(url.pathname) !== undefined || releases.some((release) => url.pathname.startsWith(`/r/${release}/`)));
    const empty = (status) => new Response(null, { status, headers: { "cache-control": "no-store" } });
    const bytes = (body, type) => new Response(body, { status: 200, headers: { "content-type": type, "cache-control": "no-store" } });
    const json = (status, body) => new Response(`${JSON.stringify(body)}
`, { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    const open = () => new Promise((resolve, reject) => {
      const request = scope.indexedDB.open(STATIC_SITE_DATABASE, 1);
      request.onupgradeneeded = () => {
        for (const name of STORES)
          request.result.createObjectStore(name);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    async function transact(mode, body) {
      const database = await open();
      try {
        return await new Promise((resolve, reject) => {
          const transaction = database.transaction(STORES, mode, { durability: "strict" });
          let answer, complete = false, finished = false;
          const finish = () => {
            if (complete && finished)
              resolve(answer);
          };
          transaction.oncomplete = () => {
            complete = true;
            finish();
          };
          transaction.onabort = () => reject(transaction.error ?? new DOMException("transaction aborted", "AbortError"));
          const store = {
            get: (name, key) => new Promise((ready, fail) => {
              const request = transaction.objectStore(name).get(key);
              request.onsuccess = () => ready(request.result);
              request.onerror = () => fail(request.error ?? new Error("IndexedDB read failed"));
            }),
            put: (name, key, value) => void transaction.objectStore(name).put(value, key),
            refuse: (status) => {
              throw new Refusal(status);
            }
          };
          Promise.resolve().then(() => body(store)).then((value) => {
            answer = value;
            finished = true;
            finish();
          }, (error) => {
            try {
              transaction.abort();
            } catch {}
            reject(error);
          });
        });
      } finally {
        database.close();
      }
    }
    const unchanged = (key, row) => (seen.get(key) ?? 0) === (row?.revision ?? 0);
    async function backbone(request, url) {
      const uri = url.searchParams.get("uri");
      if (!uri)
        return empty(400);
      const report = url.pathname.slice("/semio-backbone/".length);
      if (report === "aside")
        return request.method === "GET" ? json(200, []) : empty(405);
      if (report === "opened" || report === "failed" || report === "cancelled")
        return request.method === "POST" ? empty(204) : empty(405);
      const key = `${uri}
${url.searchParams.get("documentId") ?? "studio"}`;
      const prefix = "/semio-backbone/canonical-bootstrap/";
      const action = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : null;
      if (action === null && request.method === "GET") {
        const found = await transact("readonly", async (store) => ({ owner: await store.get("owners", key), row: await store.get("documents", key) }));
        seen.set(key, found.row?.revision ?? 0);
        const hidden = found.owner && found.owner.state !== "generic" && found.owner.state !== "published";
        return found.row && !hidden ? bytes(found.row.body, "application/octet-stream") : empty(204);
      }
      const body = await request.blob();
      if (body.size > LIMIT)
        return empty(413);
      if (action === null && request.method === "PUT") {
        const revision = await transact("readwrite", async (store) => {
          const owner = await store.get("owners", key), row = await store.get("documents", key);
          if (owner?.state === "reserved" || owner?.state === "published" || !unchanged(key, row))
            store.refuse(409);
          const next = (row?.revision ?? 0) + 1;
          if (owner?.state === "retired")
            store.put("owners", key, { epoch: owner.epoch, state: "generic" });
          store.put("documents", key, { revision: next, body });
          return next;
        });
        seen.set(key, revision);
        return bytes(new Uint8Array, "application/octet-stream");
      }
      if (action === "reserve" && request.method === "POST") {
        const capability = Array.from(scope.crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
        const epoch = await transact("readwrite", async (store) => {
          const owner = await store.get("owners", key);
          if (!unchanged(key, await store.get("documents", key)))
            store.refuse(409);
          const next = (owner?.epoch ?? 0) + 1;
          store.put("owners", key, { epoch: next, capability, state: "reserved" });
          return next;
        });
        return json(201, { schema: "semio.backbone.canonical-bootstrap-folder-mirror-owner/v1", epoch, capability });
      }
      const steps = { stage: "PUT", publish: "POST", retire: "POST" };
      if (action === null || steps[action] !== request.method)
        return empty(405);
      const epoch = Number(request.headers.get("x-semio-canonical-bootstrap-epoch"));
      const capability = (request.headers.get("authorization") ?? "").replace(/^SemioFolderBootstrap /u, "");
      const revision = await transact("readwrite", async (store) => {
        const owner = await store.get("owners", key);
        if (!owner || owner.epoch !== epoch || owner.capability !== capability || (action === "retire" ? owner.state !== "reserved" && owner.state !== "published" : owner.state !== "reserved"))
          return store.refuse(409);
        if (action === "stage")
          store.put("owners", key, { ...owner, archive: body });
        if (action === "retire")
          store.put("owners", key, { epoch, capability, state: "retired" });
        if (action !== "publish")
          return;
        if (!owner.archive)
          return store.refuse(409);
        const row = await store.get("documents", key), next = (row?.revision ?? 0) + 1;
        store.put("documents", key, { revision: next, body: owner.archive });
        store.put("owners", key, { epoch, capability, state: "published" });
        return next;
      });
      if (revision !== undefined)
        seen.set(key, revision);
      return empty(204);
    }
    async function blob(request, url) {
      if (request.method === "PUT") {
        const hash = url.searchParams.get("hash");
        if (!hash)
          return json(422, { code: "blob.hash-mismatch" });
        const body = await request.blob(), type = url.searchParams.get("mediaType") ?? "application/octet-stream";
        await transact("readwrite", async (store) => {
          if (!await store.get("blobs", hash))
            store.put("blobs", hash, { type, body });
        });
        return json(200, { hash });
      }
      if (request.method !== "GET")
        return empty(405);
      const hash = url.pathname.slice("/semio-blob/".length);
      if (!hash)
        return empty(400);
      const row = await transact("readonly", (store) => store.get("blobs", hash));
      return row ? bytes(row.body, row.type) : empty(404);
    }
    let cacheWriting = false;
    let cacheWaiting;
    function runCachePart(task) {
      cacheWriting = true;
      Promise.resolve().then(task).catch(() => {
        return;
      }).finally(() => {
        const next = cacheWaiting;
        cacheWaiting = undefined;
        if (next) {
          next.signal.removeEventListener("abort", next.cancel);
          runCachePart(next.run);
        } else
          cacheWriting = false;
      });
    }
    function cachePart(cache, key, verified, signal) {
      if (cacheWriting && cacheWaiting)
        return;
      const copy = verified.clone();
      const task = async () => {
        if (signal.aborted) {
          copy.body?.cancel().catch(() => {
            return;
          });
          return;
        }
        await cache.put(key, copy);
      };
      if (!cacheWriting) {
        runCachePart(task);
        return;
      }
      const waiting = { run: task, signal, cancel: () => {
        signal.removeEventListener("abort", waiting.cancel);
        if (cacheWaiting !== waiting)
          return;
        cacheWaiting = undefined;
        copy.body?.cancel().catch(() => {
          return;
        });
      } };
      cacheWaiting = waiting;
      signal.addEventListener("abort", waiting.cancel, { once: true });
      if (signal.aborted)
        waiting.cancel();
    }
    async function part(row, signal, progress) {
      const { path } = row;
      const { name, key } = staticSitePartCacheV1(path);
      const cache = await openStaticSitePartCacheV1(scope, name);
      const held = await cachedStaticSitePartV1(row, cache, signal, scope.crypto);
      if (held) {
        progress?.(row.bytes);
        return held;
      }
      const payload = await readStaticSitePartV1(row, await network(path, { signal }), progress, scope.crypto, signal);
      signal.throwIfAborted();
      const verified = new Response(payload, { headers: { "content-type": "application/gzip" } });
      if (cache && !signal.aborted)
        cachePart(cache, key, verified, signal);
      return verified;
    }
    const demand = new Set;
    let channel;
    const listen = () => {
      const name = scope.name;
      if (channel || typeof name !== "string" || !name.startsWith(PACKED_LOAD_SCOPE_PREFIX) || name.length === PACKED_LOAD_SCOPE_PREFIX.length || typeof scope.BroadcastChannel !== "function")
        return channel;
      try {
        channel = new scope.BroadcastChannel(__️_default.$defs.PackedSitePolicyV1.const.channel + ":" + name.slice(PACKED_LOAD_SCOPE_PREFIX.length));
      } catch {
        return;
      }
      channel.onmessage = (event) => {
        if (event.data?.kind === "cancel")
          for (const owner of demand)
            owner.abort();
      };
      return channel;
    };
    function joined(file, requestSignal) {
      const cancellation = new AbortController;
      const signal = AbortSignal.any([requestSignal, cancellation.signal]);
      const progressChannel = file.load === "on-demand" ? listen() : undefined;
      const fileId = progressChannel ? file.path + "#" + scope.crypto.randomUUID() : file.path;
      const totalBytes = file.parts.reduce((sum, row) => sum + row.bytes, 0);
      let loadedBytes = 0, unpackedBytes = 0, terminal = false, reportedAt = 0;
      let lastStage;
      const report = (stage, code) => {
        if (!progressChannel)
          return;
        const now = Date.now();
        if ((stage === "loading" || stage === "unpacking") && stage === lastStage && now - reportedAt < 100)
          return;
        lastStage = stage;
        reportedAt = now;
        const event = { kind: "load", file: fileId, stage, loadedBytes, totalBytes, unpackedBytes, sizeBytes: file.bytes, ...code ? { code } : {} };
        try {
          progressChannel.postMessage(event);
        } catch {}
      };
      const finish = (stage, code) => {
        if (terminal)
          return;
        terminal = true;
        signal.removeEventListener("abort", aborted);
        demand.delete(cancellation);
        report(stage, code);
      };
      let output;
      const aborted = () => {
        finish("cancelled", "cancelled");
        output?.cancel(signal.reason).catch(() => {
          return;
        });
      };
      if (progressChannel) {
        demand.add(cancellation);
        report("loading");
      }
      signal.addEventListener("abort", aborted, { once: true });
      if (signal.aborted)
        aborted();
      let index = 0, reader;
      const parts = new ReadableStream({
        async pull(controller) {
          for (;; ) {
            signal.throwIfAborted();
            if (!reader) {
              if (index === file.parts.length)
                return controller.close();
              reader = (await part(file.parts[index++], signal, (bytes) => {
                loadedBytes += bytes;
                report("loading");
              })).body.getReader();
            }
            const step = await reader.read();
            signal.throwIfAborted();
            if (!step.done)
              return controller.enqueue(step.value);
            reader.releaseLock();
            reader = undefined;
          }
        },
        cancel(reason) {
          cancellation.abort(reason);
          return reader?.cancel(reason);
        }
      });
      const decoded = file.encoding === "identity" ? parts : parts.pipeThrough(new DecompressionStream("gzip"));
      output = decoded.getReader();
      const body = new ReadableStream({
        async pull(controller) {
          try {
            signal.throwIfAborted();
            const step = await output.read();
            signal.throwIfAborted();
            if (step.done) {
              finish("ready");
              controller.close();
              return;
            }
            unpackedBytes += step.value.byteLength;
            report("unpacking");
            controller.enqueue(step.value);
          } catch (error) {
            finish(signal.aborted ? "cancelled" : "failed", signal.aborted ? "cancelled" : "network");
            controller.error(error);
          }
        },
        cancel(reason) {
          cancellation.abort(reason);
          return output?.cancel(reason);
        }
      });
      return new Response(body, { headers: { "content-type": file.type } });
    }
    const failed = (error) => error instanceof Refusal ? empty(error.status) : error?.name === "QuotaExceededError" ? json(507, { code: "storage.full" }) : new Response(String(error), { status: 500 });
    function local(url) {
      if (url.origin !== scope.location.origin)
        return;
      if (site.documentStorage !== "application") {
        if (url.pathname === "/semio-backbone" || url.pathname.startsWith("/semio-backbone/"))
          return (request) => backbone(request, url).catch(failed);
        if (url.pathname === "/semio-blob" || url.pathname.startsWith("/semio-blob/"))
          return (request) => blob(request, url).catch(failed);
      }
      const file = splitFile(url.pathname);
      return file ? async (request) => joined(file, request.signal) : undefined;
    }
    scope.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input), scope.location.href);
      const answer = local(url);
      return answer ? answer(new Request(input instanceof Request ? input : url, init)) : network(input, init);
    };
  }

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🛰️routes/🚪️install/🟦️.ts */
  installStaticRoutesV1({ version: 1, files: [{ path: "/r/326d694eab36/%F0%9F%94%8C%EF%B8%8Fplugin-modules/%F0%9F%8F%9B%EF%B8%8Farchitect/semio_hub_architect_component.core.wasm.gz.bin", load: "startup", type: "application/octet-stream", encoding: "identity", bytes: 52925745, sha256: "e123578f8d3f4863c2ebd763d9b801757a19b548979376a6d1d9037de5b50e8d", parts: [{ path: "/r/326d694eab36/semio-parts/1ae8c5ab6960234e39ca3a6c1b75d2158bd9662793914df8e1bb494d62efb2c3.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/206f1ce41c8295c3173f2568b2acbf07607756177f7e912c57c738fd2b2e939e.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/0a3fd9e7f767fda5c12e11dfc74c2bdb7d75acf3bc3ca6dfc8177fff136f979f.gzpart", bytes: 10982705 }] }], entries: ["/r/326d694eab36/assets/index-DPUiJEky.js"], documentStorage: "application" });
})();

const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./🟦️-gaRQ-Cm_.js","./🟦️-G7j2Z3ah.js","./🟦️-Cw0_xOjW.js","./🟦️-CmParEWc.js","./🟦️-BnuhLJ6X.css","./🟦️-D4k68FxD.js","./🟦️--b8GrhpH.js"])))=>i.map(i=>d[i]);
import{p as A,a as P,M as w,b as f,m as u,c as T,d as h,e as v}from"./🟦️--b8GrhpH.js";import{_ as x}from"./🟦️-G7j2Z3ah.js";import{r as C}from"./🟦️-CmParEWc.js";const L=[{kindId:"s.stdio.las.standard.1-0.representation.document",shortId:"las",aliases:[],mimes:["application/vnd.las"],extensions:[".las"],artifactRef:"s.stdio.las@1.0/*"},{kindId:"s.stdio.html.standard.5.representation.document",shortId:"html",aliases:[],mimes:["text/html"],extensions:[".html",".htm"],artifactRef:"s.stdio.html@5/*"},{kindId:"s.stdio.epw.standard.energyplus.representation.document",shortId:"epw",aliases:[],mimes:[],extensions:[".epw"],artifactRef:"s.stdio.epw@energyplus/*"},{kindId:"s.stdio.zip.standard.2-0.representation.document",shortId:"zip",aliases:[],mimes:["application/zip"],extensions:[".zip"],artifactRef:"s.stdio.zip@2.0/*"},{kindId:"s.stdio.gif.standard.89a.representation.document",shortId:"gif",aliases:[],mimes:["image/gif"],extensions:[".gif"],artifactRef:"s.stdio.gif@89a/*",revisions:[{kindId:"s.stdio.gif.standard.89a.representation.document",artifactRef:"s.stdio.gif@89a/*",sniff:{window:6,contains:["GIF89a"]}},{kindId:"s.stdio.gif.standard.87a.representation.document",artifactRef:"s.stdio.gif@87a/*",sniff:{window:6,contains:["GIF87a"]}}]},{kindId:"s.stdio.mp4.standard.isobmff.representation.document",shortId:"mp4",aliases:[],mimes:["video/mp4"],extensions:[".mp4"],artifactRef:"s.stdio.mp4@isobmff/*"},{kindId:"s.stdio.svg.standard.1-1.representation.document",shortId:"svg",aliases:[],mimes:["image/svg+xml"],extensions:[".svg"],artifactRef:"s.stdio.svg@1.1/*"},{kindId:"s.stdio.mp3.standard.mpeg1-layer3.representation.document",shortId:"mp3",aliases:[],mimes:["audio/mpeg"],extensions:[".mp3"],artifactRef:"s.stdio.mp3@mpeg1-layer3/*"},{kindId:"s.stdio.ifc.standard.4.representation.document",shortId:"ifc",aliases:[],mimes:["application/x-ifc"],extensions:[".ifc"],artifactRef:"s.stdio.ifc@4/*",revisions:[{kindId:"s.stdio.ifc.standard.4.representation.document",artifactRef:"s.stdio.ifc@4/*",sniff:{window:4096,contains:["'IFC4'"]}},{kindId:"s.stdio.ifc.standard.2x3.representation.document",artifactRef:"s.stdio.ifc@2x3/*",sniff:{window:4096,contains:["'IFC2X3'"]}},{kindId:"s.stdio.ifc.standard.4x3.representation.document",artifactRef:"s.stdio.ifc@4x3/*",sniff:{window:4096,contains:["'IFC4X3"]}}]},{kindId:"s.stdio.bcf.standard.2-1.representation.document",shortId:"bcfzip",aliases:[],mimes:["application/vnd.bcf+xml"],extensions:[".bcfzip"],artifactRef:"s.stdio.bcf@2.1/*"},{kindId:"s.stdio.binary.standard.raw.representation.document",shortId:"bin",aliases:[],mimes:["application/octet-stream"],extensions:[".bin"],artifactRef:"s.stdio.binary@raw/*"},{kindId:"s.stdio.csv.standard.rfc4180.representation.document",shortId:"csv",aliases:[],mimes:["text/csv"],extensions:[".csv"],artifactRef:"s.stdio.csv@rfc4180/*"},{kindId:"s.stdio.step.standard.ap214.representation.document",shortId:"step",aliases:[],mimes:["model/step"],extensions:[".step",".stp"],artifactRef:"s.stdio.step@ap214/*"},{kindId:"s.stdio.tsv.standard.iana.representation.document",shortId:"tsv",aliases:[],mimes:["text/tab-separated-values"],extensions:[".tsv"],artifactRef:"s.stdio.tsv@iana/*"},{kindId:"s.stdio.xlsx.standard.ecma-376.representation.document",shortId:"xlsx",aliases:[],mimes:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],extensions:[".xlsx"],artifactRef:"s.stdio.xlsx@ecma-376/*",package:{mainPartContentTypes:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"],dialects:[{artifactRef:"s.stdio.xlsx@ecma-376/strict",namespace:"http://purl.oclc.org/ooxml/spreadsheetml/main"},{artifactRef:"s.stdio.xlsx@ecma-376/transitional",namespace:"http://schemas.openxmlformats.org/spreadsheetml/2006/main"}]}},{kindId:"s.stdio.pdf.standard.1-7.representation.document",shortId:"pdf",aliases:[],mimes:["application/pdf"],extensions:[".pdf"],artifactRef:"s.stdio.pdf@1.7/*",revisions:[{kindId:"s.stdio.pdf.standard.1-7.representation.document",artifactRef:"s.stdio.pdf@1.7/*",sniff:null},{kindId:"s.stdio.pdf.standard.1-4.representation.document",artifactRef:"s.stdio.pdf@1.4/*",sniff:null}]},{kindId:"s.stdio.idml.standard.8-0.representation.document",shortId:"idml",aliases:[],mimes:["application/vnd.adobe.indesign-idml-package"],extensions:[".idml"],artifactRef:"s.stdio.idml@8.0/*"},{kindId:"s.stdio.docx.standard.ecma-376.representation.document",shortId:"docx",aliases:[],mimes:["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],extensions:[".docx"],artifactRef:"s.stdio.docx@ecma-376/*"},{kindId:"s.stdio.md.standard.commonmark.representation.document",shortId:"md",aliases:[],mimes:["text/markdown"],extensions:[".md",".markdown"],artifactRef:"s.stdio.md@commonmark/*"},{kindId:"s.stdio.xml.standard.1-0.representation.document",shortId:"xml",aliases:[],mimes:["application/xml"],extensions:[".xml"],artifactRef:"s.stdio.xml@1.0/*"},{kindId:"s.stdio.png.standard.1-2.representation.document",shortId:"png",aliases:[],mimes:["image/png"],extensions:[".png"],artifactRef:"s.stdio.png@1.2/*"},{kindId:"s.stdio.jpg.standard.jfif-1-01.representation.document",shortId:"jpg",aliases:[],mimes:["image/jpeg"],extensions:[".jpg",".jpeg"],artifactRef:"s.stdio.jpg@jfif-1.01/*"},{kindId:"s.stdio.avi.standard.1-0.representation.document",shortId:"avi",aliases:[],mimes:["video/x-msvideo"],extensions:[".avi"],artifactRef:"s.stdio.avi@1.0/*"},{kindId:"s.stdio.pptx.standard.ecma-376.representation.document",shortId:"pptx",aliases:[],mimes:["application/vnd.openxmlformats-officedocument.presentationml.presentation"],extensions:[".pptx"],artifactRef:"s.stdio.pptx@ecma-376/*"},{kindId:"s.stdio.wav.standard.riff-pcm.representation.document",shortId:"wav",aliases:[],mimes:["audio/wav"],extensions:[".wav"],artifactRef:"s.stdio.wav@riff-pcm/*"},{kindId:"s.stdio.txt.standard.utf-8.representation.document",shortId:"txt",aliases:[],mimes:["text/plain"],extensions:[".txt"],artifactRef:"s.stdio.txt@utf-8/*"},{kindId:"s.stdio.stl.standard.ascii.representation.document",shortId:"stl",aliases:[],mimes:["model/stl"],extensions:[".stl"],artifactRef:"s.stdio.stl@ascii/*"},{kindId:"s.stdio.dwg.standard.ac1024.representation.document",shortId:"dwg",aliases:[],mimes:["image/vnd.dwg"],extensions:[".dwg"],artifactRef:"s.stdio.dwg@ac1024/*",revisions:[{kindId:"s.stdio.dwg.standard.ac1024.representation.document",artifactRef:"s.stdio.dwg@ac1024/*",sniff:{window:6,contains:["AC1024"]}},{kindId:"s.stdio.dwg.standard.ac1018.representation.document",artifactRef:"s.stdio.dwg@ac1018/*",sniff:{window:6,contains:["AC1018"]}}]},{kindId:"s.stdio.dxf.standard.r12.representation.document",shortId:"dxf",aliases:[],mimes:["image/vnd.dxf"],extensions:[".dxf"],artifactRef:"s.stdio.dxf@r12/*"},{kindId:"s.stdio.tiff.standard.6-0.representation.document",shortId:"tiff",aliases:[],mimes:["image/tiff"],extensions:[".tiff",".tif"],artifactRef:"s.stdio.tiff@6.0/*"},{kindId:"s.stdio.deflate.standard.rfc1950.representation.document",shortId:"zz",aliases:[],mimes:["application/zlib"],extensions:[".zz"],artifactRef:"s.stdio.deflate@rfc1950/*"},{kindId:"s.stdio.obj.standard.3-0.representation.document",shortId:"obj",aliases:[],mimes:["model/obj"],extensions:[".obj"],artifactRef:"s.stdio.obj@3.0/*"},{kindId:"s.stdio.gltf.standard.2-0.representation.document",shortId:"gltf",aliases:[],mimes:["model/gltf+json"],extensions:[".gltf"],artifactRef:"s.stdio.gltf@2.0/*"},{kindId:"s.stdio.gltf.standard.2-0.representation.binary",shortId:"glb",aliases:[],mimes:["model/gltf-binary"],extensions:[".glb"],artifactRef:"s.stdio.gltf@2.0/*"},{kindId:"s.stdio.ply.standard.1-0.representation.document",shortId:"ply",aliases:[],mimes:["model/ply"],extensions:[".ply"],artifactRef:"s.stdio.ply@1.0/*"},{kindId:"s.stdio.json.standard.rfc8259.representation.document",shortId:"json",aliases:[],mimes:["application/json"],extensions:[".json"],artifactRef:"s.stdio.json@rfc8259/*"},{kindId:"s.stdio.semio.standard.v1.representation.document",shortId:"semio",aliases:[],mimes:["application/vnd.semio"],extensions:[".semio"],artifactRef:"s.stdio.semio@v1/*"},{kindId:"s.stdio.bmp.standard.v3.representation.document",shortId:"bmp",aliases:[],mimes:["image/bmp"],extensions:[".bmp"],artifactRef:"s.stdio.bmp@v3/*"}],S={formats:L},p=S.formats,U=new Map(p.flatMap(e=>[[e.kindId,e.artifactRef],...(e.revisions??[]).map(i=>[i.kindId,i.artifactRef])])),M=new Map(p.map(e=>[e.kindId,(e.revisions??[]).flatMap(i=>i.sniff===null?[]:[{kindId:i.kindId,window:i.sniff.window,contains:i.sniff.contains}])])),j=new Map(p.flatMap(e=>e.package===void 0?[]:[[e.kindId,e.package]])),z=Object.freeze({descriptors:()=>p,artifactRefOf:e=>U.get(e),revisionsOf:e=>M.get(e)??[],packageOf:e=>j.get(e)}),D=[],N=[{pluginId:"architect",directoryName:A("🏛️architect"),packageId:"semio:architect",packageName:"semio-hub-architect-component",cratePath:"🌎️hub/🧩️compositions/🏛️architect/🧩️component/📦️packages/🦀️rust",wasmOut:"semio_hub_architect_component.wasm",role:"plugin",capabilities:["artifacts.write"],contributes:[],consumes:[],dependsOn:[],activationEvents:["on-artifact-kind:data.program","on-artifact-kind:s.architect.program","on-artifact-create:s.architect.program"],extensionPoints:[],executionMode:"isolated"}],F=[],g=P({version:1,modules:[{pluginId:"animate",directoryName:"🎞️animate"},{pluginId:"architect",directoryName:"🏛️architect"},{pluginId:"bim",directoryName:"🏬️bim"},{pluginId:"block",directoryName:"🧱️block"},{pluginId:"cad",directoryName:"📐️cad"},{pluginId:"cad-extension-aec-building",directoryName:"🏢️cad-extension-aec-building"},{pluginId:"cad-extension-aec-building-energy",directoryName:"🔥️cad-extension-aec-building-energy"},{pluginId:"cad-extension-aec-building-structure",directoryName:"🏟️cad-extension-aec-building-structure"},{pluginId:"cad-extension-spatial-shape",directoryName:"🔷️cad-extension-spatial-shape"},{pluginId:"dag",directoryName:"🕸️dag"},{pluginId:"demonstrator",directoryName:"🎪️demonstrator"},{pluginId:"draw",directoryName:"🖍️draw"},{pluginId:"energy",directoryName:"🔋️energy"},{pluginId:"fem",directoryName:"🏗️fem"},{pluginId:"flow",directoryName:"🌊️flow"},{pluginId:"flow-extension-bim",directoryName:"🏘️flow-extension-bim"},{pluginId:"flow-extension-brep",directoryName:"🧊️flow-extension-brep"},{pluginId:"flow-extension-dictionary",directoryName:"📚️flow-extension-dictionary"},{pluginId:"flow-extension-draw",directoryName:"🎨️flow-extension-draw"},{pluginId:"flow-extension-list",directoryName:"📃️flow-extension-list"},{pluginId:"flow-extension-logic",directoryName:"🔀️flow-extension-logic"},{pluginId:"flow-extension-math",directoryName:"🧮️flow-extension-math"},{pluginId:"flow-extension-primitive",directoryName:"🔤️flow-extension-primitive"},{pluginId:"flow-extension-text",directoryName:"📝️flow-extension-text"},{pluginId:"forms",directoryName:"📋️forms"},{pluginId:"gis",directoryName:"🌍️gis"},{pluginId:"imperative",directoryName:"📜️imperative"},{pluginId:"imperative-extension-control",directoryName:"🎮️imperative-extension-control"},{pluginId:"imperative-extension-effect",directoryName:"📣️imperative-extension-effect"},{pluginId:"imperative-extension-logic",directoryName:"⚖️imperative-extension-logic"},{pluginId:"imperative-extension-math",directoryName:"➕️imperative-extension-math"},{pluginId:"imperative-extension-text",directoryName:"🔡️imperative-extension-text"},{pluginId:"layout",directoryName:"📏️layout"},{pluginId:"lowpoly",directoryName:"💠️lowpoly"},{pluginId:"mathematical",directoryName:"➗️mathematical"},{pluginId:"norm",directoryName:"📕️norm"},{pluginId:"norm-energy",directoryName:"📒️norm-energy"},{pluginId:"norm-eurocode",directoryName:"📗️norm-eurocode"},{pluginId:"norm-eurocode-materials",directoryName:"📙️norm-eurocode-materials"},{pluginId:"norm-eurocode-structural",directoryName:"📓️norm-eurocode-structural"},{pluginId:"note",directoryName:"🗒️note"},{pluginId:"playbook",directoryName:"📖️playbook"},{pluginId:"playbook-module-procedural",directoryName:"⚙️playbook-module-procedural"},{pluginId:"procedural",directoryName:"🌀️procedural"},{pluginId:"process",directoryName:"🏭️process"},{pluginId:"process-extension-concrete",directoryName:"🏙️process-extension-concrete"},{pluginId:"process-extension-metal",directoryName:"🔩️process-extension-metal"},{pluginId:"process-extension-robotic",directoryName:"🤖️process-extension-robotic"},{pluginId:"process-extension-wood",directoryName:"🪓️process-extension-wood"},{pluginId:"puzzle",directoryName:"🧩️puzzle"},{pluginId:"raster",directoryName:"🖨️raster"},{pluginId:"reasoning",directoryName:"💡️reasoning"},{pluginId:"remodel",directoryName:"📸️remodel"},{pluginId:"sequence",directoryName:"🎬️sequence"},{pluginId:"shooting",directoryName:"🎥️shooting"},{pluginId:"sourcing",directoryName:"🪵️sourcing"},{pluginId:"sourcing-module-beams",directoryName:"🪜️sourcing-module-beams"},{pluginId:"sourcing-module-slabs",directoryName:"🧇️sourcing-module-slabs"},{pluginId:"sourcing-module-windows",directoryName:"🪟️sourcing-module-windows"},{pluginId:"space",directoryName:"🪐️space"},{pluginId:"stdio",directoryName:"🗄️stdio"},{pluginId:"stdio-bim",directoryName:"🏠️stdio-bim"},{pluginId:"stdio-binary",directoryName:"🔢️stdio-binary"},{pluginId:"stdio-cad",directoryName:"🛠️stdio-cad"},{pluginId:"stdio-image",directoryName:"🖼️stdio-image"},{pluginId:"stdio-media",directoryName:"🎵️stdio-media"},{pluginId:"stdio-mesh",directoryName:"🔺️stdio-mesh"},{pluginId:"stdio-office",directoryName:"💼️stdio-office"},{pluginId:"stdio-pdf",directoryName:"📘️stdio-pdf"},{pluginId:"stdio-semio",directoryName:"🧿️stdio-semio"},{pluginId:"stdio-text",directoryName:"🔠️stdio-text"},{pluginId:"trinity",directoryName:"🔱️trinity"},{pluginId:"vcs",directoryName:"🌿️vcs"},{pluginId:"wfc",directoryName:"🀄️wfc"},{pluginId:"writer",directoryName:"✒️writer"}]});N.map(e=>({pluginId:e.pluginId,moduleUrl:`${w}/${u(e.pluginId,g)}/${f}`}));const $=e=>`${w}/${u(e,g)}/${f}`,B=e=>`${T}/${u(e,g)}/${f}`,G=[{variant:"architect",pluginId:"architect",cratePath:"🌎️hub/🧩️compositions/🏛️architect/🧩️component/📦️packages/🦀️rust",compositionConfigPath:"✏️s/🧑‍💻dev/🧩️catalog/🧊️wgpu/🟦️.ts",aliases:[],ports:{react:6088,wgpu:6188},examples:["demo","demo-session"],engines:[],assets:[]}];function V(e,i,s){const o=[...N,...F],n=new Set(o.map(t=>t.pluginId)),d=h({version:1,targets:o.map(t=>({pluginId:t.pluginId,wasmOut:t.wasmOut,role:t.role,capabilities:t.capabilities,...t.role==="extension"?{extends:t.extends}:{},contributes:t.contributes,consumes:t.consumes,dependsOn:t.dependsOn,activationEvents:t.activationEvents,moduleUrl:new URL(t.role==="extension"?B(t.pluginId):$(t.pluginId),e).href})),hosts:D.filter(t=>n.has(t.pluginId)).map(t=>({pluginId:t.pluginId,landingAppId:t.landingAppId,hostAppId:t.hostAppId})),playgrounds:G.filter(t=>n.has(t.pluginId)).map(t=>({variant:t.variant,pluginId:t.pluginId,..."guests"in t?{guests:t.guests}:{},aliases:t.aliases,...t.app===void 0?{}:{app:t.app}}))},i);return{rows:d,catalog:v(d)}}const q="role",Q="example",l=8192;function X(e,i){if(e.length>l)throw new Error(`boot-query-overflow: search exceeds ${l} code units`);const s=new URLSearchParams(e).get(q);return s==="viewer"?"viewer":s==="editor"?"editor":i}function Y(e,i){if(e.length>l)throw new Error(`boot-query-overflow: search exceeds ${l} code units`);const s=new URLSearchParams(e).get(Q);return s===null||s===""?i:s}const W="semio-site";function H(e){const i=e.getElementById(W)?.textContent;if(!i)return;const s=JSON.parse(i);if(s.version!==1||!s.editors.some(a=>a.variant===s.current))throw new Error("Invalid embedded site declaration");return s}function J(e){const{built:i,playgrounds:s,search:a,site:o}=e,n=c=>s.find(m=>m.variant===c||m.aliases?.includes(c)),d=n(i)?.pluginId,t=o?.current??new URLSearchParams(a).get("plugin");if(!t||d===void 0)return i;const r=n(t);if(r?.pluginId===d)return r.variant;if(o)throw new Error(`Site editor ${t} is not a playground of the built plugin ${d}`);return i}function K(e){return{title:e.title,label:e.switcher,home:{href:"/",name:e.home},recovery:e.recovery,editors:e.editors.map(i=>({href:`/${i.variant}/`,name:i.name,purpose:i.purpose,current:i.variant===e.current}))}}async function Z(e){const i=h(e.catalogRows,e.admission),s=v(i),a=typeof document>"u"?void 0:H(document),o=J({built:e.variant,playgrounds:s.playgrounds,search:typeof window>"u"?"":window.location.search,site:a}),n=C(s,o);if(o&&n.plugins.length===0)throw new Error(`plugin-catalog-invalid: selected variant ${o} is absent`);const d=n.variant,t=n.defaultAppId,r=void 0,c=typeof window>"u"?r:X(window.location.search,r),m=void 0,k={exampleId:void 0,locale:void 0,terminology:void 0,themeId:void 0,appearance:void 0},R={exampleId:typeof window>"u"?"demo":Y(window.location.search,"demo")};if(typeof document<"u"&&document.getElementById("root")!=null){const E=n.plugins;{const[{bootFrameworkOs:_},{createFrameworkOsHostPortsV1:O}]=await Promise.all([x(()=>import("./🟦️-gaRQ-Cm_.js"),__vite__mapDeps([0,1,2,3,4]),import.meta.url),x(()=>import("./🟦️-D4k68FxD.js"),__vite__mapDeps([5,1,6,2]),import.meta.url)]);return _({catalog:i,plugin:d,plugins:E,surfaceSessionFactories:e.surfaceSessionFactories,appId:t,appRole:c,locks:k,defaults:R,brand:m,siteNavigation:a&&K(a)},{backboneWorkerFactory:e.backboneWorkerFactory,documentServices:e.documentServices,hostPorts:O(e.formatCatalog===void 0?{}:{formatCatalog:e.formatCatalog})}).catch(I=>{throw console.error("[TRACE] os-dev react boot failed",I),I})}}return{dispose(){}}}const b=new AbortController;window.addEventListener("pagehide",()=>b.abort(),{once:!0});const y={maxBytes:2097152,maxRows:512,maxEdges:4096,maxWork:65536,deadlineMs:performance.now()+3e4,now:()=>performance.now(),cancelled:()=>b.signal.aborted,progress:()=>{}},ee=await Z({formatCatalog:z,variant:"architect",admission:y,catalogRows:V(window.location.href,y).rows});window.addEventListener("pagehide",()=>ee.dispose(),{once:!0});
