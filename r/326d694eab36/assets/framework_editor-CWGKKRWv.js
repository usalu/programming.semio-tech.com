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

class F{__destroy_into_raw(){const _=this.__wbg_ptr;return this.__wbg_ptr=0,I.unregister(this),_}free(){const _=this.__destroy_into_raw();r.__wbg_editorsession_free(_,0)}anchor(){return r.editorsession_anchor(this.__wbg_ptr)>>>0}applyTextEditsJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_applyTextEditsJson(this.__wbg_ptr,t,n)}attachCanvas(_,t,n,o){return r.editorsession_attachCanvas(this.__wbg_ptr,_,t,n,o)}backspace(){r.editorsession_backspace(this.__wbg_ptr)}cameraJson(){let _,t;try{const n=r.editorsession_cameraJson(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}caretWorldJson(){let _,t;try{const n=r.editorsession_caretWorldJson(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}caret(){return r.editorsession_caret(this.__wbg_ptr)>>>0}chromeEdgelessScroll(){return r.editorsession_chromeEdgelessScroll(this.__wbg_ptr)!==0}deleteForward(){r.editorsession_deleteForward(this.__wbg_ptr)}detachGpu(){r.editorsession_detachGpu(this.__wbg_ptr)}gpuReady(){return r.editorsession_gpuReady(this.__wbg_ptr)!==0}hoverTokenRangeJson(){let _,t;try{const n=r.editorsession_hoverTokenRangeJson(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}insertText(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_insertText(this.__wbg_ptr,t,n)}moveDown(_){r.editorsession_moveDown(this.__wbg_ptr,_)}moveLeft(_){r.editorsession_moveLeft(this.__wbg_ptr,_)}moveLineEnd(_){r.editorsession_moveLineEnd(this.__wbg_ptr,_)}moveLineStart(_){r.editorsession_moveLineStart(this.__wbg_ptr,_)}moveRight(_){r.editorsession_moveRight(this.__wbg_ptr,_)}moveUp(_){r.editorsession_moveUp(this.__wbg_ptr,_)}constructor(){const _=r.editorsession_new();return this.__wbg_ptr=_,I.register(this,this.__wbg_ptr,this),this}pickTargetsAtScreenJson(_,t){let n,o;try{const s=r.editorsession_pickTargetsAtScreenJson(this.__wbg_ptr,_,t);return n=s[0],o=s[1],i(s[0],s[1])}finally{r.__wbindgen_free(n,o,1)}}pointerCancelScreen(){r.editorsession_pointerCancelScreen(this.__wbg_ptr)}pointerDownScreen(_,t,n){r.editorsession_pointerDownScreen(this.__wbg_ptr,_,t,n)}pointerMoveScreen(_,t,n){r.editorsession_pointerMoveScreen(this.__wbg_ptr,_,t,n)}pointerUpScreen(_,t,n){r.editorsession_pointerUpScreen(this.__wbg_ptr,_,t,n)}renderFrame(){r.editorsession_renderFrame(this.__wbg_ptr)}replaceSelection(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_replaceSelection(this.__wbg_ptr,t,n)}selectAll(){r.editorsession_selectAll(this.__wbg_ptr)}selectSpanAtScreen(_,t){r.editorsession_selectSpanAtScreen(this.__wbg_ptr,_,t)}selectSpanAt(_){r.editorsession_selectSpanAt(this.__wbg_ptr,_)}selectionText(){let _,t;try{const n=r.editorsession_selectionText(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}setCamera(_,t,n){r.editorsession_setCamera(this.__wbg_ptr,_,t,n)}setCanvasThemeJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setCanvasThemeJson(this.__wbg_ptr,t,n)}setCaretVisible(_){r.editorsession_setCaretVisible(this.__wbg_ptr,_)}setChromeEdgelessScroll(_){r.editorsession_setChromeEdgelessScroll(this.__wbg_ptr,_)}setDeadLineY(_){r.editorsession_setDeadLineY(this.__wbg_ptr,_)}setDiagnosticsJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setDiagnosticsJson(this.__wbg_ptr,t,n)}setEditorSettingsJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setEditorSettingsJson(this.__wbg_ptr,t,n)}setExtraCaretsJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setExtraCaretsJson(this.__wbg_ptr,t,n)}setHoverOccurrencesJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setHoverOccurrencesJson(this.__wbg_ptr,t,n)}setHoverRange(_,t){r.editorsession_setHoverRange(this.__wbg_ptr,_,t)}setPlaceholdersJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setPlaceholdersJson(this.__wbg_ptr,t,n)}setSelectableSpansJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setSelectableSpansJson(this.__wbg_ptr,t,n)}setSelectionOccurrencesJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setSelectionOccurrencesJson(this.__wbg_ptr,t,n)}setSelectionRange(_,t){r.editorsession_setSelectionRange(this.__wbg_ptr,_,t)}setSemanticTokensJson(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setSemanticTokensJson(this.__wbg_ptr,t,n)}setSize(_,t,n){r.editorsession_setSize(this.__wbg_ptr,_,t,n)}setText(_){const t=u(_,r.__wbindgen_malloc,r.__wbindgen_realloc),n=a;r.editorsession_setText(this.__wbg_ptr,t,n)}synchronizeScene(_,t,n,o,s){const c=w(_,r.__wbindgen_malloc),f=a,g=r.editorsession_synchronizeScene(this.__wbg_ptr,c,f,t,n,o,s);if(g[1])throw J(g[0])}tabInsertText(){let _,t;try{const n=r.editorsession_tabInsertText(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}text(){let _,t;try{const n=r.editorsession_text(this.__wbg_ptr);return _=n[0],t=n[1],i(n[0],n[1])}finally{r.__wbindgen_free(_,t,1)}}wheelScrollScreen(_){r.editorsession_wheelScrollScreen(this.__wbg_ptr,_)}worldToScreenJson(_,t){let n,o;try{const s=r.editorsession_worldToScreenJson(this.__wbg_ptr,_,t);return n=s[0],o=s[1],i(s[0],s[1])}finally{r.__wbindgen_free(n,o,1)}}}Symbol.dispose&&(F.prototype[Symbol.dispose]=F.prototype.free);function Ae(){r.initialize_browser_clock()}function Oe(e){const _=w(e,r.__wbindgen_malloc),t=a;return r.semioSetEmojiOutlineFace(_,t)!==0}function Be(e,_,t,n,o,s,c){const f=w(e,r.__wbindgen_malloc),g=a,$=w(_,r.__wbindgen_malloc),H=a,N=w(t,r.__wbindgen_malloc),Y=a,K=w(n,r.__wbindgen_malloc),Z=a,Q=w(o,r.__wbindgen_malloc),X=a,ee=w(s,r.__wbindgen_malloc),_e=a,te=w(c,r.__wbindgen_malloc),ne=a,P=r.semioSetRuntimeAssets(f,g,$,H,N,Y,K,Z,Q,X,ee,_e,te,ne);if(P[1])throw J(P[0])}function U(){return{__proto__:null,"./framework_editor_bg.js":{__proto__:null,__wbg_Window_a07901001eb4269f:function(e){return e.Window},__wbg_WorkerGlobalScope_d1b9459d53a39f3d:function(e){return e.WorkerGlobalScope},__wbg___wbindgen_boolean_get_5b446f51afd21013:function(e){const _=e,t=typeof _=="boolean"?_:void 0;return d(t)?16777215:t?1:0},__wbg___wbindgen_debug_string_4687d8d8c2017d52:function(e,_){const t=W(_),n=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),o=a;m().setInt32(e+4,o,!0),m().setInt32(e+0,n,!0)},__wbg___wbindgen_is_function_1f9d30630b8b1d3d:function(e){return typeof e=="function"},__wbg___wbindgen_is_null_e343b7d08827ba72:function(e){return e===null},__wbg___wbindgen_is_undefined_8865fb403f8fe9d8:function(e){return e===void 0},__wbg___wbindgen_number_get_2e0e7dee9f701a71:function(e,_){const t=_,n=typeof t=="number"?t:void 0;m().setFloat64(e+8,d(n)?0:n,!0),m().setInt32(e+0,!d(n),!0)},__wbg___wbindgen_rethrow_cb2e88c6b2a16733:function(e){throw e},__wbg___wbindgen_string_get_0380ccaa2f57f0d9:function(e,_){const t=_,n=typeof t=="string"?t:void 0;var o=d(n)?0:u(n,r.__wbindgen_malloc,r.__wbindgen_realloc),s=a;m().setInt32(e+4,s,!0),m().setInt32(e+0,o,!0)},__wbg___wbindgen_throw_41e9ee4f547fc59a:function(e,_){throw new Error(i(e,_))},__wbg__wbg_cb_unref_dcc1a90847f04c41:function(e){e._wbg_cb_unref()},__wbg_beginComputePass_705eb14eefc2b94e:function(e,_){return e.beginComputePass(_)},__wbg_beginRenderPass_10e1d8bb36f2f74e:function(){return b(function(e,_){return e.beginRenderPass(_)},arguments)},__wbg_call_187d372bd5fdd4aa:function(){return b(function(e,_,t){return e.call(_,t)},arguments)},__wbg_call_6137034ef55c9d0f:function(){return b(function(e,_){return e.call(_)},arguments)},__wbg_call_939a2607c4484b0b:function(){return b(function(e,_,t,n,o){return e.call(_,t,n,o)},arguments)},__wbg_clearBuffer_700f6bba0d974e6c:function(e,_,t){e.clearBuffer(_,t)},__wbg_clearBuffer_b67061873f997b6a:function(e,_,t,n){e.clearBuffer(_,t,n)},__wbg_configure_3d64c677c7d68a15:function(){return b(function(e,_){e.configure(_)},arguments)},__wbg_copyBufferToBuffer_8bb974c7f9c5f4dc:function(){return b(function(e,_,t,n,o){e.copyBufferToBuffer(_,t,n,o)},arguments)},__wbg_copyBufferToBuffer_8fe240a0000c9e22:function(){return b(function(e,_,t,n,o,s){e.copyBufferToBuffer(_,t,n,o,s)},arguments)},__wbg_copyTextureToTexture_1be188df1e535c0a:function(){return b(function(e,_,t,n){e.copyTextureToTexture(_,t,n)},arguments)},__wbg_createBindGroupLayout_9ea1a44942aaf13e:function(){return b(function(e,_){return e.createBindGroupLayout(_)},arguments)},__wbg_createBindGroup_2320df4db188406c:function(e,_){return e.createBindGroup(_)},__wbg_createBuffer_2f08c0205e04efca:function(){return b(function(e,_){return e.createBuffer(_)},arguments)},__wbg_createCommandEncoder_cd88faca35d9ed68:function(e,_){return e.createCommandEncoder(_)},__wbg_createComputePipeline_3e135ff73c8fc483:function(e,_){return e.createComputePipeline(_)},__wbg_createPipelineLayout_7a186f2e9bf0d605:function(e,_){return e.createPipelineLayout(_)},__wbg_createRenderPipeline_f48187ba9f7701e8:function(){return b(function(e,_){return e.createRenderPipeline(_)},arguments)},__wbg_createSampler_248bd67c920af37d:function(e,_){return e.createSampler(_)},__wbg_createShaderModule_53701de4fb271c90:function(e,_){return e.createShaderModule(_)},__wbg_createTexture_9e76b80a2dc0d12e:function(){return b(function(e,_){return e.createTexture(_)},arguments)},__wbg_createView_cc96b5bdd3d5bf5e:function(){return b(function(e,_){return e.createView(_)},arguments)},__wbg_dispatchWorkgroupsIndirect_07e3b56efd02764b:function(e,_,t){e.dispatchWorkgroupsIndirect(_,t)},__wbg_dispatchWorkgroups_0cf298d736b85a78:function(e,_,t,n){e.dispatchWorkgroups(_>>>0,t>>>0,n>>>0)},__wbg_document_9854e03c05fc8834:function(e){const _=e.document;return d(_)?0:l(_)},__wbg_draw_ad0811de56a2d768:function(e,_,t,n,o){e.draw(_>>>0,t>>>0,n>>>0,o>>>0)},__wbg_end_414453a89205612c:function(e){e.end()},__wbg_end_fb560a3ae8e3624e:function(e){e.end()},__wbg_features_4ce861c12227aa47:function(e){return e.features},__wbg_finish_087cb89c65c06eb1:function(e){return e.finish()},__wbg_finish_cfaeede3baf55be1:function(e,_){return e.finish(_)},__wbg_getContext_635e36719cad2623:function(){return b(function(e,_,t){const n=e.getContext(i(_,t));return d(n)?0:l(n)},arguments)},__wbg_getContext_e567868594d2e0c6:function(){return b(function(e,_,t){const n=e.getContext(i(_,t));return d(n)?0:l(n)},arguments)},__wbg_getCurrentTexture_51975ae7185fd15f:function(){return b(function(e){return e.getCurrentTexture()},arguments)},__wbg_getPreferredCanvasFormat_1b8495aeb1d11ab1:function(e){const _=e.getPreferredCanvasFormat();return(p.indexOf(_)+1||96)-1},__wbg_get_31af05bd4842a84f:function(){return b(function(e,_){return Reflect.get(e,_)},arguments)},__wbg_get_fd12a9100976c296:function(e,_){const t=e[_>>>0];return d(t)?0:l(t)},__wbg_gpu_a7c12045c25d009a:function(e){return e.gpu},__wbg_has_b5a46804dc5e62bd:function(e,_,t){return e.has(i(_,t))},__wbg_instanceof_GpuAdapter_fc7b89fc546de0bc:function(e){let _;try{_=e instanceof GPUAdapter}catch{_=!1}return _},__wbg_instanceof_GpuCanvasContext_1a39fd0621603553:function(e){let _;try{_=e instanceof GPUCanvasContext}catch{_=!1}return _},__wbg_instanceof_Window_82d71df4eddf88bc:function(e){let _;try{_=e instanceof Window}catch{_=!1}return _},__wbg_label_47480289cc2bce71:function(e,_){const t=_.label,n=u(t,r.__wbindgen_malloc,r.__wbindgen_realloc),o=a;m().setInt32(e+4,o,!0),m().setInt32(e+0,n,!0)},__wbg_mapAsync_bb0029907dd91181:function(e,_,t,n){return e.mapAsync(_>>>0,t,n)},__wbg_navigator_2156486643462a87:function(e){return e.navigator},__wbg_navigator_c9bce48d4b578c9c:function(e){return e.navigator},__wbg_new_617a8cdb8bb1130e:function(){return new Object},__wbg_new_ee2291f50781bf1d:function(){return new Array},__wbg_new_typed_b01cb72a8af741a3:function(e,_){try{var t={a:e,b:_},n=(o,s)=>{const c=t.a;t.a=0;try{return ie(c,t.b,o,s)}finally{t.a=c}};return new Promise(n)}finally{t.a=0}},__wbg_onSubmittedWorkDone_1460145eecea40ef:function(e){return e.onSubmittedWorkDone()},__wbg_push_2baf45db356cf468:function(e,_){return e.push(_)},__wbg_querySelectorAll_6aebfe3df1fb2014:function(){return b(function(e,_,t){return e.querySelectorAll(i(_,t))},arguments)},__wbg_queueMicrotask_9833f9a49df95a49:function(e){return e.queueMicrotask},__wbg_queueMicrotask_a72f977e97f23c5f:function(e){queueMicrotask(e)},__wbg_queue_65d985f3e6d786a6:function(e){return e.queue},__wbg_requestAdapter_9ff5c9d1ff271165:function(e,_){return e.requestAdapter(_)},__wbg_requestDevice_c1c34f88a477e509:function(e,_){return e.requestDevice(_)},__wbg_resolve_0076e10020304ede:function(e){return Promise.resolve(e)},__wbg_run_6e1f787af721bfe6:function(e,_,t){try{var n={a:_,b:t},o=()=>{const s=n.a;n.a=0;try{return re(s,n.b)}finally{n.a=s}};return e.run(o)}finally{n.a=0}},__wbg_setBindGroup_4ba56e1e0d26f244:function(){return b(function(e,_,t,n,o,s,c){e.setBindGroup(_>>>0,t,G(n,o),s,c>>>0)},arguments)},__wbg_setBindGroup_6124849cc8547086:function(e,_,t){e.setBindGroup(_>>>0,t)},__wbg_setBindGroup_79afcff8b9db8be3:function(){return b(function(e,_,t,n,o,s,c){e.setBindGroup(_>>>0,t,G(n,o),s,c>>>0)},arguments)},__wbg_setBindGroup_84eb639ac393a9f4:function(e,_,t){e.setBindGroup(_>>>0,t)},__wbg_setPipeline_95c76ab8da697fcf:function(e,_){e.setPipeline(_)},__wbg_setPipeline_bab24dbce96903b9:function(e,_){e.setPipeline(_)},__wbg_set_145a351398b48c65:function(){return b(function(e,_,t){return Reflect.set(e,_,t)},arguments)},__wbg_set_a_5f6e488475272136:function(e,_){e.a=_},__wbg_set_access_091f317905cd76a5:function(e,_){e.access=pe[_]},__wbg_set_address_mode_u_a37cf1035585c638:function(e,_){e.addressModeU=C[_]},__wbg_set_address_mode_v_8ac049e029caef76:function(e,_){e.addressModeV=C[_]},__wbg_set_address_mode_w_eb9260ee11729e92:function(e,_){e.addressModeW=C[_]},__wbg_set_alpha_aa2e606e9e647b21:function(e,_){e.alpha=_},__wbg_set_alpha_mode_92402195b3ae1ee7:function(e,_){e.alphaMode=be[_]},__wbg_set_alpha_to_coverage_enabled_b4ce9c3f7f8b7ad7:function(e,_){e.alphaToCoverageEnabled=_!==0},__wbg_set_array_layer_count_daec613068108a9d:function(e,_){e.arrayLayerCount=_>>>0},__wbg_set_array_stride_c2c009eabc18b5f6:function(e,_){e.arrayStride=_},__wbg_set_aspect_77332ac136ee94eb:function(e,_){e.aspect=q[_]},__wbg_set_aspect_a823a14d00d42d37:function(e,_){e.aspect=q[_]},__wbg_set_attributes_05f9117fd32ca606:function(e,_){e.attributes=_},__wbg_set_b_688365d692bba214:function(e,_){e.b=_},__wbg_set_base_array_layer_cc6c68d233489c4b:function(e,_){e.baseArrayLayer=_>>>0},__wbg_set_base_mip_level_e07a3efe9006d5ea:function(e,_){e.baseMipLevel=_>>>0},__wbg_set_beginning_of_pass_write_index_27be5b0b35ec3de0:function(e,_){e.beginningOfPassWriteIndex=_>>>0},__wbg_set_beginning_of_pass_write_index_c12e7856ee670800:function(e,_){e.beginningOfPassWriteIndex=_>>>0},__wbg_set_bind_group_layouts_5325d038771af328:function(e,_){e.bindGroupLayouts=_},__wbg_set_binding_b6b0fe5c281b8c69:function(e,_){e.binding=_>>>0},__wbg_set_binding_f3c188a8cd21455b:function(e,_){e.binding=_>>>0},__wbg_set_blend_8d6e9c08b5702a09:function(e,_){e.blend=_},__wbg_set_buffer_55f096330c8912b4:function(e,_){e.buffer=_},__wbg_set_buffer_e89095a9f0cafad3:function(e,_){e.buffer=_},__wbg_set_buffers_85a7238f4ef28ab4:function(e,_){e.buffers=_},__wbg_set_bytes_per_row_91681ca78d744888:function(e,_){e.bytesPerRow=_>>>0},__wbg_set_clear_value_642701f928a5ccb3:function(e,_){e.clearValue=_},__wbg_set_code_56e2d45ec1ff6c2d:function(e,_,t){e.code=i(_,t)},__wbg_set_color_attachments_abe67f6631926e28:function(e,_){e.colorAttachments=_},__wbg_set_color_bc393d7efc3c8594:function(e,_){e.color=_},__wbg_set_compare_1509dc1a5420943f:function(e,_){e.compare=k[_]},__wbg_set_compare_42211fbf15e3b850:function(e,_){e.compare=k[_]},__wbg_set_compute_5a859e405c9eb6c6:function(e,_){e.compute=_},__wbg_set_count_26a934d1cd07d080:function(e,_){e.count=_>>>0},__wbg_set_cull_mode_9d466c1ab414cac8:function(e,_){e.cullMode=ue[_]},__wbg_set_depth_bias_428c9340b0fd937b:function(e,_){e.depthBias=_},__wbg_set_depth_bias_clamp_f009599ca67fa30c:function(e,_){e.depthBiasClamp=_},__wbg_set_depth_bias_slope_scale_7125880b4cb7a951:function(e,_){e.depthBiasSlopeScale=_},__wbg_set_depth_clear_value_442bf492734f63b6:function(e,_){e.depthClearValue=_},__wbg_set_depth_compare_30e9ea552da12fe2:function(e,_){e.depthCompare=k[_]},__wbg_set_depth_fail_op_5e42dc3e4c382951:function(e,_){e.depthFailOp=O[_]},__wbg_set_depth_load_op_34d430b74bb36d91:function(e,_){e.depthLoadOp=A[_]},__wbg_set_depth_or_array_layers_4bbbeadacb393f02:function(e,_){e.depthOrArrayLayers=_>>>0},__wbg_set_depth_read_only_138a11b10c731094:function(e,_){e.depthReadOnly=_!==0},__wbg_set_depth_stencil_1bd50dbc450c8650:function(e,_){e.depthStencil=_},__wbg_set_depth_stencil_attachment_1ee0d93bc3273369:function(e,_){e.depthStencilAttachment=_},__wbg_set_depth_store_op_0ea0a215313dbda7:function(e,_){e.depthStoreOp=B[_]},__wbg_set_depth_write_enabled_64c2e7f6fa4b6b7b:function(e,_){e.depthWriteEnabled=_!==0},__wbg_set_device_0d774b66e7288f72:function(e,_){e.device=_},__wbg_set_dimension_174ad7e2fb67fb4e:function(e,_){e.dimension=R[_]},__wbg_set_dimension_36e13ccecae5af4b:function(e,_){e.dimension=he[_]},__wbg_set_dst_factor_1ed75271a89a711e:function(e,_){e.dstFactor=E[_]},__wbg_set_end_of_pass_write_index_e8f52fc08bc0603e:function(e,_){e.endOfPassWriteIndex=_>>>0},__wbg_set_end_of_pass_write_index_f4ab90c5743df805:function(e,_){e.endOfPassWriteIndex=_>>>0},__wbg_set_entries_3017e6132f938c6e:function(e,_){e.entries=_},__wbg_set_entries_fc76ca4d7da6a709:function(e,_){e.entries=_},__wbg_set_entry_point_4443daff87d82ef1:function(e,_,t){e.entryPoint=i(_,t)},__wbg_set_entry_point_6fec5723cc790927:function(e,_,t){e.entryPoint=i(_,t)},__wbg_set_entry_point_8db3b6d103e3b865:function(e,_,t){e.entryPoint=i(_,t)},__wbg_set_external_texture_825fe2bc7a0c0603:function(e,_){e.externalTexture=_},__wbg_set_fail_op_77ab26c98f847b65:function(e,_){e.failOp=O[_]},__wbg_set_format_1786adb7bc74c7c9:function(e,_){e.format=p[_]},__wbg_set_format_6606f5c1fba6f459:function(e,_){e.format=xe[_]},__wbg_set_format_90860b0321868db4:function(e,_){e.format=p[_]},__wbg_set_format_abf7a1bc5425c56a:function(e,_){e.format=p[_]},__wbg_set_format_d347899cd860709c:function(e,_){e.format=p[_]},__wbg_set_format_e9d4b1475bb3bd3b:function(e,_){e.format=p[_]},__wbg_set_format_f9341112e43ea182:function(e,_){e.format=p[_]},__wbg_set_fragment_1a595620425637e1:function(e,_){e.fragment=_},__wbg_set_front_face_50cdf4eb61504a46:function(e,_){e.frontFace=fe[_]},__wbg_set_g_d4d1d77cf8fdd362:function(e,_){e.g=_},__wbg_set_has_dynamic_offset_7d30014fdbfe90c5:function(e,_){e.hasDynamicOffset=_!==0},__wbg_set_height_c9789c1c77eaedff:function(e,_){e.height=_>>>0},__wbg_set_height_e8b5483b8c117d5e:function(e,_){e.height=_>>>0},__wbg_set_height_fde391767df1ce27:function(e,_){e.height=_>>>0},__wbg_set_label_03d2396d4655a3e1:function(e,_,t){e.label=i(_,t)},__wbg_set_label_0c1bd0e976cf0a9a:function(e,_,t){e.label=i(_,t)},__wbg_set_label_1175a3329a06e52b:function(e,_,t){e.label=i(_,t)},__wbg_set_label_2d2227f4d5991e50:function(e,_,t){e.label=i(_,t)},__wbg_set_label_2f592bd1be3db6b3:function(e,_,t){e.label=i(_,t)},__wbg_set_label_4a1dd4244f80abc9:function(e,_,t){e.label=i(_,t)},__wbg_set_label_8b0da33fd11b2572:function(e,_,t){e.label=i(_,t)},__wbg_set_label_8fd860a36d2c7b74:function(e,_,t){e.label=i(_,t)},__wbg_set_label_bae57fb9f24fde5c:function(e,_,t){e.label=i(_,t)},__wbg_set_label_be45aed56e4b9fee:function(e,_,t){e.label=i(_,t)},__wbg_set_label_c47c451211e2f6d2:function(e,_,t){e.label=i(_,t)},__wbg_set_label_cd567b7b35838e4c:function(e,_,t){e.label=i(_,t)},__wbg_set_label_d1c24b5a7a3ac31d:function(e,_,t){e.label=i(_,t)},__wbg_set_label_dcd98efbb9370da8:function(e,_,t){e.label=i(_,t)},__wbg_set_label_f92ae11c77d74198:function(e,_,t){e.label=i(_,t)},__wbg_set_layout_19e558a0fa724e95:function(e,_){e.layout=_},__wbg_set_layout_7c5ba5bdcde8a0f0:function(e,_){e.layout=_},__wbg_set_layout_eeef59714f5bf48b:function(e,_){e.layout=_},__wbg_set_load_op_56844f51434037bf:function(e,_){e.loadOp=A[_]},__wbg_set_lod_max_clamp_3f157633f32c9f94:function(e,_){e.lodMaxClamp=_},__wbg_set_lod_min_clamp_7e246c739fb1a854:function(e,_){e.lodMinClamp=_},__wbg_set_mag_filter_69d846b974d4bcc0:function(e,_){e.magFilter=M[_]},__wbg_set_mapped_at_creation_48de4735fab51e78:function(e,_){e.mappedAtCreation=_!==0},__wbg_set_mask_0c49a66362fc0079:function(e,_){e.mask=_>>>0},__wbg_set_max_anisotropy_3ef0d5bca2336cc7:function(e,_){e.maxAnisotropy=_},__wbg_set_min_binding_size_689661b9ed25e083:function(e,_){e.minBindingSize=_},__wbg_set_min_filter_fbf2d8d9f503dcd7:function(e,_){e.minFilter=M[_]},__wbg_set_mip_level_246db61be15bdd69:function(e,_){e.mipLevel=_>>>0},__wbg_set_mip_level_count_72f8bc1f80f7539b:function(e,_){e.mipLevelCount=_>>>0},__wbg_set_mip_level_count_b19a0d9192e62d5d:function(e,_){e.mipLevelCount=_>>>0},__wbg_set_mipmap_filter_17fd50a3898fd5ff:function(e,_){e.mipmapFilter=ge[_]},__wbg_set_module_08ad08e736d8edbf:function(e,_){e.module=_},__wbg_set_module_14e471fdd94c582d:function(e,_){e.module=_},__wbg_set_module_9b938909233aed50:function(e,_){e.module=_},__wbg_set_multisample_85f073947b782d07:function(e,_){e.multisample=_},__wbg_set_multisampled_40505c1381e1c32c:function(e,_){e.multisampled=_!==0},__wbg_set_offset_73156b0e0b41d79a:function(e,_){e.offset=_},__wbg_set_offset_8d9d9afffa18b591:function(e,_){e.offset=_},__wbg_set_offset_a097a8050a3a9a33:function(e,_){e.offset=_},__wbg_set_operation_b5862f5a1a143b30:function(e,_){e.operation=ce[_]},__wbg_set_origin_9b3b0fbe0a5dc469:function(e,_){e.origin=_},__wbg_set_pass_op_e9470d1262fb8a8b:function(e,_){e.passOp=O[_]},__wbg_set_power_preference_c0d3fa7ce46b1a2e:function(e,_){e.powerPreference=le[_]},__wbg_set_primitive_369241acd17871f1:function(e,_){e.primitive=_},__wbg_set_query_set_18679a8580267d5a:function(e,_){e.querySet=_},__wbg_set_query_set_f1314b06c84c4b00:function(e,_){e.querySet=_},__wbg_set_r_527e5a41c4b1a846:function(e,_){e.r=_},__wbg_set_required_features_54918de8185c5fab:function(e,_){e.requiredFeatures=_},__wbg_set_required_limits_3b031f66f838f4e3:function(e,_){e.requiredLimits=_},__wbg_set_resolve_target_fe76b3f99cf72078:function(e,_){e.resolveTarget=_},__wbg_set_resource_fe385d2e3dadaf63:function(e,_){e.resource=_},__wbg_set_rows_per_image_d198b7e73a38978b:function(e,_){e.rowsPerImage=_>>>0},__wbg_set_sample_count_865e1d19b84e27e6:function(e,_){e.sampleCount=_>>>0},__wbg_set_sample_type_7088b1efddce6a69:function(e,_){e.sampleType=ye[_]},__wbg_set_sampler_8c5d7fb1b02058c6:function(e,_){e.sampler=_},__wbg_set_shader_location_0ff30a733291a396:function(e,_){e.shaderLocation=_>>>0},__wbg_set_size_1e6281b07cd39177:function(e,_){e.size=_},__wbg_set_size_41cd9255ca1e4242:function(e,_){e.size=_},__wbg_set_size_a61ff22205255d61:function(e,_){e.size=_},__wbg_set_src_factor_1c4f755f8676df1b:function(e,_){e.srcFactor=E[_]},__wbg_set_stencil_back_6ef4683123b19b25:function(e,_){e.stencilBack=_},__wbg_set_stencil_clear_value_10b58f674d0177c2:function(e,_){e.stencilClearValue=_>>>0},__wbg_set_stencil_front_aeb8580a97e5424b:function(e,_){e.stencilFront=_},__wbg_set_stencil_load_op_f20a90a66acd3d8c:function(e,_){e.stencilLoadOp=A[_]},__wbg_set_stencil_read_mask_2954f260d47349ea:function(e,_){e.stencilReadMask=_>>>0},__wbg_set_stencil_read_only_fb489d191b6d969b:function(e,_){e.stencilReadOnly=_!==0},__wbg_set_stencil_store_op_477c4cf6422dfa3f:function(e,_){e.stencilStoreOp=B[_]},__wbg_set_stencil_write_mask_3f8e9b3781814a95:function(e,_){e.stencilWriteMask=_>>>0},__wbg_set_step_mode_a35aef328761c452:function(e,_){e.stepMode=ve[_]},__wbg_set_storage_texture_ab9eed9786337ef0:function(e,_){e.storageTexture=_},__wbg_set_store_op_caeede4654b3d847:function(e,_){e.storeOp=B[_]},__wbg_set_strip_index_format_0cd0510e166c4ec4:function(e,_){e.stripIndexFormat=de[_]},__wbg_set_targets_6b0b3bdd87f35668:function(e,_){e.targets=_},__wbg_set_texture_16d2be474ce6ad0c:function(e,_){e.texture=_},__wbg_set_texture_e25a73da75cf5808:function(e,_){e.texture=_},__wbg_set_timestamp_writes_26336a2ad72cdcaf:function(e,_){e.timestampWrites=_},__wbg_set_timestamp_writes_c552d52fbb417005:function(e,_){e.timestampWrites=_},__wbg_set_topology_beefb3aca0612b00:function(e,_){e.topology=we[_]},__wbg_set_type_38961e08504ca674:function(e,_){e.type=ae[_]},__wbg_set_type_c1eebc19f8a6aeb9:function(e,_){e.type=me[_]},__wbg_set_unclipped_depth_5a4f7eb57fe006b2:function(e,_){e.unclippedDepth=_!==0},__wbg_set_usage_7f0dda8309469b1c:function(e,_){e.usage=_>>>0},__wbg_set_usage_7fa9cd18d1104aca:function(e,_){e.usage=_>>>0},__wbg_set_usage_908213a4d4bb8bde:function(e,_){e.usage=_>>>0},__wbg_set_usage_ae014e77ff77ce06:function(e,_){e.usage=_>>>0},__wbg_set_vertex_a4951dd9a7a4ed54:function(e,_){e.vertex=_},__wbg_set_view_bdeab150b5f0768c:function(e,_){e.view=_},__wbg_set_view_dbd0294573f64d05:function(e,_){e.view=_},__wbg_set_view_dimension_263387976511ebc9:function(e,_){e.viewDimension=R[_]},__wbg_set_view_dimension_3ed01b237e85826f:function(e,_){e.viewDimension=R[_]},__wbg_set_view_formats_bab284fc81b40e70:function(e,_){e.viewFormats=_},__wbg_set_view_formats_fe531a043efb71fa:function(e,_){e.viewFormats=_},__wbg_set_visibility_1bca121a89accba5:function(e,_){e.visibility=_>>>0},__wbg_set_width_0ca908d167690992:function(e,_){e.width=_>>>0},__wbg_set_width_1a5e2e86fa5bdcd8:function(e,_){e.width=_>>>0},__wbg_set_width_b0e1267db4b196b5:function(e,_){e.width=_>>>0},__wbg_set_write_mask_144b25e2bd909124:function(e,_){e.writeMask=_>>>0},__wbg_set_x_56f0c2c08a62725c:function(e,_){e.x=_>>>0},__wbg_set_y_04fb8ce84735b4e1:function(e,_){e.y=_>>>0},__wbg_set_z_a51316db27a4941e:function(e,_){e.z=_>>>0},__wbg_static_accessor_CREATE_TASK_7e310091636beacc:function(){const e=typeof console>"u"?null:console?.createTask;return d(e)?0:l(e)},__wbg_static_accessor_GLOBAL_266715b9d96ba635:function(){const e=typeof global>"u"?null:global;return d(e)?0:l(e)},__wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179:function(){const e=typeof globalThis>"u"?null:globalThis;return d(e)?0:l(e)},__wbg_static_accessor_SELF_0b583911f537483a:function(){const e=typeof self>"u"?null:self;return d(e)?0:l(e)},__wbg_static_accessor_WINDOW_d7f903d1508cbdc4:function(){const e=typeof window>"u"?null:window;return d(e)?0:l(e)},__wbg_submit_1290d44bb76ecef4:function(e,_){e.submit(_)},__wbg_then_4e48da6c0a644c56:function(e,_,t){return e.then(_,t)},__wbg_then_c949d5a25a4e78f8:function(e,_,t){return e.then(_,t)},__wbg_then_e71170d78fcf8954:function(e,_){return e.then(_)},__wbg_writeBuffer_b4bdd36178348ca5:function(){return b(function(e,_,t,n,o,s,c){e.writeBuffer(_,t,D(n,o),s,c)},arguments)},__wbg_writeTexture_b45b69132e46a227:function(){return b(function(e,_,t,n,o,s){e.writeTexture(_,D(t,n),o,s)},arguments)},__wbindgen_generic_0000000000000001:function(e,_){return j(e,_,oe)},__wbindgen_generic_0000000000000002:function(e,_){return j(e,_,se)},__wbindgen_generic_0000000000000003:function(e){return e},__wbindgen_generic_0000000000000004:function(e,_){return i(e,_)},__wbindgen_init_externref_table:function(){const e=r.__wbindgen_externrefs,_=e.grow(4);e.set(0,void 0),e.set(_+0,void 0),e.set(_+1,null),e.set(_+2,!0),e.set(_+3,!1)}}}}function re(e,_){return r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___bool__true_(e,_)!==0}function oe(e,_,t){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue______true_(e,_,t)}function se(e,_,t){const n=r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___wasm_bindgen_db9bc98c65491246___JsValue__core_8fe76868c62e5d26___result__Result_____wasm_bindgen_db9bc98c65491246___JsError___true_(e,_,t);if(n[1])throw J(n[0])}function ie(e,_,t,n){r.wasm_bindgen_db9bc98c65491246___convert__closures_____invoke___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined___js_sys_a99c9ec18a21b9ef___Function_fn_wasm_bindgen_db9bc98c65491246___JsValue_____wasm_bindgen_db9bc98c65491246___sys__Undefined_______true_(e,_,t,n)}const C=["clamp-to-edge","repeat","mirror-repeat"],E=["zero","one","src","one-minus-src","src-alpha","one-minus-src-alpha","dst","one-minus-dst","dst-alpha","one-minus-dst-alpha","src-alpha-saturated","constant","one-minus-constant","src1","one-minus-src1","src1-alpha","one-minus-src1-alpha"],ce=["add","subtract","reverse-subtract","min","max"],ae=["uniform","storage","read-only-storage"],be=["opaque","premultiplied"],k=["never","less","equal","less-equal","greater","not-equal","greater-equal","always"],ue=["none","front","back"],M=["nearest","linear"],fe=["ccw","cw"],de=["uint16","uint32"],A=["load","clear"],ge=["nearest","linear"],le=["low-power","high-performance"],we=["point-list","line-list","line-strip","triangle-list","triangle-strip"],me=["filtering","non-filtering","comparison"],O=["keep","zero","replace","invert","increment-clamp","decrement-clamp","increment-wrap","decrement-wrap"],pe=["write-only","read-only","read-write"],B=["store","discard"],q=["all","stencil-only","depth-only"],he=["1d","2d","3d"],p=["r8unorm","r8snorm","r8uint","r8sint","r16uint","r16sint","r16float","rg8unorm","rg8snorm","rg8uint","rg8sint","r32uint","r32sint","r32float","rg16uint","rg16sint","rg16float","rgba8unorm","rgba8unorm-srgb","rgba8snorm","rgba8uint","rgba8sint","bgra8unorm","bgra8unorm-srgb","rgb9e5ufloat","rgb10a2uint","rgb10a2unorm","rg11b10ufloat","rg32uint","rg32sint","rg32float","rgba16uint","rgba16sint","rgba16float","rgba32uint","rgba32sint","rgba32float","stencil8","depth16unorm","depth24plus","depth24plus-stencil8","depth32float","depth32float-stencil8","bc1-rgba-unorm","bc1-rgba-unorm-srgb","bc2-rgba-unorm","bc2-rgba-unorm-srgb","bc3-rgba-unorm","bc3-rgba-unorm-srgb","bc4-r-unorm","bc4-r-snorm","bc5-rg-unorm","bc5-rg-snorm","bc6h-rgb-ufloat","bc6h-rgb-float","bc7-rgba-unorm","bc7-rgba-unorm-srgb","etc2-rgb8unorm","etc2-rgb8unorm-srgb","etc2-rgb8a1unorm","etc2-rgb8a1unorm-srgb","etc2-rgba8unorm","etc2-rgba8unorm-srgb","eac-r11unorm","eac-r11snorm","eac-rg11unorm","eac-rg11snorm","astc-4x4-unorm","astc-4x4-unorm-srgb","astc-5x4-unorm","astc-5x4-unorm-srgb","astc-5x5-unorm","astc-5x5-unorm-srgb","astc-6x5-unorm","astc-6x5-unorm-srgb","astc-6x6-unorm","astc-6x6-unorm-srgb","astc-8x5-unorm","astc-8x5-unorm-srgb","astc-8x6-unorm","astc-8x6-unorm-srgb","astc-8x8-unorm","astc-8x8-unorm-srgb","astc-10x5-unorm","astc-10x5-unorm-srgb","astc-10x6-unorm","astc-10x6-unorm-srgb","astc-10x8-unorm","astc-10x8-unorm-srgb","astc-10x10-unorm","astc-10x10-unorm-srgb","astc-12x10-unorm","astc-12x10-unorm-srgb","astc-12x12-unorm","astc-12x12-unorm-srgb"],ye=["float","unfilterable-float","depth","sint","uint"],R=["1d","2d","2d-array","cube","cube-array","3d"],xe=["uint8","uint8x2","uint8x4","sint8","sint8x2","sint8x4","unorm8","unorm8x2","unorm8x4","snorm8","snorm8x2","snorm8x4","uint16","uint16x2","uint16x4","sint16","sint16x2","sint16x4","unorm16","unorm16x2","unorm16x4","snorm16","snorm16x2","snorm16x4","float16","float16x2","float16x4","float32","float32x2","float32x3","float32x4","uint32","uint32x2","uint32x3","uint32x4","sint32","sint32x2","sint32x3","sint32x4","unorm10-10-10-2","unorm8x4-bgra"],ve=["vertex","instance"],I=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(e=>r.__wbg_editorsession_free(e,1));function l(e){const _=r.__externref_table_alloc();return r.__wbindgen_externrefs.set(_,e),_}const z=typeof FinalizationRegistry>"u"?{register:()=>{},unregister:()=>{}}:new FinalizationRegistry(e=>r.__wbindgen_destroy_closure(e.a,e.b));function W(e){const _=typeof e;if(_=="number"||_=="boolean"||e==null)return`${e}`;if(_=="string")return`"${e}"`;if(_=="symbol"){const o=e.description;return o==null?"Symbol":`Symbol(${o})`}if(_=="function"){const o=e.name;return typeof o=="string"&&o.length>0?`Function(${o})`:"Function"}if(Array.isArray(e)){const o=e.length;let s="[";o>0&&(s+=W(e[0]));for(let c=1;c<o;c++)s+=", "+W(e[c]);return s+="]",s}const t=/\[object ([^\]]+)\]/.exec(toString.call(e));let n;if(t&&t.length>1)n=t[1];else return toString.call(e);if(n=="Object")try{return"Object("+JSON.stringify(e)+")"}catch{return"Object"}return e instanceof Error?`${e.name}: ${e.message}
${e.stack}`:n}function G(e,_){return e=e>>>0,Se().subarray(e/4,e/4+_)}function D(e,_){return e=e>>>0,y().subarray(e/1,e/1+_)}let h=null;function m(){return(h===null||h.buffer.detached===!0||h.buffer.detached===void 0&&h.buffer!==r.memory.buffer)&&(h=new DataView(r.memory.buffer)),h}function i(e,_){return Ce(e>>>0,_)}let x=null;function Se(){return(x===null||x.byteLength===0)&&(x=new Uint32Array(r.memory.buffer)),x}let v=null;function y(){return(v===null||v.byteLength===0)&&(v=new Uint8Array(r.memory.buffer)),v}function b(e,_){try{return e.apply(this,_)}catch(t){const n=l(t);r.__wbindgen_exn_store(n)}}function d(e){return e==null}function j(e,_,t){const n={a:e,b:_,cnt:1},o=(...s)=>{n.cnt++;const c=n.a;n.a=0;try{return t(c,n.b,...s)}finally{n.a=c,o._wbg_cb_unref()}};return o._wbg_cb_unref=()=>{--n.cnt===0&&(r.__wbindgen_destroy_closure(n.a,n.b),n.a=0,z.unregister(n))},z.register(o,n,n),o}function w(e,_){const t=_(e.length*1,1)>>>0;return y().set(e,t/1),a=e.length,t}function u(e,_,t){if(t===void 0){const f=S.encode(e),g=_(f.length,1)>>>0;return y().subarray(g,g+f.length).set(f),a=f.length,g}let n=e.length,o=_(n,1)>>>0;const s=y();let c=0;for(;c<n;c++){const f=e.charCodeAt(c);if(f>127)break;s[o+c]=f}if(c!==n){c!==0&&(e=e.slice(c)),o=t(o,n,n=c+e.length*3,1)>>>0;const f=y().subarray(o+c,o+n),g=S.encodeInto(e,f);c+=g.written,o=t(o,n,c,1)>>>0}return a=c,o}function J(e){const _=r.__wbindgen_externrefs.get(e);return r.__externref_table_dealloc(e),_}let T=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0});T.decode();const Te=2146435072;let L=0;function Ce(e,_){return L+=_,L>=Te&&(T=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0}),T.decode(),L=_),T.decode(y().subarray(e,e+_))}const S=new TextEncoder;"encodeInto"in S||(S.encodeInto=function(e,_){const t=S.encode(e);return _.set(t),{read:e.length,written:t.length}});let a=0,r;function V(e,_){return r=e.exports,h=null,x=null,v=null,r.__wbindgen_start(),r}async function ke(e,_){if(typeof Response=="function"&&e instanceof Response){if(!e.ok)throw new Error(`failed to fetch Wasm: ${e.status} ${e.statusText} fetching '${e.url}'`);if(typeof WebAssembly.instantiateStreaming=="function")try{return await WebAssembly.instantiateStreaming(e,_)}catch(o){if(t(e.type)&&e.headers.get("Content-Type")!=="application/wasm")console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n",o);else throw o}const n=await e.arrayBuffer();return await WebAssembly.instantiate(n,_)}else{const n=await WebAssembly.instantiate(e,_);return n instanceof WebAssembly.Instance?{instance:n,module:e}:n}function t(n){switch(n){case"basic":case"cors":case"default":return!0}return!1}}function Re(e){if(r!==void 0)return r;e!==void 0&&(Object.getPrototypeOf(e)===Object.prototype?{module:e}=e:console.warn("using deprecated parameters for `initSync()`; pass a single object instead"));const _=U();e instanceof WebAssembly.Module||(e=new WebAssembly.Module(e));const t=new WebAssembly.Instance(e,_);return V(t)}async function Le(e){if(r!==void 0)return r;e!==void 0&&(Object.getPrototypeOf(e)===Object.prototype?{module_or_path:e}=e:console.warn("using deprecated parameters for the initialization function; pass a single object instead")),e===void 0&&(e=new URL(""+new URL(""+new URL("framework_editor_bg-c2zLMVDT-BZg-rmo2.wasm",import.meta.url).href,import.meta.url).href,import.meta.url));const _=U();(typeof e=="string"||typeof Request=="function"&&e instanceof Request||typeof URL=="function"&&e instanceof URL)&&(e=fetch(e));const{instance:t,module:n}=await ke(await e,_);return V(t)}export{F as EditorSession,Le as default,Re as initSync,Ae as initialize_browser_clock,Oe as semioSetEmojiOutlineFace,Be as semioSetRuntimeAssets};
