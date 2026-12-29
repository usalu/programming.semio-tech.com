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

class V{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,H.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_dagsession_free(e,0)}attachCanvas(e,n,t,s){return r.dagsession_attachCanvas(this.__wbg_ptr,e,n,t,s)}drawLodLabel(){let e,n;try{const t=r.dagsession_drawLodLabel(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}gpuReady(){return r.dagsession_gpuReady(this.__wbg_ptr)!==0}hostSnapshotJson(){let e,n;try{const i=r.dagsession_hostSnapshotJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}labelOverlayPaintStateJson(){let e,n;try{const i=r.dagsession_labelOverlayPaintStateJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}loadHostSnapshotJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.dagsession_loadHostSnapshotJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}lodScaleJson(){let e,n;try{const t=r.dagsession_lodScaleJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}constructor(){const e=r.dagsession_new();return this.__wbg_ptr=e,H.register(this,this.__wbg_ptr,this),this}nodeOverlaysJson(){let e,n;try{const i=r.dagsession_nodeOverlaysJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}pointerDown(e,n,t){r.dagsession_pointerDown(this.__wbg_ptr,e,n,t)}pointerMove(e,n){r.dagsession_pointerMove(this.__wbg_ptr,e,n)}pointerUp(e,n){r.dagsession_pointerUp(this.__wbg_ptr,e,n)}renderFrame(){const e=r.dagsession_renderFrame(this.__wbg_ptr);if(e[1])throw u(e[0])}reorganize(e,n,t,s){const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=r.dagsession_reorganize(this.__wbg_ptr,i,a,n,t,s);if(b[1])throw u(b[0])}screenToWorld(e,n){return r.dagsession_screenToWorld(this.__wbg_ptr,e,n)}setAutomaticLod(e){r.dagsession_setAutomaticLod(this.__wbg_ptr,e)}setCamera(e,n,t){r.dagsession_setCamera(this.__wbg_ptr,e,n,t)}setCanvasThemeJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.dagsession_setCanvasThemeJson(this.__wbg_ptr,n,t)}setForcedDrawLodLabel(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.dagsession_setForcedDrawLodLabel(this.__wbg_ptr,n,t)}setSize(e,n,t){r.dagsession_setSize(this.__wbg_ptr,e,n,t)}setWheelZoomActive(e){r.dagsession_setWheelZoomActive(this.__wbg_ptr,e)}takePendingOpenInstanceId(){const e=r.dagsession_takePendingOpenInstanceId(this.__wbg_ptr);let n;return e[0]!==0&&(n=o(e[0],e[1]),r.__wbindgen_free(e[0],e[1]*1,1)),n}}Symbol.dispose&&(V.prototype[Symbol.dispose]=V.prototype.free);class G{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,Z.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_graphsession_free(e,0)}alignSelection(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.graphsession_alignSelection(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}attachCanvas(e,n,t,s){return r.graphsession_attachCanvas(this.__wbg_ptr,e,n,t,s)}cancelAreaSelect(){r.graphsession_cancelAreaSelect(this.__wbg_ptr)}clearGhostNode(){r.graphsession_clearGhostNode(this.__wbg_ptr)}deleteSelection(){r.graphsession_deleteSelection(this.__wbg_ptr)}drawLodLabel(){let e,n;try{const t=r.graphsession_drawLodLabel(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}entityScreenJson(e,n){let t,s;try{const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),g=c,d=r.graphsession_entityScreenJson(this.__wbg_ptr,i,a,b,g);return t=d[0],s=d[1],o(d[0],d[1])}finally{r.__wbindgen_free(t,s,1)}}gpuReady(){return r.graphsession_gpuReady(this.__wbg_ptr)!==0}hostSnapshotJson(){let e,n;try{const i=r.graphsession_hostSnapshotJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}hoveredChannelJson(){let e,n;try{const i=r.graphsession_hoveredChannelJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}hoveredNodeId(){const e=r.graphsession_hoveredNodeId(this.__wbg_ptr);let n;return e[0]!==0&&(n=o(e[0],e[1]),r.__wbindgen_free(e[0],e[1]*1,1)),n}labelOverlayPaintStateJson(){let e,n;try{const i=r.graphsession_labelOverlayPaintStateJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}lodScaleJson(){let e,n;try{const t=r.graphsession_lodScaleJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}constructor(){const e=r.graphsession_new();return this.__wbg_ptr=e,Z.register(this,this.__wbg_ptr,this),this}pickTargetsAtScreenJson(e,n){let t,s;try{const i=r.graphsession_pickTargetsAtScreenJson(this.__wbg_ptr,e,n);return t=i[0],s=i[1],o(i[0],i[1])}finally{r.__wbindgen_free(t,s,1)}}pointerCancelScreen(){r.graphsession_pointerCancelScreen(this.__wbg_ptr)}pointerDownScreen(e,n,t,s,i,a){r.graphsession_pointerDownScreen(this.__wbg_ptr,e,n,t,s,i,a)}pointerMoveScreen(e,n,t,s,i){r.graphsession_pointerMoveScreen(this.__wbg_ptr,e,n,t,s,i)}pointerUpScreen(e,n,t,s,i){r.graphsession_pointerUpScreen(this.__wbg_ptr,e,n,t,s,i)}renderFrame(){const e=r.graphsession_renderFrame(this.__wbg_ptr);if(e[1])throw u(e[0])}reorganize(e,n,t,s){const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=r.graphsession_reorganize(this.__wbg_ptr,i,a,n,t,s);if(b[1])throw u(b[0])}screenToWorld(e,n){return r.graphsession_screenToWorld(this.__wbg_ptr,e,n)}selectAll(){r.graphsession_selectAll(this.__wbg_ptr)}selectedNodeIdsJson(){let e,n;try{const i=r.graphsession_selectedNodeIdsJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}selectionPreviewCrossing(){return r.graphsession_selectionPreviewCrossing(this.__wbg_ptr)!==0}selectionPreviewMethod(){let e,n;try{const t=r.graphsession_selectionPreviewMethod(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}selectionPreviewPointsJson(){let e,n;try{const t=r.graphsession_selectionPreviewPointsJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}selectionUnionBoundsScreenJson(){let e,n;try{const t=r.graphsession_selectionUnionBoundsScreenJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}setAutomaticLod(e){r.graphsession_setAutomaticLod(this.__wbg_ptr,e)}setCanvasThemeJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.graphsession_setCanvasThemeJson(this.__wbg_ptr,n,t)}setForcedDrawLodLabel(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.graphsession_setForcedDrawLodLabel(this.__wbg_ptr,n,t)}setGhostNodeJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.graphsession_setGhostNodeJson(this.__wbg_ptr,n,t)}setSize(e,n,t){r.graphsession_setSize(this.__wbg_ptr,e,n,t)}sliderOverlayStateJson(){let e,n;try{const i=r.graphsession_sliderOverlayStateJson(this.__wbg_ptr);var t=i[0],s=i[1];if(i[3])throw t=0,s=0,u(i[2]);return e=t,n=s,o(t,s)}finally{r.__wbindgen_free(e,n,1)}}syncFromSceneJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.graphsession_syncFromSceneJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}syncFromScenePack(e){const n=p(e,r.__wbindgen_malloc),t=c,s=r.graphsession_syncFromScenePack(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}syncInteraction(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;var i=w(n)?0:l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c;const b=r.graphsession_syncInteraction(this.__wbg_ptr,t,s,i,a);if(b[1])throw u(b[0])}takeGraphEditsJson(){let e,n;try{const t=r.graphsession_takeGraphEditsJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}takePendingOpenInstanceId(){const e=r.graphsession_takePendingOpenInstanceId(this.__wbg_ptr);let n;return e[0]!==0&&(n=o(e[0],e[1]),r.__wbindgen_free(e[0],e[1]*1,1)),n}takeSelectionGatherJson(){const e=r.graphsession_takeSelectionGatherJson(this.__wbg_ptr);let n;return e[0]!==0&&(n=o(e[0],e[1]),r.__wbindgen_free(e[0],e[1]*1,1)),n}viewport(){return r.graphsession_viewport(this.__wbg_ptr)}wheelScreen(e,n,t,s,i){r.graphsession_wheelScreen(this.__wbg_ptr,e,n,t,s,i)}worldFromScreen(e,n){return r.graphsession_worldFromScreen(this.__wbg_ptr,e,n)}}Symbol.dispose&&(G.prototype[Symbol.dispose]=G.prototype.free);class L{static __wrap(e){const n=Object.create(L.prototype);return n.__wbg_ptr=e,X.register(n,n.__wbg_ptr,n),n}__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,X.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_kernelhost_free(e,0)}activate(e){const n=p(e,r.__wbindgen_malloc),t=c;return r.kernelhost_activate(this.__wbg_ptr,n,t)}complete(e,n,t){const s=p(e,r.__wbindgen_malloc),i=c,a=p(n,r.__wbindgen_malloc),b=c;return r.kernelhost_complete(this.__wbg_ptr,s,i,a,b,t)}static create(e,n,t){return r.kernelhost_create(e,n,t)}metrics(){return r.kernelhost_metrics(this.__wbg_ptr)}submit(e){const n=p(e,r.__wbindgen_malloc),t=c;return r.kernelhost_submit(this.__wbg_ptr,n,t)}tick(e){return r.kernelhost_tick(this.__wbg_ptr,e)}}Symbol.dispose&&(L.prototype[Symbol.dispose]=L.prototype.free);class E{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,Q.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_mapsession_free(e,0)}attachCanvas2d(e,n,t,s){const i=r.mapsession_attachCanvas2d(this.__wbg_ptr,e,n,t,s);if(i[1])throw u(i[0])}attachCanvas(e,n,t,s){return r.mapsession_attachCanvas(this.__wbg_ptr,e,n,t,s)}cameraJson(){let e,n;try{const t=r.mapsession_cameraJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}cameraLimitsJson(){let e,n;try{const t=r.mapsession_cameraLimitsJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}currentLodJson(){let e,n;try{const t=r.mapsession_currentLodJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}drainEventsJson(){let e,n;try{const t=r.mapsession_drainEventsJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}featureScreenJson(e,n){let t,s;try{const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),g=c,d=r.mapsession_featureScreenJson(this.__wbg_ptr,i,a,b,g);return t=d[0],s=d[1],o(d[0],d[1])}finally{r.__wbindgen_free(t,s,1)}}featuresInPolygonJson(e,n){let t,s;try{const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=r.mapsession_featuresInPolygonJson(this.__wbg_ptr,i,a,n);return t=b[0],s=b[1],o(b[0],b[1])}finally{r.__wbindgen_free(t,s,1)}}featuresInRectJson(e,n,t,s,i){let a,b;try{const g=r.mapsession_featuresInRectJson(this.__wbg_ptr,e,n,t,s,i);return a=g[0],b=g[1],o(g[0],g[1])}finally{r.__wbindgen_free(a,b,1)}}fitWorldCamera(){r.mapsession_fitWorldCamera(this.__wbg_ptr)}hasTile(e,n,t){return r.mapsession_hasTile(this.__wbg_ptr,e,n,t)!==0}hasVectorTile(e,n,t){return r.mapsession_hasVectorTile(this.__wbg_ptr,e,n,t)!==0}hitTestFeatureJson(e,n){let t,s;try{const i=r.mapsession_hitTestFeatureJson(this.__wbg_ptr,e,n);return t=i[0],s=i[1],o(i[0],i[1])}finally{r.__wbindgen_free(t,s,1)}}layerStrokeScaleJson(){let e,n;try{const t=r.mapsession_layerStrokeScaleJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}layerVisibilityJson(){let e,n;try{const t=r.mapsession_layerVisibilityJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}layerWeightSliderIdsJson(e,n){let t,s;try{const i=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c,b=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),g=c,d=r.mapsession_layerWeightSliderIdsJson(this.__wbg_ptr,i,a,b,g);return t=d[0],s=d[1],o(d[0],d[1])}finally{r.__wbindgen_free(t,s,1)}}lodScaleJson(){let e,n;try{const t=r.mapsession_lodScaleJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}lonLatAtScreenJson(e,n){let t,s;try{const i=r.mapsession_lonLatAtScreenJson(this.__wbg_ptr,e,n);return t=i[0],s=i[1],o(i[0],i[1])}finally{r.__wbindgen_free(t,s,1)}}constructor(){const e=r.mapsession_new();return this.__wbg_ptr=e,Q.register(this,this.__wbg_ptr,this),this}pointerDownScreen(e,n,t){r.mapsession_pointerDownScreen(this.__wbg_ptr,e,n,t)}pointerMoveScreen(e,n){r.mapsession_pointerMoveScreen(this.__wbg_ptr,e,n)}pointerUpScreen(e,n){r.mapsession_pointerUpScreen(this.__wbg_ptr,e,n)}prefetchTilesJson(){let e,n;try{const t=r.mapsession_prefetchTilesJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}prefetchVectorTilesJson(){let e,n;try{const t=r.mapsession_prefetchVectorTilesJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}reclampCamera(){r.mapsession_reclampCamera(this.__wbg_ptr)}renderFrame(){const e=r.mapsession_renderFrame(this.__wbg_ptr);if(e[1])throw u(e[0])}rendererReady(){return r.mapsession_rendererReady(this.__wbg_ptr)!==0}setCamera(e,n,t){r.mapsession_setCamera(this.__wbg_ptr,e,n,t)}setLayerStrokeScaleJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.mapsession_setLayerStrokeScaleJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}setLayerVisibilityJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.mapsession_setLayerVisibilityJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}setLodMode(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.mapsession_setLodMode(this.__wbg_ptr,n,t)}setMapThemeJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.mapsession_setMapThemeJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}setRenderMode(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.mapsession_setRenderMode(this.__wbg_ptr,n,t)}setSize(e,n,t){r.mapsession_setSize(this.__wbg_ptr,e,n,t)}setVectorStyle(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.mapsession_setVectorStyle(this.__wbg_ptr,n,t)}syncInteraction(e,n,t){const s=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c,a=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),b=c;var g=w(t)?0:l(t,r.__wbindgen_malloc,r.__wbindgen_realloc),d=c;const S=r.mapsession_syncInteraction(this.__wbg_ptr,s,i,a,b,g,d);if(S[1])throw u(S[0])}syncMapJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.mapsession_syncMapJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}uploadTile(e,n,t,s){const i=p(s,r.__wbindgen_malloc),a=c,b=r.mapsession_uploadTile(this.__wbg_ptr,e,n,t,i,a);if(b[1])throw u(b[0])}uploadVectorTile(e,n,t,s){const i=p(s,r.__wbindgen_malloc),a=c,b=r.mapsession_uploadVectorTile(this.__wbg_ptr,e,n,t,i,a);if(b[1])throw u(b[0])}vectorStyleStr(){let e,n;try{const t=r.mapsession_vectorStyleStr(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}visibleTilesJson(){let e,n;try{const t=r.mapsession_visibleTilesJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}visibleTilesRevision(){return r.mapsession_visibleTilesRevision(this.__wbg_ptr)}visibleVectorTilesJson(){let e,n;try{const t=r.mapsession_visibleVectorTilesJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}visibleVectorTilesRevision(){return r.mapsession_visibleVectorTilesRevision(this.__wbg_ptr)}wheelScreen(e,n,t){r.mapsession_wheelScreen(this.__wbg_ptr,e,n,t)}}Symbol.dispose&&(E.prototype[Symbol.dispose]=E.prototype.free);class U{__destroy_into_raw(){const e=this.__wbg_ptr;return this.__wbg_ptr=0,Y.unregister(this),e}free(){const e=this.__destroy_into_raw();r.__wbg_rastersession_free(e,0)}attachCanvas(e,n,t,s){return r.rastersession_attachCanvas(this.__wbg_ptr,e,n,t,s)}cameraJson(){let e,n;try{const t=r.rastersession_cameraJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}cancelRender(){r.rastersession_cancelRender(this.__wbg_ptr)}gpuReady(){return r.rastersession_gpuReady(this.__wbg_ptr)!==0}holdsRasterImageKey(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;return r.rastersession_holdsRasterImageKey(this.__wbg_ptr,n,t)!==0}marqueeHitsJson(e){let n,t;try{const a=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),b=c,g=r.rastersession_marqueeHitsJson(this.__wbg_ptr,a,b);var s=g[0],i=g[1];if(g[3])throw s=0,i=0,u(g[2]);return n=s,t=i,o(s,i)}finally{r.__wbindgen_free(n,t,1)}}navigatorFitCameraJson(e,n){let t,s;try{const i=r.rastersession_navigatorFitCameraJson(this.__wbg_ptr,e,n);return t=i[0],s=i[1],o(i[0],i[1])}finally{r.__wbindgen_free(t,s,1)}}navigatorViewportOverlayJson(e,n){let t,s;try{const b=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),g=c,d=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),S=c,x=r.rastersession_navigatorViewportOverlayJson(this.__wbg_ptr,b,g,d,S);var i=x[0],a=x[1];if(x[3])throw i=0,a=0,u(x[2]);return t=i,s=a,o(i,a)}finally{r.__wbindgen_free(t,s,1)}}constructor(){const e=r.rastersession_new();return this.__wbg_ptr=e,Y.register(this,this.__wbg_ptr,this),this}pickTargetsAtScreenJson(e,n){let t,s;try{const i=r.rastersession_pickTargetsAtScreenJson(this.__wbg_ptr,e,n);return t=i[0],s=i[1],o(i[0],i[1])}finally{r.__wbindgen_free(t,s,1)}}pointerCancelScreen(){r.rastersession_pointerCancelScreen(this.__wbg_ptr)}pointerDownScreen(e,n,t){r.rastersession_pointerDownScreen(this.__wbg_ptr,e,n,t)}pointerMoveScreen(e,n){r.rastersession_pointerMoveScreen(this.__wbg_ptr,e,n)}pointerUpScreen(e,n){r.rastersession_pointerUpScreen(this.__wbg_ptr,e,n)}releaseRasterImageKey(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.rastersession_releaseRasterImageKey(this.__wbg_ptr,n,t)}renderFrame(){const e=r.rastersession_renderFrame(this.__wbg_ptr);if(e[2])throw u(e[1]);return e[0]!==0}renderProgressJson(){let e,n;try{const t=r.rastersession_renderProgressJson(this.__wbg_ptr);return e=t[0],n=t[1],o(t[0],t[1])}finally{r.__wbindgen_free(e,n,1)}}setActiveUtility(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.rastersession_setActiveUtility(this.__wbg_ptr,n,t)}setBrushOpacity(e){r.rastersession_setBrushOpacity(this.__wbg_ptr,e)}setBrushSize(e){r.rastersession_setBrushSize(this.__wbg_ptr,e)}setCamera(e,n,t){r.rastersession_setCamera(this.__wbg_ptr,e,n,t)}setCanvasThemeJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c;r.rastersession_setCanvasThemeJson(this.__wbg_ptr,n,t)}setSize(e,n,t){r.rastersession_setSize(this.__wbg_ptr,e,n,t)}setViewMode(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;var i=w(n)?0:l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c;r.rastersession_setViewMode(this.__wbg_ptr,t,s,i,a)}shareRasterImageKey(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,i=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c;return r.rastersession_shareRasterImageKey(this.__wbg_ptr,t,s,i,a)!==0}syncDocumentJson(e){const n=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),t=c,s=r.rastersession_syncDocumentJson(this.__wbg_ptr,n,t);if(s[1])throw u(s[0])}syncInteraction(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;var i=w(n)?0:l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),a=c;const b=r.rastersession_syncInteraction(this.__wbg_ptr,t,s,i,a);if(b[1])throw u(b[0])}uploadLayerImage(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,i=p(n,r.__wbindgen_malloc),a=c,b=r.rastersession_uploadLayerImage(this.__wbg_ptr,t,s,i,a);if(b[1])throw u(b[0])}uploadRasterImageKey(e,n){const t=l(e,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c,i=p(n,r.__wbindgen_malloc),a=c,b=r.rastersession_uploadRasterImageKey(this.__wbg_ptr,t,s,i,a);if(b[1])throw u(b[0])}wheelScreen(e,n,t){r.rastersession_wheelScreen(this.__wbg_ptr,e,n,t)}}Symbol.dispose&&(U.prototype[Symbol.dispose]=U.prototype.free);function De(){r.initialize_browser_clock()}function qe(_){const e=p(_,r.__wbindgen_malloc),n=c;return r.semioSetEmojiOutlineFace(e,n)!==0}function Ve(_,e,n,t,s,i,a){const b=p(_,r.__wbindgen_malloc),g=c,d=p(e,r.__wbindgen_malloc),S=c,x=p(n,r.__wbindgen_malloc),se=c,ie=p(t,r.__wbindgen_malloc),oe=c,ae=p(s,r.__wbindgen_malloc),ce=c,be=p(i,r.__wbindgen_malloc),le=c,ue=p(a,r.__wbindgen_malloc),fe=c,q=r.semioSetRuntimeAssets(b,g,d,S,x,se,ie,oe,ae,ce,be,le,ue,fe);if(q[1])throw u(q[0])}function te(){return{__proto__:null,"./framework_os_node_graph_bg.js":{__proto__:null,__wbg_Error_30c8987f7c2ed4e2:function(_,e){return Error(o(_,e))},__wbg_Window_a07901001eb4269f:function(_){return _.Window},__wbg_WorkerGlobalScope_d1b9459d53a39f3d:function(_){return _.WorkerGlobalScope},__wbg___wbindgen_boolean_get_5b446f51afd21013:function(_){const e=_,n=typeof e=="boolean"?e:void 0;return w(n)?16777215:n?1:0},__wbg___wbindgen_debug_string_4687d8d8c2017d52:function(_,e){const n=D(e),t=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;h().setInt32(_+4,s,!0),h().setInt32(_+0,t,!0)},__wbg___wbindgen_is_function_1f9d30630b8b1d3d:function(_){return typeof _=="function"},__wbg___wbindgen_is_null_e343b7d08827ba72:function(_){return _===null},__wbg___wbindgen_is_undefined_8865fb403f8fe9d8:function(_){return _===void 0},__wbg___wbindgen_number_get_2e0e7dee9f701a71:function(_,e){const n=e,t=typeof n=="number"?n:void 0;h().setFloat64(_+8,w(t)?0:t,!0),h().setInt32(_+0,!w(t),!0)},__wbg___wbindgen_rethrow_cb2e88c6b2a16733:function(_){throw _},__wbg___wbindgen_string_get_0380ccaa2f57f0d9:function(_,e){const n=e,t=typeof n=="string"?n:void 0;var s=w(t)?0:l(t,r.__wbindgen_malloc,r.__wbindgen_realloc),i=c;h().setInt32(_+4,i,!0),h().setInt32(_+0,s,!0)},__wbg___wbindgen_throw_41e9ee4f547fc59a:function(_,e){throw new Error(o(_,e))},__wbg__wbg_cb_unref_dcc1a90847f04c41:function(_){_._wbg_cb_unref()},__wbg_arc_03f7717b2e38682a:function(){return f(function(_,e,n,t,s,i){_.arc(e,n,t,s,i)},arguments)},__wbg_beginComputePass_705eb14eefc2b94e:function(_,e){return _.beginComputePass(e)},__wbg_beginPath_8598d895c13f1c86:function(_){_.beginPath()},__wbg_beginRenderPass_10e1d8bb36f2f74e:function(){return f(function(_,e){return _.beginRenderPass(e)},arguments)},__wbg_bezierCurveTo_4e6afc9957d235e6:function(_,e,n,t,s,i,a){_.bezierCurveTo(e,n,t,s,i,a)},__wbg_call_1875a20c43a36133:function(){return f(function(_,e,n,t){return _.call(e,n,t)},arguments)},__wbg_call_187d372bd5fdd4aa:function(){return f(function(_,e,n){return _.call(e,n)},arguments)},__wbg_call_6137034ef55c9d0f:function(){return f(function(_,e){return _.call(e)},arguments)},__wbg_clearBuffer_700f6bba0d974e6c:function(_,e,n){_.clearBuffer(e,n)},__wbg_clearBuffer_b67061873f997b6a:function(_,e,n,t){_.clearBuffer(e,n,t)},__wbg_clearRect_a5e36505218c247a:function(_,e,n,t,s){_.clearRect(e,n,t,s)},__wbg_clip_cd9b9f26b452c3c3:function(_,e){_.clip(j[e])},__wbg_closePath_355eb6da179dd9c2:function(_){_.closePath()},__wbg_configure_3d64c677c7d68a15:function(){return f(function(_,e){_.configure(e)},arguments)},__wbg_copyBufferToBuffer_8bb974c7f9c5f4dc:function(){return f(function(_,e,n,t,s){_.copyBufferToBuffer(e,n,t,s)},arguments)},__wbg_copyBufferToBuffer_8fe240a0000c9e22:function(){return f(function(_,e,n,t,s,i){_.copyBufferToBuffer(e,n,t,s,i)},arguments)},__wbg_copyTextureToTexture_1be188df1e535c0a:function(){return f(function(_,e,n,t){_.copyTextureToTexture(e,n,t)},arguments)},__wbg_createBindGroupLayout_9ea1a44942aaf13e:function(){return f(function(_,e){return _.createBindGroupLayout(e)},arguments)},__wbg_createBindGroup_2320df4db188406c:function(_,e){return _.createBindGroup(e)},__wbg_createBuffer_2f08c0205e04efca:function(){return f(function(_,e){return _.createBuffer(e)},arguments)},__wbg_createCommandEncoder_cd88faca35d9ed68:function(_,e){return _.createCommandEncoder(e)},__wbg_createComputePipeline_3e135ff73c8fc483:function(_,e){return _.createComputePipeline(e)},__wbg_createElement_74049073a11f9c31:function(){return f(function(_,e,n){return _.createElement(o(e,n))},arguments)},__wbg_createPipelineLayout_7a186f2e9bf0d605:function(_,e){return _.createPipelineLayout(e)},__wbg_createRenderPipeline_f48187ba9f7701e8:function(){return f(function(_,e){return _.createRenderPipeline(e)},arguments)},__wbg_createSampler_248bd67c920af37d:function(_,e){return _.createSampler(e)},__wbg_createShaderModule_53701de4fb271c90:function(_,e){return _.createShaderModule(e)},__wbg_createTexture_9e76b80a2dc0d12e:function(){return f(function(_,e){return _.createTexture(e)},arguments)},__wbg_createView_cc96b5bdd3d5bf5e:function(){return f(function(_,e){return _.createView(e)},arguments)},__wbg_dispatchWorkgroupsIndirect_07e3b56efd02764b:function(_,e,n){_.dispatchWorkgroupsIndirect(e,n)},__wbg_dispatchWorkgroups_0cf298d736b85a78:function(_,e,n,t){_.dispatchWorkgroups(e>>>0,n>>>0,t>>>0)},__wbg_document_9854e03c05fc8834:function(_){const e=_.document;return w(e)?0:m(e)},__wbg_drawImage_93d4867540340235:function(){return f(function(_,e,n,t){_.drawImage(e,n,t)},arguments)},__wbg_draw_ad0811de56a2d768:function(_,e,n,t,s){_.draw(e>>>0,n>>>0,t>>>0,s>>>0)},__wbg_end_414453a89205612c:function(_){_.end()},__wbg_end_fb560a3ae8e3624e:function(_){_.end()},__wbg_features_4ce861c12227aa47:function(_){return _.features},__wbg_fillRect_0ef59adb9acb7d06:function(_,e,n,t,s){_.fillRect(e,n,t,s)},__wbg_fill_d8052451087d2a4c:function(_,e){_.fill(j[e])},__wbg_finish_087cb89c65c06eb1:function(_){return _.finish()},__wbg_finish_cfaeede3baf55be1:function(_,e){return _.finish(e)},__wbg_getContext_635e36719cad2623:function(){return f(function(_,e,n){const t=_.getContext(o(e,n));return w(t)?0:m(t)},arguments)},__wbg_getContext_e567868594d2e0c6:function(){return f(function(_,e,n){const t=_.getContext(o(e,n));return w(t)?0:m(t)},arguments)},__wbg_getCurrentTexture_51975ae7185fd15f:function(){return f(function(_){return _.getCurrentTexture()},arguments)},__wbg_getPreferredCanvasFormat_1b8495aeb1d11ab1:function(_){const e=_.getPreferredCanvasFormat();return(y.indexOf(e)+1||96)-1},__wbg_get_31af05bd4842a84f:function(){return f(function(_,e){return Reflect.get(_,e)},arguments)},__wbg_get_fd12a9100976c296:function(_,e){const n=_[e>>>0];return w(n)?0:m(n)},__wbg_gpu_a7c12045c25d009a:function(_){return _.gpu},__wbg_has_b5a46804dc5e62bd:function(_,e,n){return _.has(o(e,n))},__wbg_height_fc97e1a0c2e7331f:function(_){return _.height},__wbg_instanceof_CanvasRenderingContext2d_769208c72dcbf5e6:function(_){let e;try{e=_ instanceof CanvasRenderingContext2D}catch{e=!1}return e},__wbg_instanceof_GpuAdapter_fc7b89fc546de0bc:function(_){let e;try{e=_ instanceof GPUAdapter}catch{e=!1}return e},__wbg_instanceof_GpuCanvasContext_1a39fd0621603553:function(_){let e;try{e=_ instanceof GPUCanvasContext}catch{e=!1}return e},__wbg_instanceof_HtmlCanvasElement_0a30c11fbbf41841:function(_){let e;try{e=_ instanceof HTMLCanvasElement}catch{e=!1}return e},__wbg_instanceof_Window_82d71df4eddf88bc:function(_){let e;try{e=_ instanceof Window}catch{e=!1}return e},__wbg_kernelhost_new:function(_){return L.__wrap(_)},__wbg_label_47480289cc2bce71:function(_,e){const n=e.label,t=l(n,r.__wbindgen_malloc,r.__wbindgen_realloc),s=c;h().setInt32(_+4,s,!0),h().setInt32(_+0,t,!0)},__wbg_lineTo_63fac7d60279d95e:function(_,e,n){_.lineTo(e,n)},__wbg_mapAsync_bb0029907dd91181:function(_,e,n,t){return _.mapAsync(e>>>0,n,t)},__wbg_moveTo_037e3deefec91ae1:function(_,e,n){_.moveTo(e,n)},__wbg_navigator_2156486643462a87:function(_){return _.navigator},__wbg_navigator_c9bce48d4b578c9c:function(_){return _.navigator},__wbg_new_617a8cdb8bb1130e:function(){return new Object},__wbg_new_ee2291f50781bf1d:function(){return new Array},__wbg_new_typed_b01cb72a8af741a3:function(_,e){try{var n={a:_,b:e},t=(s,i)=>{const a=n.a;n.a=0;try{return pe(a,n.b,s,i)}finally{n.a=a}};return new Promise(t)}finally{n.a=0}},__wbg_new_with_u8_clamped_array_and_sh_af3f0dee40638e18:function(){return f(function(_,e,n,t){return new ImageData(Fe(_,e),n>>>0,t>>>0)},arguments)},__wbg_now_aa4ccb83129e9e55:function(){return Date.now()},__wbg_onSubmittedWorkDone_1460145eecea40ef:function(_){return _.onSubmittedWorkDone()},__wbg_ownerDocument_32ced9dbf52cf8d2:function(_){const e=_.ownerDocument;return w(e)?0:m(e)},__wbg_push_2baf45db356cf468:function(_,e){return _.push(e)},__wbg_putImageData_11570c06086c9e05:function(){return f(function(_,e,n,t){_.putImageData(e,n,t)},arguments)},__wbg_quadraticCurveTo_4f57843d21c4f90d:function(_,e,n,t,s){_.quadraticCurveTo(e,n,t,s)},__wbg_querySelectorAll_6aebfe3df1fb2014:function(){return f(function(_,e,n){return _.querySelectorAll(o(e,n))},arguments)},__wbg_queueMicrotask_9833f9a49df95a49:function(_){return _.queueMicrotask},__wbg_queueMicrotask_a72f977e97f23c5f:function(_){queueMicrotask(_)},__wbg_queue_65d985f3e6d786a6:function(_){return _.queue},__wbg_rect_c6f60004ffec8f09:function(_,e,n,t,s){_.rect(e,n,t,s)},__wbg_requestAdapter_9ff5c9d1ff271165:function(_,e){return _.requestAdapter(e)},__wbg_requestDevice_c1c34f88a477e509:function(_,e){return _.requestDevice(e)},__wbg_resolve_0076e10020304ede:function(_){return Promise.resolve(_)},__wbg_restore_c93ba7571816b182:function(_){_.restore()},__wbg_run_6e1f787af721bfe6:function(_,e,n){try{var t={a:e,b:n},s=()=>{const i=t.a;t.a=0;try{return ge(i,t.b)}finally{t.a=i}};return _.run(s)}finally{t.a=0}},__wbg_save_f32554f1747071d1:function(_){_.save()},__wbg_setAttribute_9e7d603908f63705:function(){return f(function(_,e,n,t,s){_.setAttribute(o(e,n),o(t,s))},arguments)},__wbg_setBindGroup_4ba56e1e0d26f244:function(){return f(function(_,e,n,t,s,i,a){_.setBindGroup(e>>>0,n,_e(t,s),i,a>>>0)},arguments)},__wbg_setBindGroup_6124849cc8547086:function(_,e,n){_.setBindGroup(e>>>0,n)},__wbg_setBindGroup_79afcff8b9db8be3:function(){return f(function(_,e,n,t,s,i,a){_.setBindGroup(e>>>0,n,_e(t,s),i,a>>>0)},arguments)},__wbg_setBindGroup_84eb639ac393a9f4:function(_,e,n){_.setBindGroup(e>>>0,n)},__wbg_setLineDash_9fc0f9169c542b64:function(){return f(function(_,e){_.setLineDash(e)},arguments)},__wbg_setPipeline_95c76ab8da697fcf:function(_,e){_.setPipeline(e)},__wbg_setPipeline_bab24dbce96903b9:function(_,e){_.setPipeline(e)},__wbg_setTransform_fa787a8f0adc1ade:function(){return f(function(_,e,n,t,s,i,a){_.setTransform(e,n,t,s,i,a)},arguments)},__wbg_set_145a351398b48c65:function(){return f(function(_,e,n){return Reflect.set(_,e,n)},arguments)},__wbg_set_a_5f6e488475272136:function(_,e){_.a=e},__wbg_set_access_091f317905cd76a5:function(_,e){_.access=Re[e]},__wbg_set_address_mode_u_a37cf1035585c638:function(_,e){_.addressModeU=P[e]},__wbg_set_address_mode_v_8ac049e029caef76:function(_,e){_.addressModeV=P[e]},__wbg_set_address_mode_w_eb9260ee11729e92:function(_,e){_.addressModeW=P[e]},__wbg_set_alpha_aa2e606e9e647b21:function(_,e){_.alpha=e},__wbg_set_alpha_mode_92402195b3ae1ee7:function(_,e){_.alphaMode=ye[e]},__wbg_set_alpha_to_coverage_enabled_b4ce9c3f7f8b7ad7:function(_,e){_.alphaToCoverageEnabled=e!==0},__wbg_set_array_layer_count_daec613068108a9d:function(_,e){_.arrayLayerCount=e>>>0},__wbg_set_array_stride_c2c009eabc18b5f6:function(_,e){_.arrayStride=e},__wbg_set_aspect_77332ac136ee94eb:function(_,e){_.aspect=$[e]},__wbg_set_aspect_a823a14d00d42d37:function(_,e){_.aspect=$[e]},__wbg_set_attributes_05f9117fd32ca606:function(_,e){_.attributes=e},__wbg_set_b_688365d692bba214:function(_,e){_.b=e},__wbg_set_base_array_layer_cc6c68d233489c4b:function(_,e){_.baseArrayLayer=e>>>0},__wbg_set_base_mip_level_e07a3efe9006d5ea:function(_,e){_.baseMipLevel=e>>>0},__wbg_set_beginning_of_pass_write_index_27be5b0b35ec3de0:function(_,e){_.beginningOfPassWriteIndex=e>>>0},__wbg_set_beginning_of_pass_write_index_c12e7856ee670800:function(_,e){_.beginningOfPassWriteIndex=e>>>0},__wbg_set_bind_group_layouts_5325d038771af328:function(_,e){_.bindGroupLayouts=e},__wbg_set_binding_b6b0fe5c281b8c69:function(_,e){_.binding=e>>>0},__wbg_set_binding_f3c188a8cd21455b:function(_,e){_.binding=e>>>0},__wbg_set_blend_8d6e9c08b5702a09:function(_,e){_.blend=e},__wbg_set_buffer_55f096330c8912b4:function(_,e){_.buffer=e},__wbg_set_buffer_e89095a9f0cafad3:function(_,e){_.buffer=e},__wbg_set_buffers_85a7238f4ef28ab4:function(_,e){_.buffers=e},__wbg_set_bytes_per_row_91681ca78d744888:function(_,e){_.bytesPerRow=e>>>0},__wbg_set_clear_value_642701f928a5ccb3:function(_,e){_.clearValue=e},__wbg_set_code_56e2d45ec1ff6c2d:function(_,e,n){_.code=o(e,n)},__wbg_set_color_attachments_abe67f6631926e28:function(_,e){_.colorAttachments=e},__wbg_set_color_bc393d7efc3c8594:function(_,e){_.color=e},__wbg_set_compare_1509dc1a5420943f:function(_,e){_.compare=A[e]},__wbg_set_compare_42211fbf15e3b850:function(_,e){_.compare=A[e]},__wbg_set_compute_5a859e405c9eb6c6:function(_,e){_.compute=e},__wbg_set_count_26a934d1cd07d080:function(_,e){_.count=e>>>0},__wbg_set_cull_mode_9d466c1ab414cac8:function(_,e){_.cullMode=ve[e]},__wbg_set_depth_bias_428c9340b0fd937b:function(_,e){_.depthBias=e},__wbg_set_depth_bias_clamp_f009599ca67fa30c:function(_,e){_.depthBiasClamp=e},__wbg_set_depth_bias_slope_scale_7125880b4cb7a951:function(_,e){_.depthBiasSlopeScale=e},__wbg_set_depth_clear_value_442bf492734f63b6:function(_,e){_.depthClearValue=e},__wbg_set_depth_compare_30e9ea552da12fe2:function(_,e){_.depthCompare=A[e]},__wbg_set_depth_fail_op_5e42dc3e4c382951:function(_,e){_.depthFailOp=O[e]},__wbg_set_depth_load_op_34d430b74bb36d91:function(_,e){_.depthLoadOp=F[e]},__wbg_set_depth_or_array_layers_4bbbeadacb393f02:function(_,e){_.depthOrArrayLayers=e>>>0},__wbg_set_depth_read_only_138a11b10c731094:function(_,e){_.depthReadOnly=e!==0},__wbg_set_depth_stencil_1bd50dbc450c8650:function(_,e){_.depthStencil=e},__wbg_set_depth_stencil_attachment_1ee0d93bc3273369:function(_,e){_.depthStencilAttachment=e},__wbg_set_depth_store_op_0ea0a215313dbda7:function(_,e){_.depthStoreOp=W[e]},__wbg_set_depth_write_enabled_64c2e7f6fa4b6b7b:function(_,e){_.depthWriteEnabled=e!==0},__wbg_set_device_0d774b66e7288f72:function(_,e){_.device=e},__wbg_set_dimension_174ad7e2fb67fb4e:function(_,e){_.dimension=M[e]},__wbg_set_dimension_36e13ccecae5af4b:function(_,e){_.dimension=Le[e]},__wbg_set_dst_factor_1ed75271a89a711e:function(_,e){_.dstFactor=K[e]},__wbg_set_end_of_pass_write_index_e8f52fc08bc0603e:function(_,e){_.endOfPassWriteIndex=e>>>0},__wbg_set_end_of_pass_write_index_f4ab90c5743df805:function(_,e){_.endOfPassWriteIndex=e>>>0},__wbg_set_entries_3017e6132f938c6e:function(_,e){_.entries=e},__wbg_set_entries_fc76ca4d7da6a709:function(_,e){_.entries=e},__wbg_set_entry_point_4443daff87d82ef1:function(_,e,n){_.entryPoint=o(e,n)},__wbg_set_entry_point_6fec5723cc790927:function(_,e,n){_.entryPoint=o(e,n)},__wbg_set_entry_point_8db3b6d103e3b865:function(_,e,n){_.entryPoint=o(e,n)},__wbg_set_external_texture_825fe2bc7a0c0603:function(_,e){_.externalTexture=e},__wbg_set_fail_op_77ab26c98f847b65:function(_,e){_.failOp=O[e]},__wbg_set_fillStyle_a2961b4d44e572af:function(_,e,n){_.fillStyle=o(e,n)},__wbg_set_format_1786adb7bc74c7c9:function(_,e){_.format=y[e]},__wbg_set_format_6606f5c1fba6f459:function(_,e){_.format=Pe[e]},__wbg_set_format_90860b0321868db4:function(_,e){_.format=y[e]},__wbg_set_format_abf7a1bc5425c56a:function(_,e){_.format=y[e]},__wbg_set_format_d347899cd860709c:function(_,e){_.format=y[e]},__wbg_set_format_e9d4b1475bb3bd3b:function(_,e){_.format=y[e]},__wbg_set_format_f9341112e43ea182:function(_,e){_.format=y[e]},__wbg_set_fragment_1a595620425637e1:function(_,e){_.fragment=e},__wbg_set_front_face_50cdf4eb61504a46:function(_,e){_.frontFace=Se[e]},__wbg_set_g_d4d1d77cf8fdd362:function(_,e){_.g=e},__wbg_set_has_dynamic_offset_7d30014fdbfe90c5:function(_,e){_.hasDynamicOffset=e!==0},__wbg_set_height_c9789c1c77eaedff:function(_,e){_.height=e>>>0},__wbg_set_height_e8b5483b8c117d5e:function(_,e){_.height=e>>>0},__wbg_set_height_fde391767df1ce27:function(_,e){_.height=e>>>0},__wbg_set_label_03d2396d4655a3e1:function(_,e,n){_.label=o(e,n)},__wbg_set_label_0c1bd0e976cf0a9a:function(_,e,n){_.label=o(e,n)},__wbg_set_label_1175a3329a06e52b:function(_,e,n){_.label=o(e,n)},__wbg_set_label_2d2227f4d5991e50:function(_,e,n){_.label=o(e,n)},__wbg_set_label_2f592bd1be3db6b3:function(_,e,n){_.label=o(e,n)},__wbg_set_label_4a1dd4244f80abc9:function(_,e,n){_.label=o(e,n)},__wbg_set_label_8b0da33fd11b2572:function(_,e,n){_.label=o(e,n)},__wbg_set_label_8fd860a36d2c7b74:function(_,e,n){_.label=o(e,n)},__wbg_set_label_bae57fb9f24fde5c:function(_,e,n){_.label=o(e,n)},__wbg_set_label_be45aed56e4b9fee:function(_,e,n){_.label=o(e,n)},__wbg_set_label_c47c451211e2f6d2:function(_,e,n){_.label=o(e,n)},__wbg_set_label_cd567b7b35838e4c:function(_,e,n){_.label=o(e,n)},__wbg_set_label_d1c24b5a7a3ac31d:function(_,e,n){_.label=o(e,n)},__wbg_set_label_dcd98efbb9370da8:function(_,e,n){_.label=o(e,n)},__wbg_set_label_f92ae11c77d74198:function(_,e,n){_.label=o(e,n)},__wbg_set_layout_19e558a0fa724e95:function(_,e){_.layout=e},__wbg_set_layout_7c5ba5bdcde8a0f0:function(_,e){_.layout=e},__wbg_set_layout_eeef59714f5bf48b:function(_,e){_.layout=e},__wbg_set_lineCap_c9b7bdd3b7f5ce74:function(_,e,n){_.lineCap=o(e,n)},__wbg_set_lineDashOffset_18a92ebe34cd9fa3:function(_,e){_.lineDashOffset=e},__wbg_set_lineJoin_c1780f2096e6f970:function(_,e,n){_.lineJoin=o(e,n)},__wbg_set_lineWidth_cc15473552c60c9c:function(_,e){_.lineWidth=e},__wbg_set_load_op_56844f51434037bf:function(_,e){_.loadOp=F[e]},__wbg_set_lod_max_clamp_3f157633f32c9f94:function(_,e){_.lodMaxClamp=e},__wbg_set_lod_min_clamp_7e246c739fb1a854:function(_,e){_.lodMinClamp=e},__wbg_set_mag_filter_69d846b974d4bcc0:function(_,e){_.magFilter=N[e]},__wbg_set_mapped_at_creation_48de4735fab51e78:function(_,e){_.mappedAtCreation=e!==0},__wbg_set_mask_0c49a66362fc0079:function(_,e){_.mask=e>>>0},__wbg_set_max_anisotropy_3ef0d5bca2336cc7:function(_,e){_.maxAnisotropy=e},__wbg_set_min_binding_size_689661b9ed25e083:function(_,e){_.minBindingSize=e},__wbg_set_min_filter_fbf2d8d9f503dcd7:function(_,e){_.minFilter=N[e]},__wbg_set_mip_level_246db61be15bdd69:function(_,e){_.mipLevel=e>>>0},__wbg_set_mip_level_count_72f8bc1f80f7539b:function(_,e){_.mipLevelCount=e>>>0},__wbg_set_mip_level_count_b19a0d9192e62d5d:function(_,e){_.mipLevelCount=e>>>0},__wbg_set_mipmap_filter_17fd50a3898fd5ff:function(_,e){_.mipmapFilter=Je[e]},__wbg_set_module_08ad08e736d8edbf:function(_,e){_.module=e},__wbg_set_module_14e471fdd94c582d:function(_,e){_.module=e},__wbg_set_module_9b938909233aed50:function(_,e){_.module=e},__wbg_set_multisample_85f073947b782d07:function(_,e){_.multisample=e},__wbg_set_multisampled_40505c1381e1c32c:function(_,e){_.multisampled=e!==0},__wbg_set_offset_73156b0e0b41d79a:function(_,e){_.offset=e},__wbg_set_offset_8d9d9afffa18b591:function(_,e){_.offset=e},__wbg_set_offset_a097a8050a3a9a33:function(_,e){_.offset=e},__wbg_set_operation_b5862f5a1a143b30:function(_,e){_.operation=me[e]},__wbg_set_origin_9b3b0fbe0a5dc469:function(_,e){_.origin=e},__wbg_set_pass_op_e9470d1262fb8a8b:function(_,e){_.passOp=O[e]},__wbg_set_power_preference_c0d3fa7ce46b1a2e:function(_,e){_.powerPreference=Ce[e]},__wbg_set_primitive_369241acd17871f1:function(_,e){_.primitive=e},__wbg_set_query_set_18679a8580267d5a:function(_,e){_.querySet=e},__wbg_set_query_set_f1314b06c84c4b00:function(_,e){_.querySet=e},__wbg_set_r_527e5a41c4b1a846:function(_,e){_.r=e},__wbg_set_required_features_54918de8185c5fab:function(_,e){_.requiredFeatures=e},__wbg_set_required_limits_3b031f66f838f4e3:function(_,e){_.requiredLimits=e},__wbg_set_resolve_target_fe76b3f99cf72078:function(_,e){_.resolveTarget=e},__wbg_set_resource_fe385d2e3dadaf63:function(_,e){_.resource=e},__wbg_set_rows_per_image_d198b7e73a38978b:function(_,e){_.rowsPerImage=e>>>0},__wbg_set_sample_count_865e1d19b84e27e6:function(_,e){_.sampleCount=e>>>0},__wbg_set_sample_type_7088b1efddce6a69:function(_,e){_.sampleType=Ie[e]},__wbg_set_sampler_8c5d7fb1b02058c6:function(_,e){_.sampler=e},__wbg_set_shader_location_0ff30a733291a396:function(_,e){_.shaderLocation=e>>>0},__wbg_set_size_1e6281b07cd39177:function(_,e){_.size=e},__wbg_set_size_41cd9255ca1e4242:function(_,e){_.size=e},__wbg_set_size_a61ff22205255d61:function(_,e){_.size=e},__wbg_set_src_factor_1c4f755f8676df1b:function(_,e){_.srcFactor=K[e]},__wbg_set_stencil_back_6ef4683123b19b25:function(_,e){_.stencilBack=e},__wbg_set_stencil_clear_value_10b58f674d0177c2:function(_,e){_.stencilClearValue=e>>>0},__wbg_set_stencil_front_aeb8580a97e5424b:function(_,e){_.stencilFront=e},__wbg_set_stencil_load_op_f20a90a66acd3d8c:function(_,e){_.stencilLoadOp=F[e]},__wbg_set_stencil_read_mask_2954f260d47349ea:function(_,e){_.stencilReadMask=e>>>0},__wbg_set_stencil_read_only_fb489d191b6d969b:function(_,e){_.stencilReadOnly=e!==0},__wbg_set_stencil_store_op_477c4cf6422dfa3f:function(_,e){_.stencilStoreOp=W[e]},__wbg_set_stencil_write_mask_3f8e9b3781814a95:function(_,e){_.stencilWriteMask=e>>>0},__wbg_set_step_mode_a35aef328761c452:function(_,e){_.stepMode=Ae[e]},__wbg_set_storage_texture_ab9eed9786337ef0:function(_,e){_.storageTexture=e},__wbg_set_store_op_caeede4654b3d847:function(_,e){_.storeOp=W[e]},__wbg_set_strip_index_format_0cd0510e166c4ec4:function(_,e){_.stripIndexFormat=xe[e]},__wbg_set_strokeStyle_d51608fa918b53d4:function(_,e,n){_.strokeStyle=o(e,n)},__wbg_set_targets_6b0b3bdd87f35668:function(_,e){_.targets=e},__wbg_set_texture_16d2be474ce6ad0c:function(_,e){_.texture=e},__wbg_set_texture_e25a73da75cf5808:function(_,e){_.texture=e},__wbg_set_timestamp_writes_26336a2ad72cdcaf:function(_,e){_.timestampWrites=e},__wbg_set_timestamp_writes_c552d52fbb417005:function(_,e){_.timestampWrites=e},__wbg_set_topology_beefb3aca0612b00:function(_,e){_.topology=Te[e]},__wbg_set_type_38961e08504ca674:function(_,e){_.type=he[e]},__wbg_set_type_c1eebc19f8a6aeb9:function(_,e){_.type=ke[e]},__wbg_set_unclipped_depth_5a4f7eb57fe006b2:function(_,e){_.unclippedDepth=e!==0},__wbg_set_usage_7f0dda8309469b1c:function(_,e){_.usage=e>>>0},__wbg_set_usage_7fa9cd18d1104aca:function(_,e){_.usage=e>>>0},__wbg_set_usage_908213a4d4bb8bde:function(_,e){_.usage=e>>>0},__wbg_set_usage_ae014e77ff77ce06:function(_,e){_.usage=e>>>0},__wbg_set_vertex_a4951dd9a7a4ed54:function(_,e){_.vertex=e},__wbg_set_view_bdeab150b5f0768c:function(_,e){_.view=e},__wbg_set_view_dbd0294573f64d05:function(_,e){_.view=e},__wbg_set_view_dimension_263387976511ebc9:function(_,e){_.viewDimension=M[e]},__wbg_set_view_dimension_3ed01b237e85826f:function(_,e){_.viewDimension=M[e]},__wbg_set_view_formats_bab284fc81b40e70:function(_,e){_.viewFormats=e},__wbg_set_view_formats_fe531a043efb71fa:function(_,e){_.viewFormats=e},__wbg_set_visibility_1bca121a89accba5:function(_,e){_.visibility=e>>>0},__wbg_set_width_0ca908d167690992:function(_,e){_.width=e>>>0},__wbg_set_width_1a5e2e86fa5bdcd8:function(_,e){_.width=e>>>0},__wbg_set_width_b0e1267db4b196b5:function(_,e){_.width=e>>>0},__wbg_set_write_mask_144b25e2bd909124:function(_,e){_.writeMask=e>>>0},__wbg_set_x_56f0c2c08a62725c:function(_,e){_.x=e>>>0},__wbg_set_y_04fb8ce84735b4e1:function(_,e){_.y=e>>>0},__wbg_set_z_a51316db27a4941e:function(_,e){_.z=e>>>0},__wbg_static_accessor_CREATE_TASK_7e310091636beacc:function(){const _=typeof console>"u"?null:console?.createTask;return w(_)?0:m(_)},__wbg_static_accessor_GLOBAL_266715b9d96ba635:function(){const _=typeof global>"u"?null:global;return w(_)?0:m(_)},__wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179:function(){const _=typeof globalThis>"u"?null:globalThis;return w(_)?0:m(_)},__wbg_static_accessor_SELF_0b583911f537483a:function(){const _=typeof self>"u"?null:self;return w(_)?0:m(_)},__wbg_static_accessor_WINDOW_d7f903d1508cbdc4:function(){const _=typeof window>"u"?null:window;return w(_)?0:m(_)},__wbg_strokeRect_c6e73405ca787ae9:function(_,e,n,t,s){_.strokeRect(e,n,t,s)},__wbg_stroke_385d731098398489:function(_){_.stroke()},__wbg_submit_1290d44bb76ecef4:function(_,e){_.submit(e)},__wbg_then_4e48da6c0a644c56:function(_,e,n){return _.then(e,n)},__wbg_then_c949d5a25a4e78f8:function(_,e,n){return _.then(e,n)},__wbg_then_e71170d78fcf8954:function(_,e){return _.then(e)},__wbg_width_3d0dce3d9892e35e:function(_){return _.width},__wbg_writeBuffer_b4bdd36178348ca5:function(){return f(function(_,e,n,t,s,i,a){_.writeBuffer(e,n,z(t,s),i,a)},arguments)},__wbg_writeTexture_b45b69132e46a227:function(){return f(function(_,e,n,t,s,i){_.writeTexture(e,z(n,t),s,i)},arguments)},__wbindgen_generic_0000000000000001:function(_,e){return ne(_,e,de)},__wbindgen_generic_0000000000000002:function(_,e){return ne(_,e,we)},__wbindgen_generic_0000000000000003:function(_){return _},__wbindgen_generic_0000000000000004:function(_,e){return o(_,e)},__wbindgen_generic_0000000000000005:function(_,e){var n=z(_,e).slice();return r.__wbindgen_free(_,e*1,1),n},__wbindgen_init_externref_table:function(){const _=r.__wbindgen_externrefs,e=_.grow(4);_.set(0,void 0),_.set(e+0,void 0),_.set(e+1,null),_.set(e+2,!0),_.set(e+3,!1)}}}}function ge(_,e){return r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___bool__true_(_,e)!==0}function de(_,e,n){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue______true_(_,e,n)}function we(_,e,n){const t=r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue__core_8fe76868c62e5d26___result__Result_____wasm_bindgen_db9bc98c65491246___JsError___true_(_,e,n);if(t[1])throw u(t[0])}function pe(_,e,n,t){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined_______true_(_,e,n,t)}const j=["nonzero","evenodd"],P=["clamp-to-edge","repeat","mirror-repeat"],K=["zero","one","src","one-minus-src","src-alpha","one-minus-src-alpha","dst","one-minus-dst","dst-alpha","one-minus-dst-alpha","src-alpha-saturated","constant","one-minus-constant","src1","one-minus-src1","src1-alpha","one-minus-src1-alpha"],me=["add","subtract","reverse-subtract","min","max"],he=["uniform","storage","read-only-storage"],ye=["opaque","premultiplied"],A=["never","less","equal","less-equal","greater","not-equal","greater-equal","always"],ve=["none","front","back"],N=["nearest","linear"],Se=["ccw","cw"],xe=["uint16","uint32"],F=["load","clear"],Je=["nearest","linear"],Ce=["low-power","high-performance"],Te=["point-list","line-list","line-strip","triangle-list","triangle-strip"],ke=["filtering","non-filtering","comparison"],O=["keep","zero","replace","invert","increment-clamp","decrement-clamp","increment-wrap","decrement-wrap"],Re=["write-only","read-only","read-write"],W=["store","discard"],$=["all","stencil-only","depth-only"],Le=["1d","2d","3d"],y=["r8unorm","r8snorm","r8uint","r8sint","r16uint","r16sint","r16float","rg8unorm","rg8snorm","rg8uint","rg8sint","r32uint","r32sint","r32float","rg16uint","rg16sint","rg16float","rgba8unorm","rgba8unorm-srgb","rgba8snorm","rgba8uint","rgba8sint","bgra8unorm","bgra8unorm-srgb","rgb9e5ufloat","rgb10a2uint","rgb10a2unorm","rg11b10ufloat","rg32uint","rg32sint","rg32float","rgba16uint","rgba16sint","rgba16float","rgba32uint","rgba32sint","rgba32float","stencil8","depth16unorm","depth24plus","depth24plus-stencil8","depth32float","depth32float-stencil8","bc1-rgba-unorm","bc1-rgba-unorm-srgb","bc2-rgba-unorm","bc2-rgba-unorm-srgb","bc3-rgba-unorm","bc3-rgba-unorm-srgb","bc4-r-unorm","bc4-r-snorm","bc5-rg-unorm","bc5-rg-snorm","bc6h-rgb-ufloat","bc6h-rgb-float","bc7-rgba-unorm","bc7-rgba-unorm-srgb","etc2-rgb8unorm","etc2-rgb8unorm-srgb","etc2-rgb8a1unorm","etc2-rgb8a1unorm-srgb","etc2-rgba8unorm","etc2-rgba8unorm-srgb","eac-r11unorm","eac-r11snorm","eac-rg11unorm","eac-rg11snorm","astc-4x4-unorm","astc-4x4-unorm-srgb","astc-5x4-unorm","astc-5x4-unorm-srgb","astc-5x5-unorm","astc-5x5-unorm-srgb","astc-6x5-unorm","astc-6x5-unorm-srgb","astc-6x6-unorm","astc-6x6-unorm-srgb","astc-8x5-unorm","astc-8x5-unorm-srgb","astc-8x6-unorm","astc-8x6-unorm-srgb","astc-8x8-unorm","astc-8x8-unorm-srgb","astc-10x5-unorm","astc-10x5-unorm-srgb","astc-10x6-unorm","astc-10x6-unorm-srgb","astc-10x8-unorm","astc-10x8-unorm-srgb","astc-10x10-unorm","astc-10x10-unorm-srgb","astc-12x10-unorm","astc-12x10-unorm-srgb","astc-12x12-unorm","astc-12x12-unorm-srgb"],Ie=["float","unfilterable-float","depth","sint","uint"],M=["1d","2d","2d-array","cube","cube-array","3d"],Pe=["uint8","uint8x2","uint8x4","sint8","sint8x2","sint8x4","unorm8","unorm8x2","unorm8x4","snorm8","snorm8x2","snorm8x4","uint16","uint16x2","uint16x4","sint16","sint16x2","sint16x4","unorm16","unorm16x2","unorm16x4","snorm16","snorm16x2","snorm16x4","float16","float16x2","float16x4","float32","float32x2","float32x3","float32x4","uint32","uint32x2","uint32x3","uint32x4","sint32","sint32x2","sint32x3","sint32x4","unorm10-10-10-2","unorm8x4-bgra"],Ae=["vertex","instance"],H=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_dagsession_free(_,1)),Z=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_graphsession_free(_,1)),X=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_kernelhost_free(_,1)),Q=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_mapsession_free(_,1)),Y=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbg_rastersession_free(_,1));function m(_){const e=r.__externref_table_alloc();return r.__wbindgen_externrefs.set(e,_),e}const ee=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(_=>r.__wbindgen_destroy_closure(_.a,_.b));function D(_){const e=typeof _;if(e=="number"||e=="boolean"||_==null)return`${_}`;if(e=="string")return`"${_}"`;if(e=="symbol"){const s=_.description;return s==null?"Symbol":`Symbol(${s})`}if(e=="function"){const s=_.name;return typeof s=="string"&&s.length>0?`Function(${s})`:"Function"}if(Array.isArray(_)){const s=_.length;let i="[";s>0&&(i+=D(_[0]));for(let a=1;a<s;a++)i+=", "+D(_[a]);return i+="]",i}const n=/\[object ([^\]]+)\]/.exec(toString.call(_));let t;if(n&&n.length>1)t=n[1];else return toString.call(_);if(t=="Object")try{return"Object("+JSON.stringify(_)+")"}catch{return"Object"}return _ instanceof Error?`${_.name}: ${_.message}
${_.stack}`:t}function _e(_,e){return _=_>>>0,Oe().subarray(_/4,_/4+e)}function z(_,e){return _=_>>>0,J().subarray(_/1,_/1+e)}function Fe(_,e){return _=_>>>0,We().subarray(_/1,_/1+e)}let v=null;function h(){return(v===null||v.buffer.detached===!0||v.buffer.detached===void 0&&v.buffer!==r.memory.buffer)&&(v=new DataView(r.memory.buffer)),v}function o(_,e){return ze(_>>>0,e)}let C=null;function Oe(){return(C===null||C.byteLength===0)&&(C=new Uint32Array(r.memory.buffer)),C}let T=null;function J(){return(T===null||T.byteLength===0)&&(T=new Uint8Array(r.memory.buffer)),T}let k=null;function We(){return(k===null||k.byteLength===0)&&(k=new Uint8ClampedArray(r.memory.buffer)),k}function f(_,e){try{return _.apply(this,e)}catch(n){const t=m(n);r.__wbindgen_exn_store(t)}}function w(_){return _==null}function ne(_,e,n){const t={a:_,b:e,cnt:1},s=(...i)=>{t.cnt++;const a=t.a;t.a=0;try{return n(a,t.b,...i)}finally{t.a=a,s._wbg_cb_unref()}};return s._wbg_cb_unref=()=>{--t.cnt===0&&(r.__wbindgen_destroy_closure(t.a,t.b),t.a=0,ee.unregister(t))},ee.register(s,t,t),s}function p(_,e){const n=e(_.length*1,1)>>>0;return J().set(_,n/1),c=_.length,n}function l(_,e,n){if(n===void 0){const b=R.encode(_),g=e(b.length,1)>>>0;return J().subarray(g,g+b.length).set(b),c=b.length,g}let t=_.length,s=e(t,1)>>>0;const i=J();let a=0;for(;a<t;a++){const b=_.charCodeAt(a);if(b>127)break;i[s+a]=b}if(a!==t){a!==0&&(_=_.slice(a)),s=n(s,t,t=a+_.length*3,1)>>>0;const b=J().subarray(s+a,s+t),g=R.encodeInto(_,b);a+=g.written,s=n(s,t,a,1)>>>0}return c=a,s}function u(_){const e=r.__wbindgen_externrefs.get(_);return r.__externref_table_dealloc(_),e}let I=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0});I.decode();const Me=2146435072;let B=0;function ze(_,e){return B+=e,B>=Me&&(I=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0}),I.decode(),B=e),I.decode(J().subarray(_,_+e))}const R=new TextEncoder;"encodeInto"in R||(R.encodeInto=function(_,e){const n=R.encode(_);return e.set(n),{read:_.length,written:n.length}});let c=0,r;function re(_,e){return r=_.exports,v=null,C=null,T=null,k=null,r.__wbindgen_start(),r}async function Be(_,e){if(typeof Response=="function"&&_ instanceof Response){if(!_.ok)throw new Error(`failed to fetch Wasm: ${_.status} ${_.statusText} fetching '${_.url}'`);if(typeof WebAssembly.instantiateStreaming=="function")try{return await WebAssembly.instantiateStreaming(_,e)}catch(s){if(n(_.type)&&_.headers.get("Content-Type")!=="application/wasm")console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n",s);else throw s}const t=await _.arrayBuffer();return await WebAssembly.instantiate(t,e)}else{const t=await WebAssembly.instantiate(_,e);return t instanceof WebAssembly.Instance?{instance:t,module:_}:t}function n(t){switch(t){case"basic":case"cors":case"default":return!0}return!1}}function Ge(_){if(r!==void 0)return r;_!==void 0&&(Object.getPrototypeOf(_)===Object.prototype?{module:_}=_:console.warn("using deprecated parameters for `initSync()`; pass a single object instead"));const e=te();_ instanceof WebAssembly.Module||(_=new WebAssembly.Module(_));const n=new WebAssembly.Instance(_,e);return re(n)}async function Ee(_){if(r!==void 0)return r;_!==void 0&&(Object.getPrototypeOf(_)===Object.prototype?{module_or_path:_}=_:console.warn("using deprecated parameters for the initialization function; pass a single object instead")),_===void 0&&(_=new URL(""+new URL(""+new URL("framework_os_node_graph_bg-uxIlI9Tz-Dmt-OcXW.wasm",import.meta.url).href,import.meta.url).href,import.meta.url));const e=te();(typeof _=="string"||typeof Request=="function"&&_ instanceof Request||typeof URL=="function"&&_ instanceof URL)&&(_=fetch(_));const{instance:n,module:t}=await Be(await _,e);return re(n)}export{V as DagSession,G as GraphSession,L as KernelHost,E as MapSession,U as RasterSession,Ee as default,Ge as initSync,De as initialize_browser_clock,qe as semioSetEmojiOutlineFace,Ve as semioSetRuntimeAssets};
