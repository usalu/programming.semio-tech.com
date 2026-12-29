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

const Ae={PluginModuleStoreRecordV1:{required:["schema","generationId","entry","installedAtMs"],properties:{schema:{const:"semio.os.plugin-module-store-record/v1"},installedAtMs:{maximum:9007199254740991}}}};var K={$defs:Ae,"x-semio-constants":{name:"semio-plugin-module-store-v1",storeRoot:"/_semio/plugin-module-store/v1",serveRoute:"/_semio/plugin-modules",lockPrefix:"semio.plugin-module:",storeLock:"semio.plugin-module-store",programSeparator:"@"}};const V=Object.freeze({...K["x-semio-constants"]}),ke={DeploymentCatalogV1:{properties:{modules:{items:{properties:{pluginId:{type:"string",pattern:"^[a-z0-9]+(?:-[a-z0-9]+)*$(?![\\s\\S])",maxLength:128}}}}}},DeploymentModuleRoutesV1:{properties:{plugin:{const:"/r/326d694eab36/🔌️plugin-modules"},extension:{const:"/🧩️extension-modules"}}},PluginModuleIdentityV1:{maxLength:256},PluginModuleDigestV1:{pattern:"^[0-9a-f]{64}$"},TrustedPluginModulePathV1:{maxLength:1024,pattern:"^(?:(?!\\.{1,2}/)[^/\\\\\\u0000-\\u001f\\u007f?#%]+/){0,15}(?!\\.{1,2}$)[^/\\\\\\u0000-\\u001f\\u007f?#%]+$"},TrustedPluginModuleFileV1:{required:["path","byteLength","sha256","blake3"],properties:{byteLength:{maximum:67108864}}},TrustedPluginModuleBundleV1:{required:["schema","pluginId","packageId","version","sourceComponentSha256","sourceDescriptorByteSha256","moduleDirectory","entry","files"],properties:{schema:{const:"semio.os.plugin-module/v1"},moduleDirectory:{maxLength:128,pattern:"^(?!\\.{1,2}$)[^/\\\\\\u0000-\\u001f\\u007f?#%]+$"},files:{minItems:4,maxItems:256}}},TrustedPluginModuleIndexEntryV1:{required:["pluginId","packageId","version","componentSha256","descriptorByteSha256","receiptSha256","dependencies","dialectArtifactKinds","extendsPluginId","bundleSha256","bundleByteLength","entry"],properties:{dependencies:{maxItems:256},dialectArtifactKinds:{maxItems:1024},bundleByteLength:{maximum:65536}}},TrustedPluginModuleIndexV1:{required:["schema","generationId","modules"],properties:{schema:{const:"semio.os.plugin-module-index/v1"},modules:{maxItems:4096}}}};var Q={$defs:ke};function Z(){let e;try{e=void 0}catch{return{}}if(!e)return{};const t=JSON.parse(e);if(!t||typeof t!="object"||Array.isArray(t))throw new Error("SEMIO_PLAY_PAGE_ORIGINS must be a route map");return Object.freeze(t)}function q(){let e;try{e=void 0}catch{return{}}if(!e)return{};const t=JSON.parse(e);if(!t||typeof t!="object"||Array.isArray(t))throw new Error("SEMIO_DIRECT_ROUTES must be a route map");return Object.freeze(t)}function we(e,t=q()){for(const[n,r]of Object.entries(t)){if(!e.startsWith(`${n}/`))continue;const s=/^\/(\{z\}|\d+)\/(\{x\}|\d+)\/(\{y\}|\d+)\.\w+(?:[?#].*)?$/u.exec(e.slice(n.length));if(s)return r.replace("{z}",s[1]).replace("{x}",s[2]).replace("{y}",s[3])}}function H(e,t,n=!1){let r;try{r=e!==void 0?new URL(".",e):n&&t!==void 0?new URL("../",t):void 0}catch{return"/"}if(r===void 0||r.protocol!=="http:"&&r.protocol!=="https:")return"/";try{return decodeURI(r.pathname)}catch{return r.pathname}}let se,oe="/";const Oe="semio-runtime-base";function N(){const e=globalThis.document,t=e?.querySelector?.(`meta[name="${Oe}"]`)?.getAttribute("content");if(t)return H(new URL(t,e.baseURI).href);const n=e?.baseURI;if(n!==void 0)return n!==se&&(oe=H(n),se=n),oe;let r=!1;try{r=!0}catch{r=!1}return H(void 0,import.meta.url,r)}function De(e,t,n){const r=n.slice(0,-1);return n==="/"||t===r||t.startsWith(n)?e:`${r}${e}`}function Ue(e,t=Z(),n=N(),r=q()){if(!e.startsWith("/")||e.startsWith("//"))return e;const s=we(e,r);if(s!==void 0)return s;const i=e.split(/[?#]/,1)[0];if(/%(?:2f|5c)/iu.test(i))return e;let a;try{a=decodeURIComponent(i)}catch{return e}const o=Object.keys(t).sort((u,l)=>l.length-u.length).find(u=>a===u||a.startsWith(`${u}/`)),c=o===void 0?void 0:t[o];return c===void 0?De(e,a,n):`${c.replace(/\/$/,"")}${e}`}function ie(e,t,n=Z(),r=N(),s=q()){let i=e;if(/^[a-z][a-z0-9+.-]*:/i.test(e)){let o;try{o=new URL(e)}catch{return e}if(o.origin!==t)return e;i=`${o.pathname}${o.search}${o.hash}`}const a=Ue(i,n,r,s);return a===i?e:a}const ae=Symbol.for("semio.publishedPageFetch");function $e(){const e=Z(),t=globalThis;if(Object.keys(e).length===0&&Object.keys(q()).length===0&&N()==="/"||typeof t.fetch!="function"||typeof t.location?.origin!="string")return;const n=t;if(n[ae])return;n[ae]=!0;const r=t.fetch.bind(t),s=t.location.origin;t.fetch=((i,a)=>{if(typeof Request<"u"&&i instanceof Request){if(i.method!=="GET"&&i.method!=="HEAD")return r(i,a);const u=ie(i.url,s,e,N());return u===i.url?r(i,a):r(new Request(u,i),a)}const o=typeof i=="string"?i:i instanceof URL?i.href:"",c=o?ie(o,s,e,N()):"";return r(c||i,a)})}$e();const Be="/r/326d694eab36/🔌️plugin-modules",Ce="/🧩️extension-modules";var ve={plugin:Be,extension:Ce};const Ne="string",Ve="^(?![📁📂📄])(?:\\p{Extended_Pictographic}\\uFE0F(?:\\u200D\\p{Extended_Pictographic}\\uFE0F)*|[0-9#*]\\uFE0F\\u20E3)[a-z0-9]+(?:-[a-z0-9]+)*$",je=192;var Fe={type:Ne,pattern:Ve,maxLength:je};function ze(e){if(!e||e.type!=="string"||!Number.isSafeInteger(e.maxLength)||e.maxLength<1)throw new Error("Invalid installation directory schema snapshot");const t=new RegExp(e.pattern,"u"),n=e.maxLength;return r=>{if(typeof r!="string"||r.length>n*2||[...r].length>n||r!==r.normalize("NFC")||!t.test(r))throw new Error("Installation directory requires one explicit non-generic emoji and a portable slug");return r}}ze(Fe);const Ke=Q.$defs.DeploymentCatalogV1,qe=Ke.properties.modules.items.properties.pluginId;new RegExp(qe.pattern,"u");function We(e){if(!e||typeof e!="object"||Array.isArray(e))throw new Error("Invalid module routes");const t=e,n=Q.$defs.DeploymentModuleRoutesV1.properties;if(Object.keys(t).sort().join(",")!=="extension,plugin"||t.plugin!==n.plugin.const||t.extension!==n.extension.const)throw new Error("Module routes must match their exact schema authority");return Object.freeze({plugin:t.plugin,extension:t.extension})}const pe=We(ve);pe.plugin;pe.extension;const ce="🌉️bridge.js",He="🪞️vendor",Ge={ComponentProfilePolicies:{const:{release:{directory:"dist/components/release",maximumBytes:1073741824,shipped:!0},prototype:{directory:"dist/components/prototype",maximumBytes:536870912,shipped:!1}}}};var Xe={$defs:Ge};const Ye="🧾️receipt.json",ge=Object.freeze(Object.fromEntries(Object.entries(Xe.$defs.ComponentProfilePolicies.const).map(([e,t])=>[e,Object.freeze({directory:t.directory,maximumBytes:t.maximumBytes,shipped:t.shipped})])));ge.release.maximumBytes;ge.prototype.maximumBytes;const me=1779033703,ye=3144134277,be=1013904242,Ee=2773480762,F=new Uint32Array([me,ye,be,Ee,1359893119,2600822924,528734635,1541459225]),Je=1,le=2,ue=4,Qe=8,Ze=1024,U=64,et=32,tt=54,nt=(()=>{const e=[2,6,3,10,7,0,4,13,1,11,12,5,9,14,15,8],t=new Uint8Array(112);let n=Array.from({length:16},(r,s)=>s);for(let r=0;r<7;r++)t.set(n,r*16),n=e.map(s=>n[s]);return t})(),G=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;function v(e,t,n,r,s,i,a,o,c,u){const l=e[t],E=e[t+1],D=e[t+2],B=e[t+3],ee=e[t+4],te=e[t+5],ne=e[t+6],re=e[t+7];let R=l,A=E,k=D,w=B,g=ee,m=te,y=ne,b=re,P=me,_=ye,T=be,x=Ee,d=s|0,h=Math.floor(s/4294967296)|0,f=i,p=a;const L=nt;for(let I=0;I<112;I+=16)R=R+g+n[r+L[I]]|0,d^=R,d=d>>>16|d<<16,P=P+d|0,g^=P,g=g>>>12|g<<20,R=R+g+n[r+L[I+1]]|0,d^=R,d=d>>>8|d<<24,P=P+d|0,g^=P,g=g>>>7|g<<25,A=A+m+n[r+L[I+2]]|0,h^=A,h=h>>>16|h<<16,_=_+h|0,m^=_,m=m>>>12|m<<20,A=A+m+n[r+L[I+3]]|0,h^=A,h=h>>>8|h<<24,_=_+h|0,m^=_,m=m>>>7|m<<25,k=k+y+n[r+L[I+4]]|0,f^=k,f=f>>>16|f<<16,T=T+f|0,y^=T,y=y>>>12|y<<20,k=k+y+n[r+L[I+5]]|0,f^=k,f=f>>>8|f<<24,T=T+f|0,y^=T,y=y>>>7|y<<25,w=w+b+n[r+L[I+6]]|0,p^=w,p=p>>>16|p<<16,x=x+p|0,b^=x,b=b>>>12|b<<20,w=w+b+n[r+L[I+7]]|0,p^=w,p=p>>>8|p<<24,x=x+p|0,b^=x,b=b>>>7|b<<25,R=R+m+n[r+L[I+8]]|0,p^=R,p=p>>>16|p<<16,T=T+p|0,m^=T,m=m>>>12|m<<20,R=R+m+n[r+L[I+9]]|0,p^=R,p=p>>>8|p<<24,T=T+p|0,m^=T,m=m>>>7|m<<25,A=A+y+n[r+L[I+10]]|0,d^=A,d=d>>>16|d<<16,x=x+d|0,y^=x,y=y>>>12|y<<20,A=A+y+n[r+L[I+11]]|0,d^=A,d=d>>>8|d<<24,x=x+d|0,y^=x,y=y>>>7|y<<25,k=k+b+n[r+L[I+12]]|0,h^=k,h=h>>>16|h<<16,P=P+h|0,b^=P,b=b>>>12|b<<20,k=k+b+n[r+L[I+13]]|0,h^=k,h=h>>>8|h<<24,P=P+h|0,b^=P,b=b>>>7|b<<25,w=w+g+n[r+L[I+14]]|0,f^=w,f=f>>>16|f<<16,_=_+f|0,g^=_,g=g>>>12|g<<20,w=w+g+n[r+L[I+15]]|0,f^=w,f=f>>>8|f<<24,_=_+f|0,g^=_,g=g>>>7|g<<25;o[c]=R^P,o[c+1]=A^_,o[c+2]=k^T,o[c+3]=w^x,o[c+4]=g^d,o[c+5]=m^h,o[c+6]=y^f,o[c+7]=b^p,u&&(o[c+8]=P^l,o[c+9]=_^E,o[c+10]=T^D,o[c+11]=x^B,o[c+12]=d^ee,o[c+13]=h^te,o[c+14]=f^ne,o[c+15]=p^re)}class rt{cv=F.slice();chunkCounter=0;blocksCompressed=0;block=new Uint8Array(U);blockWords=new Uint32Array(this.block.buffer);blockLen=0;stack=new Uint32Array(tt*8);stackLen=0;aligned=new Uint32Array(Ze/4);parent=new Uint32Array(16);startFlag(){return this.blocksCompressed===0?Je:0}loadBlockWords(){if(!G){const t=this.block;for(let n=0;n<16;n++)this.blockWords[n]=t[n*4]|t[n*4+1]<<8|t[n*4+2]<<16|t[n*4+3]<<24}return this.blockWords}pushChunk(){let t=this.chunkCounter+1;const n=this.stack,r=this.parent,s=this.cv;for(;(t&1)===0;)this.stackLen--,r.set(n.subarray(this.stackLen*8,this.stackLen*8+8),0),r.set(s,8),v(F,0,r,0,0,U,ue,s,0,!1),t=Math.floor(t/2);n.set(s,this.stackLen*8),this.stackLen++,s.set(F),this.chunkCounter++,this.blocksCompressed=0}update(t){let n=0;const r=t.length,s=G&&(t.byteOffset&3)===0?new Uint32Array(t.buffer,t.byteOffset,r>>>2):null;for(;n<r;){if(this.blockLen===U){const a=this.startFlag()|(this.blocksCompressed===15?le:0);v(this.cv,0,this.loadBlockWords(),0,this.chunkCounter,U,a,this.cv,0,!1),this.blockLen=0,++this.blocksCompressed===16&&this.pushChunk()}if(this.blockLen===0&&this.blocksCompressed<15){const a=Math.min(15-this.blocksCompressed,Math.floor((r-n-1)/U));if(a>0){let o,c;if(s!==null&&(n&3)===0)o=s,c=n>>>2;else{const u=a*U,l=new Uint8Array(this.aligned.buffer,0,u);if(l.set(t.subarray(n,n+u)),!G)for(let E=0;E<u>>>2;E++)this.aligned[E]=l[E*4]|l[E*4+1]<<8|l[E*4+2]<<16|l[E*4+3]<<24;o=this.aligned,c=0}for(let u=0;u<a;u++)v(this.cv,0,o,c+u*16,this.chunkCounter,U,this.startFlag(),this.cv,0,!1),this.blocksCompressed++;n+=a*U;continue}}const i=Math.min(U-this.blockLen,r-n);this.block.set(t.subarray(n,n+i),this.blockLen),this.blockLen+=i,n+=i}}digest(t=et){this.block.fill(0,this.blockLen);const n=new Uint32Array(this.loadBlockWords());let r=this.cv.slice(),s=this.chunkCounter,i=this.blockLen,a=this.startFlag()|le;const o=new Uint32Array(8);for(let l=this.stackLen-1;l>=0;l--)v(r,0,n,0,s,i,a,o,0,!1),n.set(this.stack.subarray(l*8,l*8+8),0),n.set(o,8),r=F.slice(),s=0,i=U,a=ue;const c=new Uint8Array(t),u=new Uint32Array(16);for(let l=0,E=0;E<t;l++){v(r,0,n,0,l,i,a|Qe,u,0,!0);for(let D=0;D<16&&E<t;D++)for(let B=0;B<32&&E<t;B+=8)c[E++]=u[D]>>>B&255}return c}}function st(e){const t=new rt;return t.update(e),Array.from(t.digest(),n=>n.toString(16).padStart(2,"0")).join("")}const de=new TextEncoder;class Ie extends Error{name="TrustedPluginModuleRefusalV1"}function X(e,t){const n=de.encode(e),r=de.encode(t);for(let s=0;s<Math.min(n.length,r.length);s++)if(n[s]!==r[s])return n[s]-r[s];return n.length-r.length}function ot(e){return{pluginId:e.pluginId,packageId:e.packageId,version:e.version,componentSha256:e.componentSha256,descriptorByteSha256:e.descriptorByteSha256,receiptSha256:e.receiptSha256}}async function Se(e){const t=new Uint8Array(await crypto.subtle.digest("SHA-256",e));return Array.from(t,n=>n.toString(16).padStart(2,"0")).join("")}async function it(e,t){return t.byteLength===e.byteLength&&await Se(t)===e.sha256&&st(t)===e.blake3}function at(e){return Se(e)}const M=Q.$defs,j=M.TrustedPluginModuleBundleV1.properties,Le=M.TrustedPluginModuleIndexEntryV1.properties,ct=j.schema.const,Pe=M.TrustedPluginModuleIndexV1.properties.schema.const,_e=M.TrustedPluginModuleIndexEntryV1.properties.bundleByteLength.maximum,lt=M.TrustedPluginModuleFileV1.properties.byteLength.maximum,ut=M.TrustedPluginModuleIndexV1.properties.modules.maxItems,dt="🔣️.json",ht="🛂️.descriptor.semio",ft=Ye,pt=M.PluginModuleIdentityV1.maxLength,gt=M.TrustedPluginModulePathV1.maxLength,mt=new RegExp(M.TrustedPluginModulePathV1.pattern,"u"),yt=j.moduleDirectory.maxLength,bt=new RegExp(j.moduleDirectory.pattern,"u"),Et=new RegExp(M.PluginModuleDigestV1.pattern,"u"),It=j.files.minItems,St=j.files.maxItems,Lt=Le.dependencies.maxItems,Pt=Le.dialectArtifactKinds.maxItems,_t=M.TrustedPluginModuleBundleV1.required,Tt=M.TrustedPluginModuleFileV1.required,xt=M.TrustedPluginModuleIndexV1.required,Mt=M.TrustedPluginModuleIndexEntryV1.required,S=e=>{throw new Ie(`trusted plugin module ${e}`)},Te=new TextEncoder;function z(e,t){if(e===null||typeof e!="object"||Array.isArray(e))return S("record is not an object");const n=e;return Object.keys(n).sort().join("\0")!==[...t].sort().join("\0")?S("record fields differ from the schema"):n}function C(e){return typeof e=="string"&&e.length>0&&Te.encode(e).length<=pt&&e.trim()===e}function xe(e){if(!C(e)||!e.startsWith("semio:"))return!1;const t=e.slice(6);return t.length>0&&!t.startsWith("-")&&!t.endsWith("-")&&!t.includes("--")&&/^[a-z0-9-]+$/u.test(t)}const $=e=>typeof e=="string"&&Et.test(e),Me=(e,t)=>typeof e=="number"&&Number.isSafeInteger(e)&&e>=1&&e<=t;function W(e){return typeof e=="string"&&[...e].length<=gt&&mt.test(e)}function Rt(e){const t=z(e,Tt);return!W(t.path)||!Me(t.byteLength,lt)||!$(t.sha256)||!$(t.blake3)?S("file record is invalid"):Object.freeze({path:t.path,byteLength:t.byteLength,sha256:t.sha256,blake3:t.blake3})}function At(e,t){const n=z(e,_t);if(n.schema!==ct||!C(n.pluginId)||!xe(n.packageId)||!C(n.version)||!$(n.sourceComponentSha256)||!$(n.sourceDescriptorByteSha256))return S("identity or schema is invalid");if(typeof n.moduleDirectory!="string"||[...n.moduleDirectory].length>yt||!bt.test(n.moduleDirectory)||!W(n.entry))return S("directory or entry is not a canonical path");if(!Array.isArray(n.files)||n.files.length<It||n.files.length>St)return S("file count is out of bounds");const r=n.files.map(Rt),s=`${n.moduleDirectory}/`,i=`${He}/`;if(r.some(o=>!o.path.startsWith(s)&&!o.path.startsWith(i)))return S("file lies outside its module directory and the vendor root");if(r.some((o,c)=>c>0&&X(r[c-1].path,o.path)>=0))return S("files are not in strictly ascending byte order");const a=o=>r.find(c=>c.path===`${s}${o}`);return n.entry!==`${s}${ce}`||!a(ce)||!a(dt)?S("entry or JSON descriptor is missing"):a(ht)?.sha256!==n.sourceDescriptorByteSha256?S("packed descriptor is not the package's own descriptor"):a(ft)?.sha256!==t.receiptSha256?S("component receipt is not the package's own receipt"):n.pluginId!==t.pluginId||n.packageId!==t.packageId||n.version!==t.version||n.sourceComponentSha256!==t.componentSha256||n.sourceDescriptorByteSha256!==t.descriptorByteSha256?S("was not derived from its package"):Object.freeze({schema:n.schema,pluginId:n.pluginId,packageId:n.packageId,version:n.version,sourceComponentSha256:n.sourceComponentSha256,sourceDescriptorByteSha256:n.sourceDescriptorByteSha256,moduleDirectory:n.moduleDirectory,entry:n.entry,files:Object.freeze(r)})}function kt(e){const t={schema:e.schema,pluginId:e.pluginId,packageId:e.packageId,version:e.version,sourceComponentSha256:e.sourceComponentSha256,sourceDescriptorByteSha256:e.sourceDescriptorByteSha256,moduleDirectory:e.moduleDirectory,entry:e.entry,files:e.files.map(n=>({path:n.path,byteLength:n.byteLength,sha256:n.sha256,blake3:n.blake3}))};return Te.encode(`${JSON.stringify(t)}
`)}function wt(e,t){if(e.byteLength===0||e.byteLength>_e)return S("manifest exceeds its bound");let n;try{n=JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(e))}catch{return S("manifest is not UTF-8 JSON")}const r=At(n,t),s=kt(r);return s.byteLength!==e.byteLength||s.some((i,a)=>i!==e[a])?S("manifest is not canonical"):r}function Ot(e){const t=z(e,xt);if(t.schema!==Pe||!$(t.generationId)||!Array.isArray(t.modules)||t.modules.length>ut)return S("index shape is invalid");const n=t.modules.map(r=>{const s=z(r,Mt),i=s.dependencies,a=s.dialectArtifactKinds;return!C(s.pluginId)||!xe(s.packageId)||!C(s.version)||!$(s.componentSha256)||!$(s.descriptorByteSha256)||!$(s.receiptSha256)||!$(s.bundleSha256)||!Me(s.bundleByteLength,_e)||!W(s.entry)||!Array.isArray(i)||i.length>Lt||!i.every(C)||new Set(i).size!==i.length||!Array.isArray(a)||a.length>Pt||!a.every(C)||a.some((o,c)=>c>0&&X(a[c-1],o)>=0)||s.extendsPluginId!==null&&(!C(s.extendsPluginId)||!i.includes(s.extendsPluginId))?S("index entry is invalid"):Object.freeze({pluginId:s.pluginId,packageId:s.packageId,version:s.version,componentSha256:s.componentSha256,descriptorByteSha256:s.descriptorByteSha256,receiptSha256:s.receiptSha256,dependencies:Object.freeze([...i]),dialectArtifactKinds:Object.freeze([...a]),extendsPluginId:s.extendsPluginId,bundleSha256:s.bundleSha256,bundleByteLength:s.bundleByteLength,entry:s.entry})});return n.some((r,s)=>s>0&&X(n[s-1].pluginId,r.pluginId)>=0)?S("index is not in strictly ascending plugin order"):Object.freeze({schema:t.schema,generationId:t.generationId,modules:Object.freeze(n)})}const Y=e=>{throw new Ie(`plugin store ${e}`)};function Dt(e,t){if(e===null||typeof e!="object"||Array.isArray(e))return Y("record requires an object");const n=e;return Object.keys(n).length!==t.length||t.some(r=>!Object.hasOwn(n,r))?Y("record fields differ from its schema"):n}const Ut=e=>typeof e=="string"&&/^[0-9a-f]{64}$/u.test(e),he=K.$defs.PluginModuleStoreRecordV1.properties.schema.const,$t=K.$defs.PluginModuleStoreRecordV1.required,Bt=K.$defs.PluginModuleStoreRecordV1.properties.installedAtMs.maximum;function Ct(e){const t=Dt(e,$t);if(t.schema!==he||!Ut(t.generationId)||typeof t.installedAtMs!="number"||!Number.isSafeInteger(t.installedAtMs)||t.installedAtMs<0||t.installedAtMs>Bt)return Y("store record is invalid");const n=Ot({schema:Pe,generationId:t.generationId,modules:[t.entry]});return Object.freeze({schema:he,generationId:t.generationId,entry:n.modules[0],installedAtMs:t.installedAtMs})}const fe=/^[0-9a-f]{64}$/u;function Re(e){const t=`${e}${V.storeRoot}`;return Object.freeze({recordPrefix:`${t}/record/`,manifestPrefix:`${t}/manifest/`,blobPrefix:`${t}/blob/`,record:(n,r)=>`${t}/record/${n}/${r}`,manifest:n=>`${t}/manifest/${n}`,blob:n=>`${t}/blob/${n}`})}function vt(e){const t=`${V.serveRoute}/`;if(!e.startsWith(t))return null;const n=e.slice(t.length).split("/");if(n.length<3)return null;const[r,s,...i]=n;let a;try{a=i.map(o=>decodeURIComponent(o)).join("/")}catch{return null}return!fe.test(r)||!fe.test(s)||i.some(o=>o.length===0)||!W(a)?null:Object.freeze({generationId:r,bundleSha256:s,path:a})}function Nt(e){const t=e.slice(e.lastIndexOf(".")+1);return t==="js"||t==="mjs"?"text/javascript; charset=utf-8":t==="wasm"?"application/wasm":t==="json"?"application/json":"application/octet-stream"}async function J(e){return e===void 0?null:new Uint8Array(await e.arrayBuffer())}async function Vt(e,t,n){const r=Re(t),s=await J(await e.match(r.manifest(n.entry.bundleSha256)));if(s===null||await at(s)!==n.entry.bundleSha256)return null;let i;try{i=wt(s,ot(n.entry))}catch{return null}const a=[];for(const o of i.files)await e.match(r.blob(o.sha256))===void 0&&a.push(o);return Object.freeze({bundle:i,missing:Object.freeze(a)})}async function jt(e,t,n){const r=vt(n);if(r===null)return{status:404,problem:"plugin-module-store.not-a-module-path"};const s=Re(t),i=s.record(r.generationId,r.bundleSha256),a=await J(await e.match(i));if(a===null)return{status:404,problem:"plugin-module-store.missing"};const o=async(...D)=>{for(const B of[i,...D])await e.delete(B);return{status:404,problem:"plugin-module-store.corrupt"}};let c;try{c=Ct(JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(a)))}catch{return o()}if(c.generationId!==r.generationId||c.entry.bundleSha256!==r.bundleSha256)return o();const u=await Vt(e,t,c);if(u===null)return o(s.manifest(r.bundleSha256));const l=u.bundle.files.find(D=>D.path===r.path);if(l===void 0)return{status:404,problem:"plugin-module-store.missing"};const E=await J(await e.match(s.blob(l.sha256)));return E===null?o():await it(l,E)?{status:200,body:E,contentType:Nt(l.path)}:o(s.blob(l.sha256))}const O=globalThis;O.addEventListener("install",e=>{const t=e,n=t.addRoutes&&O.URLPattern?t.addRoutes([{condition:{urlPattern:new O.URLPattern({pathname:`${V.serveRoute}/*`})},source:"fetch-event"},{condition:{urlPattern:new O.URLPattern({pathname:"/*"})},source:"network"}]).catch(()=>{}):Promise.resolve();t.waitUntil(n.then(()=>O.skipWaiting()))});O.addEventListener("activate",e=>{e.waitUntil(O.clients.claim())});O.addEventListener("fetch",e=>{const t=e,n=new URL(t.request.url);n.origin!==O.location.origin||!n.pathname.startsWith(`${V.serveRoute}/`)||t.request.method!=="GET"||t.respondWith((async()=>{const r=await jt(await O.caches.open(V.name),O.location.origin,n.pathname);return r.status===200?new Response(r.body,{status:200,headers:{"content-type":r.contentType,"content-length":String(r.body.byteLength),"cache-control":"no-store"}}):new Response(JSON.stringify({error:r.problem}),{status:404,headers:{"content-type":"application/json","cache-control":"no-store"}})})())});
