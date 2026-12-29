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

class D{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,$.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_mapsession_free(e,0)}attachCanvas2d(e,t,n,i){const s=r.mapsession_attachCanvas2d(this.__wbg_ptr,e,t,n,i);if(s[1])throw d(s[0])}attachCanvas(e,t,n,i){return r.mapsession_attachCanvas(this.__wbg_ptr,e,t,n,i)}cameraJson(){let e,t;try{const n=r.mapsession_cameraJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}cameraLimitsJson(){let e,t;try{const n=r.mapsession_cameraLimitsJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}currentLodJson(){let e,t;try{const n=r.mapsession_currentLodJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}drainEventsJson(){let e,t;try{const n=r.mapsession_drainEventsJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}featureScreenJson(e,t){let n,i;try{const s=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c,b=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),l=c,g=r.mapsession_featureScreenJson(this.__wbg_ptr,s,o,b,l);return n=g[0],i=g[1],a(g[0],g[1])}finally{r.__wbindgen_free(n,i,1)}}featuresInPolygonJson(e,t){let n,i;try{const s=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c,b=r.mapsession_featuresInPolygonJson(this.__wbg_ptr,s,o,t);return n=b[0],i=b[1],a(b[0],b[1])}finally{r.__wbindgen_free(n,i,1)}}featuresInRectJson(e,t,n,i,s){let o,b;try{const l=r.mapsession_featuresInRectJson(this.__wbg_ptr,e,t,n,i,s);return o=l[0],b=l[1],a(l[0],l[1])}finally{r.__wbindgen_free(o,b,1)}}fitWorldCamera(){r.mapsession_fitWorldCamera(this.__wbg_ptr)}hasTile(e,t,n){return r.mapsession_hasTile(this.__wbg_ptr,e,t,n)!==0}hasVectorTile(e,t,n){return r.mapsession_hasVectorTile(this.__wbg_ptr,e,t,n)!==0}hitTestFeatureJson(e,t){let n,i;try{const s=r.mapsession_hitTestFeatureJson(this.__wbg_ptr,e,t);return n=s[0],i=s[1],a(s[0],s[1])}finally{r.__wbindgen_free(n,i,1)}}layerStrokeScaleJson(){let e,t;try{const n=r.mapsession_layerStrokeScaleJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}layerVisibilityJson(){let e,t;try{const n=r.mapsession_layerVisibilityJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}layerWeightSliderIdsJson(e,t){let n,i;try{const s=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c,b=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),l=c,g=r.mapsession_layerWeightSliderIdsJson(this.__wbg_ptr,s,o,b,l);return n=g[0],i=g[1],a(g[0],g[1])}finally{r.__wbindgen_free(n,i,1)}}lodScaleJson(){let e,t;try{const n=r.mapsession_lodScaleJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}lonLatAtScreenJson(e,t){let n,i;try{const s=r.mapsession_lonLatAtScreenJson(this.__wbg_ptr,e,t);return n=s[0],i=s[1],a(s[0],s[1])}finally{r.__wbindgen_free(n,i,1)}}constructor(){const e=r.mapsession_new();return this.__wbg_ptr=e,$.register(this,this.__wbg_ptr,this),this}pointerDownScreen(e,t,n){r.mapsession_pointerDownScreen(this.__wbg_ptr,e,t,n)}pointerMoveScreen(e,t){r.mapsession_pointerMoveScreen(this.__wbg_ptr,e,t)}pointerUpScreen(e,t){r.mapsession_pointerUpScreen(this.__wbg_ptr,e,t)}prefetchTilesJson(){let e,t;try{const n=r.mapsession_prefetchTilesJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}prefetchVectorTilesJson(){let e,t;try{const n=r.mapsession_prefetchVectorTilesJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}reclampCamera(){r.mapsession_reclampCamera(this.__wbg_ptr)}renderFrame(){const e=r.mapsession_renderFrame(this.__wbg_ptr);if(e[1])throw d(e[0])}rendererReady(){return r.mapsession_rendererReady(this.__wbg_ptr)!==0}setCamera(e,t,n){r.mapsession_setCamera(this.__wbg_ptr,e,t,n)}setLayerStrokeScaleJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c,i=r.mapsession_setLayerStrokeScaleJson(this.__wbg_ptr,t,n);if(i[1])throw d(i[0])}setLayerVisibilityJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c,i=r.mapsession_setLayerVisibilityJson(this.__wbg_ptr,t,n);if(i[1])throw d(i[0])}setLodMode(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.mapsession_setLodMode(this.__wbg_ptr,t,n)}setMapThemeJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c,i=r.mapsession_setMapThemeJson(this.__wbg_ptr,t,n);if(i[1])throw d(i[0])}setRenderMode(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.mapsession_setRenderMode(this.__wbg_ptr,t,n)}setSize(e,t,n){r.mapsession_setSize(this.__wbg_ptr,e,t,n)}setVectorStyle(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.mapsession_setVectorStyle(this.__wbg_ptr,t,n)}syncInteraction(e,t,n){const i=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,o=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),b=c;var l=w(n)?0:u(n,r.__wbindgen_malloc,r.__wbindgen_realloc),g=c;const x=r.mapsession_syncInteraction(this.__wbg_ptr,i,s,o,b,l,g);if(x[1])throw d(x[0])}syncMapJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c,i=r.mapsession_syncMapJson(this.__wbg_ptr,t,n);if(i[1])throw d(i[0])}uploadTile(e,t,n,i){const s=m(i,r.__wbindgen_malloc),o=c,b=r.mapsession_uploadTile(this.__wbg_ptr,e,t,n,s,o);if(b[1])throw d(b[0])}uploadVectorTile(e,t,n,i){const s=m(i,r.__wbindgen_malloc),o=c,b=r.mapsession_uploadVectorTile(this.__wbg_ptr,e,t,n,s,o);if(b[1])throw d(b[0])}vectorStyleStr(){let e,t;try{const n=r.mapsession_vectorStyleStr(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}visibleTilesJson(){let e,t;try{const n=r.mapsession_visibleTilesJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}visibleTilesRevision(){return r.mapsession_visibleTilesRevision(this.__wbg_ptr)}visibleVectorTilesJson(){let e,t;try{const n=r.mapsession_visibleVectorTilesJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}visibleVectorTilesRevision(){return r.mapsession_visibleVectorTilesRevision(this.__wbg_ptr)}wheelScreen(e,t,n){r.mapsession_wheelScreen(this.__wbg_ptr,e,t,n)}}Symbol.dispose&&(D.prototype[Symbol.dispose]=D.prototype.free);class V{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,K.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_rastersession_free(e,0)}attachCanvas(e,t,n,i){return r.rastersession_attachCanvas(this.__wbg_ptr,e,t,n,i)}cameraJson(){let e,t;try{const n=r.rastersession_cameraJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}cancelRender(){r.rastersession_cancelRender(this.__wbg_ptr)}gpuReady(){return r.rastersession_gpuReady(this.__wbg_ptr)!==0}holdsRasterImageKey(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;return r.rastersession_holdsRasterImageKey(this.__wbg_ptr,t,n)!==0}marqueeHitsJson(e){let t,n;try{const o=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),b=c,l=r.rastersession_marqueeHitsJson(this.__wbg_ptr,o,b);var i=l[0],s=l[1];if(l[3])throw i=0,s=0,d(l[2]);return t=i,n=s,a(i,s)}finally{r.__wbindgen_free(t,n,1)}}navigatorFitCameraJson(e,t){let n,i;try{const s=r.rastersession_navigatorFitCameraJson(this.__wbg_ptr,e,t);return n=s[0],i=s[1],a(s[0],s[1])}finally{r.__wbindgen_free(n,i,1)}}navigatorViewportOverlayJson(e,t){let n,i;try{const b=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),l=c,g=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),x=c,S=r.rastersession_navigatorViewportOverlayJson(this.__wbg_ptr,b,l,g,x);var s=S[0],o=S[1];if(S[3])throw s=0,o=0,d(S[2]);return n=s,i=o,a(s,o)}finally{r.__wbindgen_free(n,i,1)}}constructor(){const e=r.rastersession_new();return this.__wbg_ptr=e,K.register(this,this.__wbg_ptr,this),this}pickTargetsAtScreenJson(e,t){let n,i;try{const s=r.rastersession_pickTargetsAtScreenJson(this.__wbg_ptr,e,t);return n=s[0],i=s[1],a(s[0],s[1])}finally{r.__wbindgen_free(n,i,1)}}pointerCancelScreen(){r.rastersession_pointerCancelScreen(this.__wbg_ptr)}pointerDownScreen(e,t,n){r.rastersession_pointerDownScreen(this.__wbg_ptr,e,t,n)}pointerMoveScreen(e,t){r.rastersession_pointerMoveScreen(this.__wbg_ptr,e,t)}pointerUpScreen(e,t){r.rastersession_pointerUpScreen(this.__wbg_ptr,e,t)}releaseRasterImageKey(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.rastersession_releaseRasterImageKey(this.__wbg_ptr,t,n)}renderFrame(){const e=r.rastersession_renderFrame(this.__wbg_ptr);if(e[2])throw d(e[1]);return e[0]!==0}renderProgressJson(){let e,t;try{const n=r.rastersession_renderProgressJson(this.__wbg_ptr);return e=n[0],t=n[1],a(n[0],n[1])}finally{r.__wbindgen_free(e,t,1)}}setActiveUtility(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.rastersession_setActiveUtility(this.__wbg_ptr,t,n)}setBrushOpacity(e){r.rastersession_setBrushOpacity(this.__wbg_ptr,e)}setBrushSize(e){r.rastersession_setBrushSize(this.__wbg_ptr,e)}setCamera(e,t,n){r.rastersession_setCamera(this.__wbg_ptr,e,t,n)}setCanvasThemeJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;r.rastersession_setCanvasThemeJson(this.__wbg_ptr,t,n)}setSize(e,t,n){r.rastersession_setSize(this.__wbg_ptr,e,t,n)}setViewMode(e,t){const n=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c;var s=w(t)?0:u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c;r.rastersession_setViewMode(this.__wbg_ptr,n,i,s,o)}shareRasterImageKey(e,t){const n=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c,s=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c;return r.rastersession_shareRasterImageKey(this.__wbg_ptr,n,i,s,o)!==0}syncDocumentJson(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c,i=r.rastersession_syncDocumentJson(this.__wbg_ptr,t,n);if(i[1])throw d(i[0])}syncInteraction(e,t){const n=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c;var s=w(t)?0:u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),o=c;const b=r.rastersession_syncInteraction(this.__wbg_ptr,n,i,s,o);if(b[1])throw d(b[0])}uploadLayerImage(e,t){const n=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c,s=m(t,r.__wbindgen_malloc),o=c,b=r.rastersession_uploadLayerImage(this.__wbg_ptr,n,i,s,o);if(b[1])throw d(b[0])}uploadRasterImageKey(e,t){const n=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c,s=m(t,r.__wbindgen_malloc),o=c,b=r.rastersession_uploadRasterImageKey(this.__wbg_ptr,n,i,s,o);if(b[1])throw d(b[0])}wheelScreen(e,t,n){r.rastersession_wheelScreen(this.__wbg_ptr,e,t,n)}}Symbol.dispose&&(V.prototype[Symbol.dispose]=V.prototype.free);class q{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,H.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_terrainsession_free(e,0)}evict_terrain_tile(e,t,n){r.terrainsession_evict_terrain_tile(this.__wbg_ptr,e,t,n)}constructor(){const e=r.terrainsession_new();return this.__wbg_ptr=e,H.register(this,this.__wbg_ptr,this),this}pickElevationGridJson(e){let t,n;try{const i=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,o=r.terrainsession_pickElevationGridJson(this.__wbg_ptr,i,s);return t=o[0],n=o[1],a(o[0],o[1])}finally{r.__wbindgen_free(t,n,1)}}set_elevation_grid_json(e){const t=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),n=c;return r.terrainsession_set_elevation_grid_json(this.__wbg_ptr,t,n)!==0}set_exaggeration(e){r.terrainsession_set_exaggeration(this.__wbg_ptr,e)}set_project_origin(e,t){r.terrainsession_set_project_origin(this.__wbg_ptr,e,t)}set_sun(e,t){r.terrainsession_set_sun(this.__wbg_ptr,e,t)}terrain_origin_elevation(e,t,n){const i=r.terrainsession_terrain_origin_elevation(this.__wbg_ptr,e,t,n);return i===Number.MAX_SAFE_INTEGER?void 0:i}terrain_overlay_tile_json(e,t,n,i){let s,o;try{const b=u(i,r.__wbindgen_malloc,r.__wbindgen_realloc),l=c,g=r.terrainsession_terrain_overlay_tile_json(this.__wbg_ptr,e,t,n,b,l);return s=g[0],o=g[1],a(g[0],g[1])}finally{r.__wbindgen_free(s,o,1)}}terrain_tile_mesh_json(e,t,n){let i,s;try{const o=r.terrainsession_terrain_tile_mesh_json(this.__wbg_ptr,e,t,n);return i=o[0],s=o[1],a(o[0],o[1])}finally{r.__wbindgen_free(i,s,1)}}upload_elevation_tile(e,t,n,i){const s=m(i,r.__wbindgen_malloc),o=c;return r.terrainsession_upload_elevation_tile(this.__wbg_ptr,e,t,n,s,o)!==0}visible_terrain_tiles_json(e){let t,n;try{const i=u(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,o=r.terrainsession_visible_terrain_tiles_json(this.__wbg_ptr,i,s);return t=o[0],n=o[1],a(o[0],o[1])}finally{r.__wbindgen_free(t,n,1)}}}Symbol.dispose&&(q.prototype[Symbol.dispose]=q.prototype.free);function Me(){r.initialize_browser_clock()}function Pe(_){const e=m(_,r.__wbindgen_malloc),t=c;return r.semioSetEmojiOutlineFace(e,t)!==0}function We(_,e,t,n,i,s,o){const b=m(_,r.__wbindgen_malloc),l=c,g=m(e,r.__wbindgen_malloc),x=c,S=m(t,r.__wbindgen_malloc),_e=c,te=m(n,r.__wbindgen_malloc),ne=c,re=m(i,r.__wbindgen_malloc),ie=c,se=m(s,r.__wbindgen_malloc),oe=c,ae=m(o,r.__wbindgen_malloc),ce=c,z=r.semioSetRuntimeAssets(b,l,g,x,S,_e,te,ne,re,ie,se,oe,ae,ce);if(z[1])throw d(z[0])}function Z(){return{__proto__:null,"./framework_surface_bg.js":{__proto__:null,__wbg_Window_a07901001eb4269f:function(_){return _.Window},__wbg_WorkerGlobalScope_d1b9459d53a39f3d:function(_){return _.WorkerGlobalScope},__wbg___wbindgen_debug_string_4687d8d8c2017d52:function(_,e){const t=W(e),n=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c;h().setInt32(_+4,i,!0),h().setInt32(_+0,n,!0)},__wbg___wbindgen_is_function_1f9d30630b8b1d3d:function(_){return typeof _=="function"},__wbg___wbindgen_is_null_e343b7d08827ba72:function(_){return _===null},__wbg___wbindgen_is_undefined_8865fb403f8fe9d8:function(_){return _===void 0},__wbg___wbindgen_number_get_2e0e7dee9f701a71:function(_,e){const t=e,n=typeof t=="number"?t:void 0;h().setFloat64(_+8,w(n)?0:n,!0),h().setInt32(_+0,!w(n),!0)},__wbg___wbindgen_rethrow_cb2e88c6b2a16733:function(_){throw _},__wbg___wbindgen_string_get_0380ccaa2f57f0d9:function(_,e){const t=e,n=typeof t=="string"?t:void 0;var i=w(n)?0:u(n,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;h().setInt32(_+4,s,!0),h().setInt32(_+0,i,!0)},__wbg___wbindgen_throw_41e9ee4f547fc59a:function(_,e){throw new Error(a(_,e))},__wbg__wbg_cb_unref_dcc1a90847f04c41:function(_){_._wbg_cb_unref()},__wbg_arc_03f7717b2e38682a:function(){return f(function(_,e,t,n,i,s){_.arc(e,t,n,i,s)},arguments)},__wbg_beginComputePass_705eb14eefc2b94e:function(_,e){return _.beginComputePass(e)},__wbg_beginPath_8598d895c13f1c86:function(_){_.beginPath()},__wbg_beginRenderPass_10e1d8bb36f2f74e:function(){return f(function(_,e){return _.beginRenderPass(e)},arguments)},__wbg_bezierCurveTo_4e6afc9957d235e6:function(_,e,t,n,i,s,o){_.bezierCurveTo(e,t,n,i,s,o)},__wbg_call_187d372bd5fdd4aa:function(){return f(function(_,e,t){return _.call(e,t)},arguments)},__wbg_call_6137034ef55c9d0f:function(){return f(function(_,e){return _.call(e)},arguments)},__wbg_clearBuffer_700f6bba0d974e6c:function(_,e,t){_.clearBuffer(e,t)},__wbg_clearBuffer_b67061873f997b6a:function(_,e,t,n){_.clearBuffer(e,t,n)},__wbg_clearRect_a5e36505218c247a:function(_,e,t,n,i){_.clearRect(e,t,n,i)},__wbg_clip_cd9b9f26b452c3c3:function(_,e){_.clip(E[e])},__wbg_closePath_355eb6da179dd9c2:function(_){_.closePath()},__wbg_configure_3d64c677c7d68a15:function(){return f(function(_,e){_.configure(e)},arguments)},__wbg_copyBufferToBuffer_8bb974c7f9c5f4dc:function(){return f(function(_,e,t,n,i){_.copyBufferToBuffer(e,t,n,i)},arguments)},__wbg_copyBufferToBuffer_8fe240a0000c9e22:function(){return f(function(_,e,t,n,i,s){_.copyBufferToBuffer(e,t,n,i,s)},arguments)},__wbg_copyTextureToTexture_1be188df1e535c0a:function(){return f(function(_,e,t,n){_.copyTextureToTexture(e,t,n)},arguments)},__wbg_createBindGroupLayout_9ea1a44942aaf13e:function(){return f(function(_,e){return _.createBindGroupLayout(e)},arguments)},__wbg_createBindGroup_2320df4db188406c:function(_,e){return _.createBindGroup(e)},__wbg_createBuffer_2f08c0205e04efca:function(){return f(function(_,e){return _.createBuffer(e)},arguments)},__wbg_createCommandEncoder_cd88faca35d9ed68:function(_,e){return _.createCommandEncoder(e)},__wbg_createComputePipeline_3e135ff73c8fc483:function(_,e){return _.createComputePipeline(e)},__wbg_createElement_74049073a11f9c31:function(){return f(function(_,e,t){return _.createElement(a(e,t))},arguments)},__wbg_createPipelineLayout_7a186f2e9bf0d605:function(_,e){return _.createPipelineLayout(e)},__wbg_createRenderPipeline_f48187ba9f7701e8:function(){return f(function(_,e){return _.createRenderPipeline(e)},arguments)},__wbg_createSampler_248bd67c920af37d:function(_,e){return _.createSampler(e)},__wbg_createShaderModule_53701de4fb271c90:function(_,e){return _.createShaderModule(e)},__wbg_createTexture_9e76b80a2dc0d12e:function(){return f(function(_,e){return _.createTexture(e)},arguments)},__wbg_createView_cc96b5bdd3d5bf5e:function(){return f(function(_,e){return _.createView(e)},arguments)},__wbg_dispatchWorkgroupsIndirect_07e3b56efd02764b:function(_,e,t){_.dispatchWorkgroupsIndirect(e,t)},__wbg_dispatchWorkgroups_0cf298d736b85a78:function(_,e,t,n){_.dispatchWorkgroups(e>>>0,t>>>0,n>>>0)},__wbg_document_9854e03c05fc8834:function(_){const e=_.document;return w(e)?0:p(e)},__wbg_drawImage_93d4867540340235:function(){return f(function(_,e,t,n){_.drawImage(e,t,n)},arguments)},__wbg_draw_ad0811de56a2d768:function(_,e,t,n,i){_.draw(e>>>0,t>>>0,n>>>0,i>>>0)},__wbg_end_414453a89205612c:function(_){_.end()},__wbg_end_fb560a3ae8e3624e:function(_){_.end()},__wbg_features_4ce861c12227aa47:function(_){return _.features},__wbg_fillRect_0ef59adb9acb7d06:function(_,e,t,n,i){_.fillRect(e,t,n,i)},__wbg_fill_d8052451087d2a4c:function(_,e){_.fill(E[e])},__wbg_finish_087cb89c65c06eb1:function(_){return _.finish()},__wbg_finish_cfaeede3baf55be1:function(_,e){return _.finish(e)},__wbg_getContext_635e36719cad2623:function(){return f(function(_,e,t){const n=_.getContext(a(e,t));return w(n)?0:p(n)},arguments)},__wbg_getContext_e567868594d2e0c6:function(){return f(function(_,e,t){const n=_.getContext(a(e,t));return w(n)?0:p(n)},arguments)},__wbg_getCurrentTexture_51975ae7185fd15f:function(){return f(function(_){return _.getCurrentTexture()},arguments)},__wbg_getPreferredCanvasFormat_1b8495aeb1d11ab1:function(_){const e=_.getPreferredCanvasFormat();return(y.indexOf(e)+1||96)-1},__wbg_get_31af05bd4842a84f:function(){return f(function(_,e){return Reflect.get(_,e)},arguments)},__wbg_get_fd12a9100976c296:function(_,e){const t=_[e>>>0];return w(t)?0:p(t)},__wbg_gpu_a7c12045c25d009a:function(_){return _.gpu},__wbg_has_b5a46804dc5e62bd:function(_,e,t){return _.has(a(e,t))},__wbg_height_fc97e1a0c2e7331f:function(_){return _.height},__wbg_instanceof_CanvasRenderingContext2d_769208c72dcbf5e6:function(_){let e;try{e=_ instanceof CanvasRenderingContext2D}catch{e=!1}return e},__wbg_instanceof_GpuAdapter_fc7b89fc546de0bc:function(_){let e;try{e=_ instanceof GPUAdapter}catch{e=!1}return e},__wbg_instanceof_GpuCanvasContext_1a39fd0621603553:function(_){let e;try{e=_ instanceof GPUCanvasContext}catch{e=!1}return e},__wbg_instanceof_HtmlCanvasElement_0a30c11fbbf41841:function(_){let e;try{e=_ instanceof HTMLCanvasElement}catch{e=!1}return e},__wbg_instanceof_Window_82d71df4eddf88bc:function(_){let e;try{e=_ instanceof Window}catch{e=!1}return e},__wbg_label_47480289cc2bce71:function(_,e){const t=e.label,n=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c;h().setInt32(_+4,i,!0),h().setInt32(_+0,n,!0)},__wbg_lineTo_63fac7d60279d95e:function(_,e,t){_.lineTo(e,t)},__wbg_mapAsync_bb0029907dd91181:function(_,e,t,n){return _.mapAsync(e>>>0,t,n)},__wbg_moveTo_037e3deefec91ae1:function(_,e,t){_.moveTo(e,t)},__wbg_navigator_2156486643462a87:function(_){return _.navigator},__wbg_navigator_c9bce48d4b578c9c:function(_){return _.navigator},__wbg_new_617a8cdb8bb1130e:function(){return new Object},__wbg_new_ee2291f50781bf1d:function(){return new Array},__wbg_new_typed_b01cb72a8af741a3:function(_,e){try{var t={a:_,b:e},n=(i,s)=>{const o=t.a;t.a=0;try{return le(o,t.b,i,s)}finally{t.a=o}};return new Promise(n)}finally{t.a=0}},__wbg_new_with_u8_clamped_array_and_sh_af3f0dee40638e18:function(){return f(function(_,e,t,n){return new ImageData(Ie(_,e),t>>>0,n>>>0)},arguments)},__wbg_now_aa4ccb83129e9e55:function(){return Date.now()},__wbg_onSubmittedWorkDone_1460145eecea40ef:function(_){return _.onSubmittedWorkDone()},__wbg_ownerDocument_32ced9dbf52cf8d2:function(_){const e=_.ownerDocument;return w(e)?0:p(e)},__wbg_push_2baf45db356cf468:function(_,e){return _.push(e)},__wbg_putImageData_11570c06086c9e05:function(){return f(function(_,e,t,n){_.putImageData(e,t,n)},arguments)},__wbg_quadraticCurveTo_4f57843d21c4f90d:function(_,e,t,n,i){_.quadraticCurveTo(e,t,n,i)},__wbg_querySelectorAll_6aebfe3df1fb2014:function(){return f(function(_,e,t){return _.querySelectorAll(a(e,t))},arguments)},__wbg_queueMicrotask_9833f9a49df95a49:function(_){return _.queueMicrotask},__wbg_queueMicrotask_a72f977e97f23c5f:function(_){queueMicrotask(_)},__wbg_queue_65d985f3e6d786a6:function(_){return _.queue},__wbg_rect_c6f60004ffec8f09:function(_,e,t,n,i){_.rect(e,t,n,i)},__wbg_requestAdapter_9ff5c9d1ff271165:function(_,e){return _.requestAdapter(e)},__wbg_requestDevice_c1c34f88a477e509:function(_,e){return _.requestDevice(e)},__wbg_resolve_0076e10020304ede:function(_){return Promise.resolve(_)},__wbg_restore_c93ba7571816b182:function(_){_.restore()},__wbg_run_6e1f787af721bfe6:function(_,e,t){try{var n={a:e,b:t},i=()=>{const s=n.a;n.a=0;try{return be(s,n.b)}finally{n.a=s}};return _.run(i)}finally{n.a=0}},__wbg_save_f32554f1747071d1:function(_){_.save()},__wbg_setAttribute_9e7d603908f63705:function(){return f(function(_,e,t,n,i){_.setAttribute(a(e,t),a(n,i))},arguments)},__wbg_setBindGroup_4ba56e1e0d26f244:function(){return f(function(_,e,t,n,i,s,o){_.setBindGroup(e>>>0,t,X(n,i),s,o>>>0)},arguments)},__wbg_setBindGroup_6124849cc8547086:function(_,e,t){_.setBindGroup(e>>>0,t)},__wbg_setBindGroup_79afcff8b9db8be3:function(){return f(function(_,e,t,n,i,s,o){_.setBindGroup(e>>>0,t,X(n,i),s,o>>>0)},arguments)},__wbg_setBindGroup_84eb639ac393a9f4:function(_,e,t){_.setBindGroup(e>>>0,t)},__wbg_setLineDash_9fc0f9169c542b64:function(){return f(function(_,e){_.setLineDash(e)},arguments)},__wbg_setPipeline_95c76ab8da697fcf:function(_,e){_.setPipeline(e)},__wbg_setPipeline_bab24dbce96903b9:function(_,e){_.setPipeline(e)},__wbg_setTransform_fa787a8f0adc1ade:function(){return f(function(_,e,t,n,i,s,o){_.setTransform(e,t,n,i,s,o)},arguments)},__wbg_set_145a351398b48c65:function(){return f(function(_,e,t){return Reflect.set(_,e,t)},arguments)},__wbg_set_a_5f6e488475272136:function(_,e){_.a=e},__wbg_set_access_091f317905cd76a5:function(_,e){_.access=Te[e]},__wbg_set_address_mode_u_a37cf1035585c638:function(_,e){_.addressModeU=A[e]},__wbg_set_address_mode_v_8ac049e029caef76:function(_,e){_.addressModeV=A[e]},__wbg_set_address_mode_w_eb9260ee11729e92:function(_,e){_.addressModeW=A[e]},__wbg_set_alpha_aa2e606e9e647b21:function(_,e){_.alpha=e},__wbg_set_alpha_mode_92402195b3ae1ee7:function(_,e){_.alphaMode=we[e]},__wbg_set_alpha_to_coverage_enabled_b4ce9c3f7f8b7ad7:function(_,e){_.alphaToCoverageEnabled=e!==0},__wbg_set_array_layer_count_daec613068108a9d:function(_,e){_.arrayLayerCount=e>>>0},__wbg_set_array_stride_c2c009eabc18b5f6:function(_,e){_.arrayStride=e},__wbg_set_aspect_77332ac136ee94eb:function(_,e){_.aspect=U[e]},__wbg_set_aspect_a823a14d00d42d37:function(_,e){_.aspect=U[e]},__wbg_set_attributes_05f9117fd32ca606:function(_,e){_.attributes=e},__wbg_set_b_688365d692bba214:function(_,e){_.b=e},__wbg_set_base_array_layer_cc6c68d233489c4b:function(_,e){_.baseArrayLayer=e>>>0},__wbg_set_base_mip_level_e07a3efe9006d5ea:function(_,e){_.baseMipLevel=e>>>0},__wbg_set_beginning_of_pass_write_index_27be5b0b35ec3de0:function(_,e){_.beginningOfPassWriteIndex=e>>>0},__wbg_set_beginning_of_pass_write_index_c12e7856ee670800:function(_,e){_.beginningOfPassWriteIndex=e>>>0},__wbg_set_bind_group_layouts_5325d038771af328:function(_,e){_.bindGroupLayouts=e},__wbg_set_binding_b6b0fe5c281b8c69:function(_,e){_.binding=e>>>0},__wbg_set_binding_f3c188a8cd21455b:function(_,e){_.binding=e>>>0},__wbg_set_blend_8d6e9c08b5702a09:function(_,e){_.blend=e},__wbg_set_buffer_55f096330c8912b4:function(_,e){_.buffer=e},__wbg_set_buffer_e89095a9f0cafad3:function(_,e){_.buffer=e},__wbg_set_buffers_85a7238f4ef28ab4:function(_,e){_.buffers=e},__wbg_set_bytes_per_row_91681ca78d744888:function(_,e){_.bytesPerRow=e>>>0},__wbg_set_clear_value_642701f928a5ccb3:function(_,e){_.clearValue=e},__wbg_set_code_56e2d45ec1ff6c2d:function(_,e,t){_.code=a(e,t)},__wbg_set_color_attachments_abe67f6631926e28:function(_,e){_.colorAttachments=e},__wbg_set_color_bc393d7efc3c8594:function(_,e){_.color=e},__wbg_set_compare_1509dc1a5420943f:function(_,e){_.compare=L[e]},__wbg_set_compare_42211fbf15e3b850:function(_,e){_.compare=L[e]},__wbg_set_compute_5a859e405c9eb6c6:function(_,e){_.compute=e},__wbg_set_count_26a934d1cd07d080:function(_,e){_.count=e>>>0},__wbg_set_cull_mode_9d466c1ab414cac8:function(_,e){_.cullMode=me[e]},__wbg_set_depth_bias_428c9340b0fd937b:function(_,e){_.depthBias=e},__wbg_set_depth_bias_clamp_f009599ca67fa30c:function(_,e){_.depthBiasClamp=e},__wbg_set_depth_bias_slope_scale_7125880b4cb7a951:function(_,e){_.depthBiasSlopeScale=e},__wbg_set_depth_clear_value_442bf492734f63b6:function(_,e){_.depthClearValue=e},__wbg_set_depth_compare_30e9ea552da12fe2:function(_,e){_.depthCompare=L[e]},__wbg_set_depth_fail_op_5e42dc3e4c382951:function(_,e){_.depthFailOp=B[e]},__wbg_set_depth_load_op_34d430b74bb36d91:function(_,e){_.depthLoadOp=O[e]},__wbg_set_depth_or_array_layers_4bbbeadacb393f02:function(_,e){_.depthOrArrayLayers=e>>>0},__wbg_set_depth_read_only_138a11b10c731094:function(_,e){_.depthReadOnly=e!==0},__wbg_set_depth_stencil_1bd50dbc450c8650:function(_,e){_.depthStencil=e},__wbg_set_depth_stencil_attachment_1ee0d93bc3273369:function(_,e){_.depthStencilAttachment=e},__wbg_set_depth_store_op_0ea0a215313dbda7:function(_,e){_.depthStoreOp=F[e]},__wbg_set_depth_write_enabled_64c2e7f6fa4b6b7b:function(_,e){_.depthWriteEnabled=e!==0},__wbg_set_device_0d774b66e7288f72:function(_,e){_.device=e},__wbg_set_dimension_174ad7e2fb67fb4e:function(_,e){_.dimension=M[e]},__wbg_set_dimension_36e13ccecae5af4b:function(_,e){_.dimension=Je[e]},__wbg_set_dst_factor_1ed75271a89a711e:function(_,e){_.dstFactor=j[e]},__wbg_set_end_of_pass_write_index_e8f52fc08bc0603e:function(_,e){_.endOfPassWriteIndex=e>>>0},__wbg_set_end_of_pass_write_index_f4ab90c5743df805:function(_,e){_.endOfPassWriteIndex=e>>>0},__wbg_set_entries_3017e6132f938c6e:function(_,e){_.entries=e},__wbg_set_entries_fc76ca4d7da6a709:function(_,e){_.entries=e},__wbg_set_entry_point_4443daff87d82ef1:function(_,e,t){_.entryPoint=a(e,t)},__wbg_set_entry_point_6fec5723cc790927:function(_,e,t){_.entryPoint=a(e,t)},__wbg_set_entry_point_8db3b6d103e3b865:function(_,e,t){_.entryPoint=a(e,t)},__wbg_set_external_texture_825fe2bc7a0c0603:function(_,e){_.externalTexture=e},__wbg_set_fail_op_77ab26c98f847b65:function(_,e){_.failOp=B[e]},__wbg_set_fillStyle_a2961b4d44e572af:function(_,e,t){_.fillStyle=a(e,t)},__wbg_set_format_1786adb7bc74c7c9:function(_,e){_.format=y[e]},__wbg_set_format_6606f5c1fba6f459:function(_,e){_.format=Re[e]},__wbg_set_format_90860b0321868db4:function(_,e){_.format=y[e]},__wbg_set_format_abf7a1bc5425c56a:function(_,e){_.format=y[e]},__wbg_set_format_d347899cd860709c:function(_,e){_.format=y[e]},__wbg_set_format_e9d4b1475bb3bd3b:function(_,e){_.format=y[e]},__wbg_set_format_f9341112e43ea182:function(_,e){_.format=y[e]},__wbg_set_fragment_1a595620425637e1:function(_,e){_.fragment=e},__wbg_set_front_face_50cdf4eb61504a46:function(_,e){_.frontFace=pe[e]},__wbg_set_g_d4d1d77cf8fdd362:function(_,e){_.g=e},__wbg_set_has_dynamic_offset_7d30014fdbfe90c5:function(_,e){_.hasDynamicOffset=e!==0},__wbg_set_height_c9789c1c77eaedff:function(_,e){_.height=e>>>0},__wbg_set_height_e8b5483b8c117d5e:function(_,e){_.height=e>>>0},__wbg_set_height_fde391767df1ce27:function(_,e){_.height=e>>>0},__wbg_set_label_03d2396d4655a3e1:function(_,e,t){_.label=a(e,t)},__wbg_set_label_0c1bd0e976cf0a9a:function(_,e,t){_.label=a(e,t)},__wbg_set_label_1175a3329a06e52b:function(_,e,t){_.label=a(e,t)},__wbg_set_label_2d2227f4d5991e50:function(_,e,t){_.label=a(e,t)},__wbg_set_label_2f592bd1be3db6b3:function(_,e,t){_.label=a(e,t)},__wbg_set_label_4a1dd4244f80abc9:function(_,e,t){_.label=a(e,t)},__wbg_set_label_8b0da33fd11b2572:function(_,e,t){_.label=a(e,t)},__wbg_set_label_8fd860a36d2c7b74:function(_,e,t){_.label=a(e,t)},__wbg_set_label_bae57fb9f24fde5c:function(_,e,t){_.label=a(e,t)},__wbg_set_label_be45aed56e4b9fee:function(_,e,t){_.label=a(e,t)},__wbg_set_label_c47c451211e2f6d2:function(_,e,t){_.label=a(e,t)},__wbg_set_label_cd567b7b35838e4c:function(_,e,t){_.label=a(e,t)},__wbg_set_label_d1c24b5a7a3ac31d:function(_,e,t){_.label=a(e,t)},__wbg_set_label_dcd98efbb9370da8:function(_,e,t){_.label=a(e,t)},__wbg_set_label_f92ae11c77d74198:function(_,e,t){_.label=a(e,t)},__wbg_set_layout_19e558a0fa724e95:function(_,e){_.layout=e},__wbg_set_layout_7c5ba5bdcde8a0f0:function(_,e){_.layout=e},__wbg_set_layout_eeef59714f5bf48b:function(_,e){_.layout=e},__wbg_set_lineCap_c9b7bdd3b7f5ce74:function(_,e,t){_.lineCap=a(e,t)},__wbg_set_lineDashOffset_18a92ebe34cd9fa3:function(_,e){_.lineDashOffset=e},__wbg_set_lineJoin_c1780f2096e6f970:function(_,e,t){_.lineJoin=a(e,t)},__wbg_set_lineWidth_cc15473552c60c9c:function(_,e){_.lineWidth=e},__wbg_set_load_op_56844f51434037bf:function(_,e){_.loadOp=O[e]},__wbg_set_lod_max_clamp_3f157633f32c9f94:function(_,e){_.lodMaxClamp=e},__wbg_set_lod_min_clamp_7e246c739fb1a854:function(_,e){_.lodMinClamp=e},__wbg_set_mag_filter_69d846b974d4bcc0:function(_,e){_.magFilter=G[e]},__wbg_set_mapped_at_creation_48de4735fab51e78:function(_,e){_.mappedAtCreation=e!==0},__wbg_set_mask_0c49a66362fc0079:function(_,e){_.mask=e>>>0},__wbg_set_max_anisotropy_3ef0d5bca2336cc7:function(_,e){_.maxAnisotropy=e},__wbg_set_min_binding_size_689661b9ed25e083:function(_,e){_.minBindingSize=e},__wbg_set_min_filter_fbf2d8d9f503dcd7:function(_,e){_.minFilter=G[e]},__wbg_set_mip_level_246db61be15bdd69:function(_,e){_.mipLevel=e>>>0},__wbg_set_mip_level_count_72f8bc1f80f7539b:function(_,e){_.mipLevelCount=e>>>0},__wbg_set_mip_level_count_b19a0d9192e62d5d:function(_,e){_.mipLevelCount=e>>>0},__wbg_set_mipmap_filter_17fd50a3898fd5ff:function(_,e){_.mipmapFilter=ye[e]},__wbg_set_module_08ad08e736d8edbf:function(_,e){_.module=e},__wbg_set_module_14e471fdd94c582d:function(_,e){_.module=e},__wbg_set_module_9b938909233aed50:function(_,e){_.module=e},__wbg_set_multisample_85f073947b782d07:function(_,e){_.multisample=e},__wbg_set_multisampled_40505c1381e1c32c:function(_,e){_.multisampled=e!==0},__wbg_set_offset_73156b0e0b41d79a:function(_,e){_.offset=e},__wbg_set_offset_8d9d9afffa18b591:function(_,e){_.offset=e},__wbg_set_offset_a097a8050a3a9a33:function(_,e){_.offset=e},__wbg_set_operation_b5862f5a1a143b30:function(_,e){_.operation=ge[e]},__wbg_set_origin_9b3b0fbe0a5dc469:function(_,e){_.origin=e},__wbg_set_pass_op_e9470d1262fb8a8b:function(_,e){_.passOp=B[e]},__wbg_set_power_preference_c0d3fa7ce46b1a2e:function(_,e){_.powerPreference=ve[e]},__wbg_set_primitive_369241acd17871f1:function(_,e){_.primitive=e},__wbg_set_query_set_18679a8580267d5a:function(_,e){_.querySet=e},__wbg_set_query_set_f1314b06c84c4b00:function(_,e){_.querySet=e},__wbg_set_r_527e5a41c4b1a846:function(_,e){_.r=e},__wbg_set_required_features_54918de8185c5fab:function(_,e){_.requiredFeatures=e},__wbg_set_required_limits_3b031f66f838f4e3:function(_,e){_.requiredLimits=e},__wbg_set_resolve_target_fe76b3f99cf72078:function(_,e){_.resolveTarget=e},__wbg_set_resource_fe385d2e3dadaf63:function(_,e){_.resource=e},__wbg_set_rows_per_image_d198b7e73a38978b:function(_,e){_.rowsPerImage=e>>>0},__wbg_set_sample_count_865e1d19b84e27e6:function(_,e){_.sampleCount=e>>>0},__wbg_set_sample_type_7088b1efddce6a69:function(_,e){_.sampleType=Ce[e]},__wbg_set_sampler_8c5d7fb1b02058c6:function(_,e){_.sampler=e},__wbg_set_shader_location_0ff30a733291a396:function(_,e){_.shaderLocation=e>>>0},__wbg_set_size_1e6281b07cd39177:function(_,e){_.size=e},__wbg_set_size_41cd9255ca1e4242:function(_,e){_.size=e},__wbg_set_size_a61ff22205255d61:function(_,e){_.size=e},__wbg_set_src_factor_1c4f755f8676df1b:function(_,e){_.srcFactor=j[e]},__wbg_set_stencil_back_6ef4683123b19b25:function(_,e){_.stencilBack=e},__wbg_set_stencil_clear_value_10b58f674d0177c2:function(_,e){_.stencilClearValue=e>>>0},__wbg_set_stencil_front_aeb8580a97e5424b:function(_,e){_.stencilFront=e},__wbg_set_stencil_load_op_f20a90a66acd3d8c:function(_,e){_.stencilLoadOp=O[e]},__wbg_set_stencil_read_mask_2954f260d47349ea:function(_,e){_.stencilReadMask=e>>>0},__wbg_set_stencil_read_only_fb489d191b6d969b:function(_,e){_.stencilReadOnly=e!==0},__wbg_set_stencil_store_op_477c4cf6422dfa3f:function(_,e){_.stencilStoreOp=F[e]},__wbg_set_stencil_write_mask_3f8e9b3781814a95:function(_,e){_.stencilWriteMask=e>>>0},__wbg_set_step_mode_a35aef328761c452:function(_,e){_.stepMode=ke[e]},__wbg_set_storage_texture_ab9eed9786337ef0:function(_,e){_.storageTexture=e},__wbg_set_store_op_caeede4654b3d847:function(_,e){_.storeOp=F[e]},__wbg_set_strip_index_format_0cd0510e166c4ec4:function(_,e){_.stripIndexFormat=he[e]},__wbg_set_strokeStyle_d51608fa918b53d4:function(_,e,t){_.strokeStyle=a(e,t)},__wbg_set_targets_6b0b3bdd87f35668:function(_,e){_.targets=e},__wbg_set_texture_16d2be474ce6ad0c:function(_,e){_.texture=e},__wbg_set_texture_e25a73da75cf5808:function(_,e){_.texture=e},__wbg_set_timestamp_writes_26336a2ad72cdcaf:function(_,e){_.timestampWrites=e},__wbg_set_timestamp_writes_c552d52fbb417005:function(_,e){_.timestampWrites=e},__wbg_set_topology_beefb3aca0612b00:function(_,e){_.topology=xe[e]},__wbg_set_type_38961e08504ca674:function(_,e){_.type=de[e]},__wbg_set_type_c1eebc19f8a6aeb9:function(_,e){_.type=Se[e]},__wbg_set_unclipped_depth_5a4f7eb57fe006b2:function(_,e){_.unclippedDepth=e!==0},__wbg_set_usage_7f0dda8309469b1c:function(_,e){_.usage=e>>>0},__wbg_set_usage_7fa9cd18d1104aca:function(_,e){_.usage=e>>>0},__wbg_set_usage_908213a4d4bb8bde:function(_,e){_.usage=e>>>0},__wbg_set_usage_ae014e77ff77ce06:function(_,e){_.usage=e>>>0},__wbg_set_vertex_a4951dd9a7a4ed54:function(_,e){_.vertex=e},__wbg_set_view_bdeab150b5f0768c:function(_,e){_.view=e},__wbg_set_view_dbd0294573f64d05:function(_,e){_.view=e},__wbg_set_view_dimension_263387976511ebc9:function(_,e){_.viewDimension=M[e]},__wbg_set_view_dimension_3ed01b237e85826f:function(_,e){_.viewDimension=M[e]},__wbg_set_view_formats_bab284fc81b40e70:function(_,e){_.viewFormats=e},__wbg_set_view_formats_fe531a043efb71fa:function(_,e){_.viewFormats=e},__wbg_set_visibility_1bca121a89accba5:function(_,e){_.visibility=e>>>0},__wbg_set_width_0ca908d167690992:function(_,e){_.width=e>>>0},__wbg_set_width_1a5e2e86fa5bdcd8:function(_,e){_.width=e>>>0},__wbg_set_width_b0e1267db4b196b5:function(_,e){_.width=e>>>0},__wbg_set_write_mask_144b25e2bd909124:function(_,e){_.writeMask=e>>>0},__wbg_set_x_56f0c2c08a62725c:function(_,e){_.x=e>>>0},__wbg_set_y_04fb8ce84735b4e1:function(_,e){_.y=e>>>0},__wbg_set_z_a51316db27a4941e:function(_,e){_.z=e>>>0},__wbg_static_accessor_CREATE_TASK_7e310091636beacc:function(){const _=typeof console>"u"?null:console?.createTask;return w(_)?0:p(_)},__wbg_static_accessor_GLOBAL_266715b9d96ba635:function(){const _=typeof global>"u"?null:global;return w(_)?0:p(_)},__wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179:function(){const _=typeof globalThis>"u"?null:globalThis;return w(_)?0:p(_)},__wbg_static_accessor_SELF_0b583911f537483a:function(){const _=typeof self>"u"?null:self;return w(_)?0:p(_)},__wbg_static_accessor_WINDOW_d7f903d1508cbdc4:function(){const _=typeof window>"u"?null:window;return w(_)?0:p(_)},__wbg_strokeRect_c6e73405ca787ae9:function(_,e,t,n,i){_.strokeRect(e,t,n,i)},__wbg_stroke_385d731098398489:function(_){_.stroke()},__wbg_submit_1290d44bb76ecef4:function(_,e){_.submit(e)},__wbg_then_4e48da6c0a644c56:function(_,e,t){return _.then(e,t)},__wbg_then_c949d5a25a4e78f8:function(_,e,t){return _.then(e,t)},__wbg_then_e71170d78fcf8954:function(_,e){return _.then(e)},__wbg_width_3d0dce3d9892e35e:function(_){return _.width},__wbg_writeBuffer_b4bdd36178348ca5:function(){return f(function(_,e,t,n,i,s,o){_.writeBuffer(e,t,Q(n,i),s,o)},arguments)},__wbg_writeTexture_b45b69132e46a227:function(){return f(function(_,e,t,n,i,s){_.writeTexture(e,Q(t,n),i,s)},arguments)},__wbindgen_generic_0000000000000001:function(_,e){return Y(_,e,ue)},__wbindgen_generic_0000000000000002:function(_,e){return Y(_,e,fe)},__wbindgen_generic_0000000000000003:function(_){return _},__wbindgen_generic_0000000000000004:function(_,e){return a(_,e)},__wbindgen_init_externref_table:function(){const _=r.__wbindgen_externrefs,e=_.grow(4);_.set(0,void 0),_.set(e+0,void 0),_.set(e+1,null),_.set(e+2,!0),_.set(e+3,!1)}}}}function be(_,e){return r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___bool__true_(_,e)!==0}function ue(_,e,t){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue______true_(_,e,t)}function fe(_,e,t){const n=r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue__core_8fe76868c62e5d26___result__Result_____wasm_bindgen_db9bc98c65491246___JsError___true_(_,e,t);if(n[1])throw d(n[0])}function le(_,e,t,n){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined_______true_(_,e,t,n)}const E=["nonzero","evenodd"],A=["clamp-to-edge","repeat","mirror-repeat"],j=["zero","one","src","one-minus-src","src-alpha","one-minus-src-alpha","dst","one-minus-dst","dst-alpha","one-minus-dst-alpha","src-alpha-saturated","constant","one-minus-constant","src1","one-minus-src1","src1-alpha","one-minus-src1-alpha"],ge=["add","subtract","reverse-subtract","min","max"],de=["uniform","storage","read-only-storage"],we=["opaque","premultiplied"],L=["never","less","equal","less-equal","greater","not-equal","greater-equal","always"],me=["none","front","back"],G=["nearest","linear"],pe=["ccw","cw"],he=["uint16","uint32"],O=["load","clear"],ye=["nearest","linear"],ve=["low-power","high-performance"],xe=["point-list","line-list","line-strip","triangle-list","triangle-strip"],Se=["filtering","non-filtering","comparison"],B=["keep","zero","replace","invert","increment-clamp","decrement-clamp","increment-wrap","decrement-wrap"],Te=["write-only","read-only","read-write"],F=["store","discard"],U=["all","stencil-only","depth-only"],Je=["1d","2d","3d"],y=["r8unorm","r8snorm","r8uint","r8sint","r16uint","r16sint","r16float","rg8unorm","rg8snorm","rg8uint","rg8sint","r32uint","r32sint","r32float","rg16uint","rg16sint","rg16float","rgba8unorm","rgba8unorm-srgb","rgba8snorm","rgba8uint","rgba8sint","bgra8unorm","bgra8unorm-srgb","rgb9e5ufloat","rgb10a2uint","rgb10a2unorm","rg11b10ufloat","rg32uint","rg32sint","rg32float","rgba16uint","rgba16sint","rgba16float","rgba32uint","rgba32sint","rgba32float","stencil8","depth16unorm","depth24plus","depth24plus-stencil8","depth32float","depth32float-stencil8","bc1-rgba-unorm","bc1-rgba-unorm-srgb","bc2-rgba-unorm","bc2-rgba-unorm-srgb","bc3-rgba-unorm","bc3-rgba-unorm-srgb","bc4-r-unorm","bc4-r-snorm","bc5-rg-unorm","bc5-rg-snorm","bc6h-rgb-ufloat","bc6h-rgb-float","bc7-rgba-unorm","bc7-rgba-unorm-srgb","etc2-rgb8unorm","etc2-rgb8unorm-srgb","etc2-rgb8a1unorm","etc2-rgb8a1unorm-srgb","etc2-rgba8unorm","etc2-rgba8unorm-srgb","eac-r11unorm","eac-r11snorm","eac-rg11unorm","eac-rg11snorm","astc-4x4-unorm","astc-4x4-unorm-srgb","astc-5x4-unorm","astc-5x4-unorm-srgb","astc-5x5-unorm","astc-5x5-unorm-srgb","astc-6x5-unorm","astc-6x5-unorm-srgb","astc-6x6-unorm","astc-6x6-unorm-srgb","astc-8x5-unorm","astc-8x5-unorm-srgb","astc-8x6-unorm","astc-8x6-unorm-srgb","astc-8x8-unorm","astc-8x8-unorm-srgb","astc-10x5-unorm","astc-10x5-unorm-srgb","astc-10x6-unorm","astc-10x6-unorm-srgb","astc-10x8-unorm","astc-10x8-unorm-srgb","astc-10x10-unorm","astc-10x10-unorm-srgb","astc-12x10-unorm","astc-12x10-unorm-srgb","astc-12x12-unorm","astc-12x12-unorm-srgb"],Ce=["float","unfilterable-float","depth","sint","uint"],M=["1d","2d","2d-array","cube","cube-array","3d"],Re=["uint8","uint8x2","uint8x4","sint8","sint8x2","sint8x4","unorm8","unorm8x2","unorm8x4","snorm8","snorm8x2","snorm8x4","uint16","uint16x2","uint16x4","sint16","sint16x2","sint16x4","unorm16","unorm16x2","unorm16x4","snorm16","snorm16x2","snorm16x4","float16","float16x2","float16x4","float32","float32x2","float32x3","float32x4","uint32","uint32x2","uint32x3","uint32x4","sint32","sint32x2","sint32x3","sint32x4","unorm10-10-10-2","unorm8x4-bgra"],ke=["vertex","instance"],$=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_mapsession_free(_,1)),K=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_rastersession_free(_,1)),H=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_terrainsession_free(_,1));function p(_){const e=r.__externref_table_alloc();return r.__wbindgen_externrefs.set(e,_),e}const N=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbindgen_destroy_closure(_.a,_.b));function W(_){const e=typeof _;if(e=="number"||e=="boolean"||_==null)return`${_}`;if(e=="string")return`"${_}"`;if(e=="symbol"){const i=_.description;return i==null?"Symbol":`Symbol(${i})`}if(e=="function"){const i=_.name;return typeof i=="string"&&i.length>0?`Function(${i})`:"Function"}if(Array.isArray(_)){const i=_.length;let s="[";i>0&&(s+=W(_[0]));for(let o=1;o<i;o++)s+=", "+W(_[o]);return s+="]",s}const t=/\[object ([^\]]+)\]/.exec(toString.call(_));let n;if(t&&t.length>1)n=t[1];else return toString.call(_);if(n=="Object")try{return"Object("+JSON.stringify(_)+")"}catch{return"Object"}return _ instanceof Error?`${_.name}: ${_.message}
${_.stack}`:n}function X(_,e){return _=_>>>0,Ae().subarray(_/4,_/4+e)}function Q(_,e){return _=_>>>0,T().subarray(_/1,_/1+e)}function Ie(_,e){return _=_>>>0,Le().subarray(_/1,_/1+e)}let v=null;function h(){return(v===null||v.buffer.detached===!0||v.buffer.detached===void 0&&v.buffer!==r.memory.buffer)&&(v=new DataView(r.memory.buffer)),v}function a(_,e){return Be(_>>>0,e)}let J=null;function Ae(){return(J===null||J.byteLength===0)&&(J=new Uint32Array(r.memory.buffer)),J}let C=null;function T(){return(C===null||C.byteLength===0)&&(C=new Uint8Array(r.memory.buffer)),C}let R=null;function Le(){return(R===null||R.byteLength===0)&&(R=new Uint8ClampedArray(r.memory.buffer)),R}function f(_,e){try{return _.apply(this,e)}catch(t){const n=p(t);r.__wbindgen_exn_store(n)}}function w(_){return _==null}function Y(_,e,t){const n={a:_,b:e,cnt:1},i=(...s)=>{n.cnt++;const o=n.a;n.a=0;try{return t(o,n.b,...s)}finally{n.a=o,i._wbg_cb_unref()}};return i._wbg_cb_unref=()=>{--n.cnt===0&&(r.__wbindgen_destroy_closure(n.a,n.b),n.a=0,N.unregister(n))},N.register(i,n,n),i}function m(_,e){const t=e(_.length*1,1)>>>0;return T().set(_,t/1),c=_.length,t}function u(_,e,t){if(t===void 0){const b=k.encode(_),l=e(b.length,1)>>>0;return T().subarray(l,l+b.length).set(b),c=b.length,l}let n=_.length,i=e(n,1)>>>0;const s=T();let o=0;for(;o<n;o++){const b=_.charCodeAt(o);if(b>127)break;s[i+o]=b}if(o!==n){o!==0&&(_=_.slice(o)),i=t(i,n,n=o+_.length*3,1)>>>0;const b=T().subarray(i+o,i+n),l=k.encodeInto(_,b);o+=l.written,i=t(i,n,o,1)>>>0}return c=o,i}function d(_){const e=r.__wbindgen_externrefs.get(_);return r.__externref_table_dealloc(_),e}let I=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0});I.decode();const Oe=2146435072;let P=0;function Be(_,e){return P+=e,P>=Oe&&(I=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0}),I.decode(),P=e),I.decode(T().subarray(_,_+e))}const k=new TextEncoder;"encodeInto"in k||(k.encodeInto=function(_,e){const t=k.encode(_);return e.set(t),{read:_.length,written:t.length}});let c=0,r;function ee(_,e){return r=_.exports,v=null,J=null,C=null,R=null,r.__wbindgen_start(),r}async function Fe(_,e){if(typeof Response=="function"&&_ instanceof Response){if(!_.ok)throw new Error(`failed to fetch Wasm: ${_.status} ${_.statusText} fetching '${_.url}'`);if(typeof WebAssembly.instantiateStreaming=="function")try{return await WebAssembly.instantiateStreaming(_,e)}catch(i){if(t(_.type)&&_.headers.get("Content-Type")!=="application/wasm")console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n",i);else throw i}const n=await _.arrayBuffer();return await WebAssembly.instantiate(n,e)}else{const n=await WebAssembly.instantiate(_,e);return n instanceof WebAssembly.Instance?{instance:n,module:_}:n}function t(n){switch(n){case"basic":case"cors":case"default":return!0}return!1}}function ze(_){if(r!==void 0)return r;_!==void 0&&(Object.getPrototypeOf(_)===Object.prototype?{module:_}=_:console.warn("using deprecated parameters for `initSync()`; pass a single object instead"));const e=Z();_ instanceof WebAssembly.Module||(_=new WebAssembly.Module(_));const t=new WebAssembly.Instance(_,e);return ee(t)}async function De(_){if(r!==void 0)return r;_!==void 0&&(Object.getPrototypeOf(_)===Object.prototype?{module_or_path:_}=_:console.warn("using deprecated parameters for the initialization function; pass a single object instead")),_===void 0&&(_=new URL(""+new URL(""+new URL("framework_surface_bg-D3rS4b2y-DSPu7d_F.wasm",import.meta.url).href,import.meta.url).href,import.meta.url));const e=Z();(typeof _=="string"||typeof Request=="function"&&_ instanceof Request||typeof URL=="function"&&_ instanceof URL)&&(_=fetch(_));const{instance:t,module:n}=await Fe(await _,e);return ee(t)}export{D as MapSession,V as RasterSession,q as TerrainSession,De as default,ze as initSync,Me as initialize_browser_clock,Pe as semioSetEmojiOutlineFace,We as semioSetRuntimeAssets};
