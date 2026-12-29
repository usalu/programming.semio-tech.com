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

function ht(){let e;try{e=void 0}catch{return{}}if(!e)return{};const t=JSON.parse(e);if(!t||typeof t!="object"||Array.isArray(t))throw new Error("SEMIO_PLAY_PAGE_ORIGINS must be a route map");return Object.freeze(t)}function We(){let e;try{e=void 0}catch{return{}}if(!e)return{};const t=JSON.parse(e);if(!t||typeof t!="object"||Array.isArray(t))throw new Error("SEMIO_DIRECT_ROUTES must be a route map");return Object.freeze(t)}function On(e,t=We()){for(const[n,r]of Object.entries(t)){if(!e.startsWith(`${n}/`))continue;const i=/^\/(\{z\}|\d+)\/(\{x\}|\d+)\/(\{y\}|\d+)\.\w+(?:[?#].*)?$/u.exec(e.slice(n.length));if(i)return r.replace("{z}",i[1]).replace("{x}",i[2]).replace("{y}",i[3])}}function Xe(e,t,n=!1){let r;try{r=e!==void 0?new URL(".",e):n&&t!==void 0?new URL("../",t):void 0}catch{return"/"}if(r===void 0||r.protocol!=="http:"&&r.protocol!=="https:")return"/";try{return decodeURI(r.pathname)}catch{return r.pathname}}let Rt,It="/";const $n="semio-runtime-base";function xe(){const e=globalThis.document,t=e?.querySelector?.(`meta[name="${$n}"]`)?.getAttribute("content");if(t)return Xe(new URL(t,e.baseURI).href);const n=e?.baseURI;if(n!==void 0)return n!==Rt&&(It=Xe(n),Rt=n),It;let r=!1;try{r=!0}catch{r=!1}return Xe(void 0,import.meta.url,r)}function Bn(e,t,n){const r=n.slice(0,-1);return n==="/"||t===r||t.startsWith(n)?e:`${r}${e}`}function Kt(e,t=ht(),n=xe(),r=We()){if(!e.startsWith("/")||e.startsWith("//"))return e;const i=On(e,r);if(i!==void 0)return i;const s=e.split(/[?#]/,1)[0];if(/%(?:2f|5c)/iu.test(s))return e;let a;try{a=decodeURIComponent(s)}catch{return e}const o=Object.keys(t).sort((l,u)=>u.length-l.length).find(l=>a===l||a.startsWith(`${l}/`)),c=o===void 0?void 0:t[o];return c===void 0?Bn(e,a,n):`${c.replace(/\/$/,"")}${e}`}function Ot(e,t,n=ht(),r=xe(),i=We()){let s=e;if(/^[a-z][a-z0-9+.-]*:/i.test(e)){let o;try{o=new URL(e)}catch{return e}if(o.origin!==t)return e;s=`${o.pathname}${o.search}${o.hash}`}const a=Kt(s,n,r,i);return a===s?e:a}const $t=Symbol.for("semio.publishedPageFetch");function Pn(){const e=ht(),t=globalThis;if(Object.keys(e).length===0&&Object.keys(We()).length===0&&xe()==="/"||typeof t.fetch!="function"||typeof t.location?.origin!="string")return;const n=t;if(n[$t])return;n[$t]=!0;const r=t.fetch.bind(t),i=t.location.origin;t.fetch=((s,a)=>{if(typeof Request<"u"&&s instanceof Request){if(s.method!=="GET"&&s.method!=="HEAD")return r(s,a);const l=Ot(s.url,i,e,xe());return l===s.url?r(s,a):r(new Request(l,s),a)}const o=typeof s=="string"?s:s instanceof URL?s.href:"",c=o?Ot(o,i,e,xe()):"";return r(c||s,a)})}Pn();const _n=(function(){const t=typeof document<"u"&&document.createElement("link").relList;return t&&t.supports&&t.supports("modulepreload")?"modulepreload":"preload"})(),Tn=function(e,t){return new URL(e,t).href},Bt={},Wi=function(t,n,r){let i=Promise.resolve();if(n&&n.length>0){let a=function(u){return Promise.all(u.map(d=>Promise.resolve(d).then(R=>({status:"fulfilled",value:R}),R=>({status:"rejected",reason:R}))))};const o=document.getElementsByTagName("link"),c=document.querySelector("meta[property=csp-nonce]"),l=c?.nonce||c?.getAttribute("nonce");i=a(n.map(u=>{if(u=Tn(u,r),u in Bt)return;Bt[u]=!0;const d=u.endsWith(".css"),R=d?'[rel="stylesheet"]':"";if(r)for(let x=o.length-1;x>=0;x--){const C=o[x];if(C.href===u&&(!d||C.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${u}"]${R}`))return;const p=document.createElement("link");if(p.rel=d?"stylesheet":_n,d||(p.as="script"),p.crossOrigin="",p.href=u,l&&p.setAttribute("nonce",l),document.head.appendChild(p),d)return new Promise((x,C)=>{p.addEventListener("load",x),p.addEventListener("error",()=>C(Error(`Unable to preload CSS for ${u}`)))})}))}function s(a){const o=new Event("vite:preloadError",{cancelable:!0});if(o.payload=a,window.dispatchEvent(o),!o.defaultPrevented)throw a}return i.then(a=>{for(const o of a||[])o.status==="rejected"&&s(o.reason);return t().catch(s)})};function Nn(e,t){if(e===null||typeof e!="object"||Array.isArray(e))throw new Error("Artifact reference value must be an object");const n=e;if(Object.keys(n).length!==t.length||t.some(r=>!Object.hasOwn(n,r)))throw new Error("Artifact reference fields do not match");return n}function Pt(e){const t=Nn(e,["artifactKind","standard","subset"]);if(typeof t.artifactKind!="string"||typeof t.standard!="string"||typeof t.subset!="string")throw new Error("artifact dialect components must be strings");return{artifactKind:t.artifactKind,standard:t.standard,subset:t.subset}}const Wt=1779033703,Gt=3144134277,Ht=1013904242,Xt=2773480762,Pe=new Uint32Array([Wt,Gt,Ht,Xt,1359893119,2600822924,528734635,1541459225]),jn=1,_t=2,Tt=4,Cn=8,Ln=1024,ie=64,Mn=32,Dn=54,Un=(()=>{const e=[2,6,3,10,7,0,4,13,1,11,12,5,9,14,15,8],t=new Uint8Array(112);let n=Array.from({length:16},(r,i)=>i);for(let r=0;r<7;r++)t.set(n,r*16),n=e.map(i=>n[i]);return t})(),Ye=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;function ye(e,t,n,r,i,s,a,o,c,l){const u=e[t],d=e[t+1],R=e[t+2],p=e[t+3],x=e[t+4],C=e[t+5],H=e[t+6],J=e[t+7];let L=u,S=d,B=R,b=p,k=x,w=C,E=H,v=J,F=Wt,M=Gt,D=Ht,z=Xt,I=i|0,A=Math.floor(i/4294967296)|0,P=s,O=a;const T=Un;for(let $=0;$<112;$+=16)L=L+k+n[r+T[$]]|0,I^=L,I=I>>>16|I<<16,F=F+I|0,k^=F,k=k>>>12|k<<20,L=L+k+n[r+T[$+1]]|0,I^=L,I=I>>>8|I<<24,F=F+I|0,k^=F,k=k>>>7|k<<25,S=S+w+n[r+T[$+2]]|0,A^=S,A=A>>>16|A<<16,M=M+A|0,w^=M,w=w>>>12|w<<20,S=S+w+n[r+T[$+3]]|0,A^=S,A=A>>>8|A<<24,M=M+A|0,w^=M,w=w>>>7|w<<25,B=B+E+n[r+T[$+4]]|0,P^=B,P=P>>>16|P<<16,D=D+P|0,E^=D,E=E>>>12|E<<20,B=B+E+n[r+T[$+5]]|0,P^=B,P=P>>>8|P<<24,D=D+P|0,E^=D,E=E>>>7|E<<25,b=b+v+n[r+T[$+6]]|0,O^=b,O=O>>>16|O<<16,z=z+O|0,v^=z,v=v>>>12|v<<20,b=b+v+n[r+T[$+7]]|0,O^=b,O=O>>>8|O<<24,z=z+O|0,v^=z,v=v>>>7|v<<25,L=L+w+n[r+T[$+8]]|0,O^=L,O=O>>>16|O<<16,D=D+O|0,w^=D,w=w>>>12|w<<20,L=L+w+n[r+T[$+9]]|0,O^=L,O=O>>>8|O<<24,D=D+O|0,w^=D,w=w>>>7|w<<25,S=S+E+n[r+T[$+10]]|0,I^=S,I=I>>>16|I<<16,z=z+I|0,E^=z,E=E>>>12|E<<20,S=S+E+n[r+T[$+11]]|0,I^=S,I=I>>>8|I<<24,z=z+I|0,E^=z,E=E>>>7|E<<25,B=B+v+n[r+T[$+12]]|0,A^=B,A=A>>>16|A<<16,F=F+A|0,v^=F,v=v>>>12|v<<20,B=B+v+n[r+T[$+13]]|0,A^=B,A=A>>>8|A<<24,F=F+A|0,v^=F,v=v>>>7|v<<25,b=b+k+n[r+T[$+14]]|0,P^=b,P=P>>>16|P<<16,M=M+P|0,k^=M,k=k>>>12|k<<20,b=b+k+n[r+T[$+15]]|0,P^=b,P=P>>>8|P<<24,M=M+P|0,k^=M,k=k>>>7|k<<25;o[c]=L^F,o[c+1]=S^M,o[c+2]=B^D,o[c+3]=b^z,o[c+4]=k^I,o[c+5]=w^A,o[c+6]=E^P,o[c+7]=v^O,l&&(o[c+8]=F^u,o[c+9]=M^d,o[c+10]=D^R,o[c+11]=z^p,o[c+12]=I^x,o[c+13]=A^C,o[c+14]=P^H,o[c+15]=O^J)}class Fn{cv=Pe.slice();chunkCounter=0;blocksCompressed=0;block=new Uint8Array(ie);blockWords=new Uint32Array(this.block.buffer);blockLen=0;stack=new Uint32Array(Dn*8);stackLen=0;aligned=new Uint32Array(Ln/4);parent=new Uint32Array(16);startFlag(){return this.blocksCompressed===0?jn:0}loadBlockWords(){if(!Ye){const t=this.block;for(let n=0;n<16;n++)this.blockWords[n]=t[n*4]|t[n*4+1]<<8|t[n*4+2]<<16|t[n*4+3]<<24}return this.blockWords}pushChunk(){let t=this.chunkCounter+1;const n=this.stack,r=this.parent,i=this.cv;for(;(t&1)===0;)this.stackLen--,r.set(n.subarray(this.stackLen*8,this.stackLen*8+8),0),r.set(i,8),ye(Pe,0,r,0,0,ie,Tt,i,0,!1),t=Math.floor(t/2);n.set(i,this.stackLen*8),this.stackLen++,i.set(Pe),this.chunkCounter++,this.blocksCompressed=0}update(t){let n=0;const r=t.length,i=Ye&&(t.byteOffset&3)===0?new Uint32Array(t.buffer,t.byteOffset,r>>>2):null;for(;n<r;){if(this.blockLen===ie){const a=this.startFlag()|(this.blocksCompressed===15?_t:0);ye(this.cv,0,this.loadBlockWords(),0,this.chunkCounter,ie,a,this.cv,0,!1),this.blockLen=0,++this.blocksCompressed===16&&this.pushChunk()}if(this.blockLen===0&&this.blocksCompressed<15){const a=Math.min(15-this.blocksCompressed,Math.floor((r-n-1)/ie));if(a>0){let o,c;if(i!==null&&(n&3)===0)o=i,c=n>>>2;else{const l=a*ie,u=new Uint8Array(this.aligned.buffer,0,l);if(u.set(t.subarray(n,n+l)),!Ye)for(let d=0;d<l>>>2;d++)this.aligned[d]=u[d*4]|u[d*4+1]<<8|u[d*4+2]<<16|u[d*4+3]<<24;o=this.aligned,c=0}for(let l=0;l<a;l++)ye(this.cv,0,o,c+l*16,this.chunkCounter,ie,this.startFlag(),this.cv,0,!1),this.blocksCompressed++;n+=a*ie;continue}}const s=Math.min(ie-this.blockLen,r-n);this.block.set(t.subarray(n,n+s),this.blockLen),this.blockLen+=s,n+=s}}digest(t=Mn){this.block.fill(0,this.blockLen);const n=new Uint32Array(this.loadBlockWords());let r=this.cv.slice(),i=this.chunkCounter,s=this.blockLen,a=this.startFlag()|_t;const o=new Uint32Array(8);for(let u=this.stackLen-1;u>=0;u--)ye(r,0,n,0,i,s,a,o,0,!1),n.set(this.stack.subarray(u*8,u*8+8),0),n.set(o,8),r=Pe.slice(),i=0,s=ie,a=Tt;const c=new Uint8Array(t),l=new Uint32Array(16);for(let u=0,d=0;d<t;u++){ye(r,0,n,0,u,s,a|Cn,l,0,!0);for(let R=0;R<16&&d<t;R++)for(let p=0;p<32&&d<t;p+=8)c[d++]=l[R]>>>p&255}return c}}function Vn(e){const t=new Fn;return t.update(e),Array.from(t.digest(),n=>n.toString(16).padStart(2,"0")).join("")}const zn=["primary","admission","forwardedAdmission","scopedAdmission","forwardedQuote","scopedQuote","forwardedPost","scopedPost","forwardedCancel","scopedCancel","receipt","extent"];function mt(e){return e.primary??(e.type==="encode"?e.forwardedQuote??e.scopedQuote??e.extentRefusal??e.forwardedRefusal??e.scopedRefusal:e.quoteRefusal??e.extentRefusal??e.settlementRefusal)??void 0}function rt(e){let t=e,n;for(;t!==void 0;){if(t.primary!==void 0)return t.primary;n=t.receiptRefusal??t.workRefusal??t.allocationRefusal??n,t=t.child}return n}function he(e){const t=e.primary??e.quoteRefusal??e.allocationRefusal??e.workRefusal??e.workOverrun;if(t!==void 0)return t;if(e.allocationFailure!==void 0)for(const n of zn){const r=e.allocationFailure[n];if(r!==null)return r}return(e.nativeAllocation===void 0?void 0:mt(e.nativeAllocation))??e.receiptRefusal??e.receiptCompletion??(e.retirementFailure===void 0?void 0:rt(e.retirementFailure))}function qn(e){switch(e.type){case"value":return e.value;case"receiving":return he(e.value);case"retirement":return rt(e.value);case"valueEffect":return e.child??e.producerRefusal??e.workRefusal??he(e.receiving);case"receivingEffect":return(e.child===null?void 0:he(e.child))??e.producerRefusal??e.workRefusal??he(e.receiving);case"retirementEffect":return(e.child===null?void 0:rt(e.child))??e.producerRefusal??e.workRefusal??he(e.receiving)}}function Kn(e){return e.primary??e.context??e.invariant??e.physicalInvariant??e.capacityInvariant??e.markerFailure??e.work??e.workOverrun??e.local??e.physical??(e.physicalReceipt===null?void 0:he(e.physicalReceipt))??(e.allocation===null?void 0:mt(e.allocation))}class pt{cause;allocation;encodeEffect;receiptRefusal;contextRefusal;workRefusal;settlementRefusal;progress;constructor(t){this.cause=t.cause,this.allocation=t.allocation,this.encodeEffect=t.encodeEffect,this.receiptRefusal=t.receiptRefusal,this.contextRefusal=t.contextRefusal,this.workRefusal=t.workRefusal,this.settlementRefusal=t.settlementRefusal,this.progress=t.progress}static fromValueError(t){return new pt({cause:{type:"value",value:t},allocation:null,encodeEffect:null,receiptRefusal:null,contextRefusal:null,workRefusal:null,settlementRefusal:null,progress:t.retainedProgress})}get primaryValue(){return(this.cause===null?void 0:qn(this.cause))??(this.encodeEffect===null?void 0:Kn(this.encodeEffect))??(this.allocation===null?void 0:mt(this.allocation))??this.receiptRefusal??this.contextRefusal??this.workRefusal??this.settlementRefusal??void 0}get kind(){return this.primaryValue?.kind??"invalidValue"}get message(){return this.primaryValue?.message??"original native snapshot refused"}get retainedProgress(){return this.progress}}function Wn(e){switch(e){case"invalidValue":case"canceled":case"ownershipLimit":case"allocationFailed":case"workLimit":case"depthLimit":case"unsupportedOwner":case"invariantViolated":return e;default:return}}class N extends Error{retainedReceipt={copiedItems:0,copiedBytes:0,retainedCapacityBytes:0,releasedBytes:0};get retainedProgress(){return this.retainedReceipt}withRetainedProgress(t){return this.retainedReceipt=t,this}kind;constructor(t,n){super(n),this.kind=t,this.name="ValueError"}under(t){return new N(this.kind,`${t}.${this.message}`).withRetainedProgress(this.retainedReceipt)}intoMessage(){return this.message}toString(){return this.message}}function Yt(e){const t=Wn(e);if(t===void 0)throw new N("invalidValue","unknown refusal kind");return t}async function le(e,t){return t.scopedStage(async()=>{await t.beginStage(e.length);let n=0,r=0;for(let i=0;i<e.length;){const s=e.charCodeAt(i);let a=1;if(s<128)n++;else if(s<2048)n+=2;else if(s>=55296&&s<=56319){const o=e.charCodeAt(i+1);if(!(o>=56320&&o<=57343))throw new N("invalidValue","refusal text has an unpaired surrogate");n+=4,a=2}else{if(s>=56320&&s<=57343)throw new N("invalidValue","refusal text has an unpaired surrogate");n+=3}i+=a,(i-r>=256||i===e.length)&&(await t.advance(i-r),r=i)}return await t.charge(n),e})}async function Gn(e,t){return await t.checkpoint(),await t.charge(64),{kind:"text",value:await le(Yt(e),t)}}async function Hn(e,t){return t.scopedStage(async()=>{if(await t.beginStage(1),e.kind!=="text")throw new N("invalidValue","expected refusal kind text");const n=Yt(e.value);return await t.step(),n})}async function Xn(e,t){return t.scopedStage(async()=>{await t.beginStage(3),await t.charge(256);const n=await Gn(e.kind,t),r=await le("kind",t);await t.step();const i=await le(e.message,t);await t.charge(64);const s=await le("message",t);await t.step();const a=await Jt(e.retainedProgress,t),o=await le("retainedProgress",t);return await t.step(),{kind:"object",members:[{name:r,value:n},{name:s,value:{kind:"text",value:i}},{name:o,value:a}]}})}async function Yn(e,t){return t.scopedStage(async()=>{if(await t.beginStage(3),e.kind!=="object")throw new N("invalidValue","expected refusal record");if(e.members.length!==3)throw new N("invalidValue","expected exactly kind, message and retainedProgress");let n,r,i;for(const o of e.members){if(o.name==="kind"&&n===void 0)n=o.value;else if(o.name==="message"&&r===void 0)r=o.value;else if(o.name==="retainedProgress"&&i===void 0)i=o.value;else throw new N("invalidValue","unknown or duplicate refusal member");await t.step()}if(n===void 0)throw new N("invalidValue","missing refusal kind");const s=await Hn(n,t);if(r?.kind!=="text")throw new N("invalidValue","expected refusal message text");if(await t.charge(64),i===void 0)throw new N("invalidValue","missing refusal retained receipt");const a=await Qt(i,t);return new N(s,await le(r.value,t)).withRetainedProgress(a)})}const it=["copiedItems","copiedBytes","retainedCapacityBytes","releasedBytes"];async function Jt(e,t){return t.scopedStage(async()=>{await t.beginStage(4),await t.charge(320);const n=[];for(const r of it){const i=e[r];if(!Number.isSafeInteger(i)||i<0)throw new N("invalidValue","refusal retained receipt requires exact unsigned axes");const s=await le(r,t);await t.charge(64),n.push({name:s,value:{kind:"unsigned",value:BigInt(i)}}),await t.step()}return{kind:"object",members:n}})}async function Qt(e,t){return t.scopedStage(async()=>{if(await t.beginStage(4),e.kind!=="object"||e.members.length!==4)throw new N("invalidValue","refusal retained receipt requires four axes");const n={};for(const r of e.members){const i=it.find(s=>s===r.name);if(i===void 0||n[i]!==void 0||r.value.kind!=="unsigned"||r.value.value<0n||r.value.value>BigInt(Number.MAX_SAFE_INTEGER))throw new N("invalidValue","refusal retained receipt has an unknown, repeated or inexact axis");n[i]=Number(r.value.value),await t.step()}if(it.some(r=>n[r]===void 0))throw new N("invalidValue","refusal retained receipt is missing an axis");return n})}const Nt=new DataView(new ArrayBuffer(8));function Jn(e){if(e===null||typeof e!="object"||!("bits"in e)||typeof e.bits!="bigint"||e.bits<0n||e.bits>18446744073709551615n)throw new N("invalidValue","binary64 requires an unsigned 64-bit word");return{bits:e.bits}}function Qn(e){return Nt.setBigUint64(0,Jn(e).bits),Nt.getFloat64(0)}function ne(e){throw new N("invalidValue",e)}async function gt(e,t){return t.scopedStage(async()=>{await t.beginStage(e.length);let n=0,r=0;for(let i=0;i<e.length;){const s=e.charCodeAt(i);let a=1;if(s<128)n++;else if(s<2048)n+=2;else if(s>=55296&&s<=56319){const o=e.charCodeAt(i+1);o>=56320&&o<=57343||ne("diagnostic text has an unpaired surrogate"),n+=4,a=2}else s>=56320&&s<=57343?ne("diagnostic text has an unpaired surrogate"):n+=3;i+=a,(i-r>=256||i===e.length)&&(await t.advance(i-r),r=i)}return await t.charge(n),e})}async function Ge(e,t,n){return n.scopedStage(async()=>{await n.checkpoint(),(e.kind!=="object"||e.members.length>t.length)&&ne("expected closed diagnostic object"),await n.beginStage(e.members.length),await n.charge(t.length*8);const r=new Array(t.length);for(const i of e.members){const s=t.indexOf(i.name);(s<0||r[s]!==void 0)&&ne("unknown or duplicate diagnostic field"),r[s]=i.value,await n.step()}return r})}function yt(e){return e===void 0&&ne("missing diagnostic field"),e}function Me(e){return e!==void 0&&e.kind!=="null"}async function Ee(e,t){const n=yt(e);return n.kind!=="text"&&ne("expected diagnostic text"),gt(n.value,t)}async function Je(e,t){return t.scopedStage(async()=>{if(!Me(e))return await t.checkpoint(),[];e.kind!=="array"&&ne("expected diagnostic string array"),await t.beginStage(e.items.length),await t.charge(e.items.length*32);const n=[];for(const r of e.items)n.push(await Ee(r,t)),await t.step();return n})}async function Zn(e,t){const n=await Ge(e,["line","column","length"],t);await t.charge(24);const r=[];for(const i of n){const s=yt(i);let a;s.kind==="float"?((typeof s.value.bits!="bigint"||s.value.bits<0n||s.value.bits>18446744073709551615n)&&ne("expected exact u32 diagnostic span"),a=Qn(s.value)):s.kind==="unsigned"||s.kind==="signed"?a=Number(s.value):ne("expected exact u32 diagnostic span"),(!Number.isInteger(a)||a<0||a>4294967295)&&ne("expected exact u32 diagnostic span"),r.push(a),await t.checkpoint()}return{line:r[0],column:r[1],length:r[2]}}async function er(e,t){const n=await Ge(e,["tokens","keywords","keys"],t);return await t.charge(72),{tokens:await Je(n[0],t),keywords:await Je(n[1],t),keys:await Je(n[2],t)}}const Qe=["pluginId","appId","instanceId","module","bodyKey"];async function tr(e,t){await t.charge(80);const n={};if(!Me(e))return await t.checkpoint(),n;const r=await Ge(e,Qe,t);for(let i=0;i<Qe.length;i++){const s=r[i];Me(s)&&(n[Qe[i]]=await Ee(s,t))}return n}function nr(e){return e!=="info"&&e!=="warning"&&e!=="error"&&e!=="fatal"&&ne("unknown diagnostic severity"),e}async function Gi(e,t){return t.scopedStage(async()=>{const n=await Ge(e,["code","severity","span","message","expected","scope"],t);await t.charge(192);const r=await Ee(n[0],t),i=nr(await Ee(n[1],t)),s=await Zn(yt(n[2]),t),a=await Ee(n[3],t),o=Me(n[4])?await er(n[4],t):void 0,c={code:r,severity:i,span:s,message:a,scope:await tr(n[5],t)};return o!==void 0&&(c.expected=o),await t.checkpoint(),c})}function V(){return new N("invalidValue","native snapshot failure differs from its closed transport schema")}function Oe(e){if(e===null||typeof e!="object"||Array.isArray(e))throw V();return e}function m(e,t,n=e,r){return{key:e,name:n,codec:t}}function Y(e,t=r=>r,n=0){return{fieldCount:e.length,async encode(r,i){return i.scopedStage(async()=>{await i.beginStage(e.length);const s=Oe(r);await i.charge(64+e.length*64);const a=[];for(const o of e){const c=await o.codec.encode(o.read===void 0?s[o.key]:o.read(s),i),l=await gt(o.name,i);a.push({name:l,value:c}),await i.step()}return{kind:"object",members:a}})},async decode(r,i){return i.scopedStage(async()=>{if(await i.beginStage(e.length),r.kind!=="object"||r.members.length!==e.length)throw V();await i.charge(64+e.length*8);const s=new Array(e.length);for(const o of r.members){const c=e.findIndex(l=>l.name===o.name);if(c<0||s[c]!==void 0)throw V();s[c]=o.value,await i.step()}await i.charge(64+e.length*8+n);const a={};for(let o=0;o<e.length;o++){const c=e[o],l=s[o];if(c===void 0||l===void 0)throw V();const u=await c.codec.decode(l,i);u!==void 0&&(a[c.key]=u)}return await i.checkpoint(),t(a)})}}}const De={async encode(e,t){if(!(e instanceof N))throw V();return Xn(e,t)},async decode(e,t){return Yn(e,t)}},wt={async encode(e,t){return Jt(Oe(e),t)},async decode(e,t){return Qt(e,t)}},ce={async encode(e,t){if(await t.checkpoint(),typeof e!="number"||!Number.isSafeInteger(e)||e<0)throw V();return await t.charge(64),{kind:"unsigned",value:BigInt(e)}},async decode(e,t){if(await t.checkpoint(),e.kind!=="unsigned"||e.value<0n||e.value>BigInt(Number.MAX_SAFE_INTEGER))throw V();return Number(e.value)}},Zt={async encode(e,t){if(await t.checkpoint(),typeof e!="boolean")throw V();return await t.charge(64),{kind:"boolean",value:e}},async decode(e,t){if(await t.checkpoint(),e.kind!=="boolean")throw V();return e.value}};function j(e,t="null"){return{async encode(n,r){if(n===void 0&&t==="null")throw V();return n==null?(await r.checkpoint(),await r.charge(64),{kind:"null"}):e.encode(n,r)},async decode(n,r){return await r.checkpoint(),n.kind==="null"?t==="undefined"?void 0:null:e.decode(n,r)}}}function ge(e){return{async encode(t,n){if(await n.checkpoint(),t!==e)throw V();return await n.charge(64),{kind:"text",value:await gt(e,n)}},async decode(t,n){if(await n.checkpoint(),t.kind!=="text"||t.value!==e)throw V();return e}}}function en(e){return{encode:(t,n)=>e().encode(t,n),decode:(t,n)=>e().decode(t,n)}}function tn(e){const t=Math.max(...Object.values(e).map(n=>n.fieldCount??0));return{async encode(n,r){const i=Oe(n).type;if(typeof i!="string"||!Object.hasOwn(e,i))throw V();const s=e[i];if(s===void 0)throw V();return s.encode(n,r)},async decode(n,r){return(await r.scopedStage(async()=>{if(n.kind!=="object"||n.members.length>t)throw V();await r.beginStage(n.members.length);let s;for(const o of n.members){if(o.name==="type"){if(s!==void 0||o.value.kind!=="text")throw V();s=o.value.value}await r.step()}if(s===void 0||!Object.hasOwn(e,s))throw V();const a=e[s];if(a===void 0)throw V();return a})).decode(n,r)}}}const nn=Y(["bytes","ownedBytes","nextOwnedBytes","maximumBytes"].map(e=>m(e,ce))),de=j(De),Te=j(De,"undefined"),rr=[m("priorAdmittedBytes",j(ce)),m("requestedBytes",j(ce)),m("maximumBytes",j(ce)),m("admittedBytes",ce),m("actualCapacityBytes",j(ce))];function rn(e){const t=+(e.priorAdmittedBytes!==null)+ +(e.requestedBytes!==null)+ +(e.maximumBytes!==null);if(t!==0&&t!==3)throw V();return e}const jt=Y(rr,rn),ir={async encode(e,t){return jt.encode(rn(Oe(e)),t)},decode:(e,t)=>jt.decode(e,t)},sr=["primary","admission","forwardedAdmission","scopedAdmission","forwardedQuote","scopedQuote","forwardedPost","scopedPost","forwardedCancel","scopedCancel","receipt","extent"],or=Y([...sr.map(e=>m(e,de)),m("progress",ir)]),sn=Y([m("type",ge("decode")),m("request",j(nn)),m("admitted",Zt),...["primary","quoteRefusal","extentRefusal","settlementRefusal"].map(e=>m(e,de)),m("actual",j(ce))]),on=Y([m("type",ge("encode")),m("request",j(nn)),m("admitted",Zt),...["primary","forwardedQuote","scopedQuote","extentRefusal","forwardedRefusal","scopedRefusal"].map(e=>m(e,de)),m("actual",j(ce))]),ar=tn({encode:on,decode:sn}),cr=Y([...["primary","context","invariant","physicalInvariant","capacityInvariant","markerFailure","work","workOverrun","local","physical"].map(e=>m(e,de)),m("physicalReceipt",j(en(()=>bt))),m("allocation",j(on))]);function lr(e){const t=e,n=t.primary??t.workRefusal??t.receiptRefusal??t.allocationRefusal;return e.retainedProgress=t.progressOverride??t.child?.retainedProgress??n?.retainedProgress??{copiedItems:0,copiedBytes:0,retainedCapacityBytes:0,releasedBytes:0},e}const Ue=Y([...["primary","workRefusal","receiptRefusal","allocationRefusal"].map(e=>m(e,Te)),m("progressOverride",j(wt)),m("child",j(en(()=>Ue),"undefined"))],lr,64),an=[...["primary","quoteRefusal","allocationRefusal","workRefusal","workOverrun"].map(e=>m(e,Te)),m("allocationFailure",j(or,"undefined")),m("receiptRefusal",Te),m("receiptCompletion",Te),m("nativeAllocation",j(sn,"undefined")),m("retirementFailure",j(Ue,"undefined")),m("retainedProgress",wt,"progress")],bt=Y(an,e=>e,64),ur=Y([m("type",ge("receiving")),...an.map(e=>({...e,read:t=>Oe(t.value)[e.key]}))],e=>(delete e.type,{type:"receiving",value:e}),64),Ze=(e,t)=>Y([m("type",ge(e)),m("child",j(t)),m("producerRefusal",de),m("workRefusal",de),m("receiving",bt)]),dr=tn({value:Y([m("type",ge("value")),m("value",De)]),receiving:ur,retirement:Y([m("type",ge("retirement")),m("value",Ue)]),valueEffect:Ze("valueEffect",De),receivingEffect:Ze("receivingEffect",bt),retirementEffect:Ze("retirementEffect",Ue)});Y([m("cause",j(dr)),m("allocation",j(ar)),m("encodeEffect",j(cr)),...["receiptRefusal","contextRefusal","workRefusal","settlementRefusal"].map(e=>m(e,de)),m("progress",wt)],e=>new pt(e),64);function fr(e,t){if(e===null||typeof e!="object"||Array.isArray(e))throw new Error("IO contract value must be an object");const n=e;if(Object.keys(n).length!==t.length||t.some(r=>!Object.hasOwn(n,r)))throw new Error("IO contract fields do not match");return n}function Hi(e){return`${e.artifactKind}@${e.standard}/${e.subset}`}function Xi(e){const t=e.indexOf("@");if(t<0)throw new Error("dialect coordinate is missing '@'");const n=e.lastIndexOf("/");if(n<=t)throw new Error("dialect coordinate is missing '/'");const r={artifactKind:e.slice(0,t),standard:e.slice(t+1,n),subset:e.slice(n+1)};if(!r.artifactKind||!r.standard||!r.subset)throw new Error("dialect coordinate has an empty component");return r}function hr(e){if(e!=="Exact"&&e!=="Canonical"&&e!=="Semantic"&&e!=="Lossy")throw new Error("IO fidelity must be Exact, Canonical, Semantic, or Lossy");return e}function mr(e){const t=fr(e,["from","into","fidelity","sniffs"]);if(typeof t.sniffs!="boolean")throw new Error("IO entry sniffs must be a boolean");return{from:Pt(t.from),into:Pt(t.into),fidelity:hr(t.fidelity),sniffs:t.sniffs}}const pr=new TextEncoder;pr.encode("SQLite format 3\0");const gr=512,yr=4e6,wr=5,br=48,Yi="#808080",kr=new Set(["neutral","primary","secondary","tertiary","success","warning","danger","info"]),xr=new Set(["dot","cross","ring"]),Er=new Set(["viridis","inferno","coolwarm","grayscale"]),vr=new Set(["shape","face","edge","vertex"]);function G(e,t){if(e===null||typeof e!="object"||Array.isArray(e))return null;const n=e;for(const r of Object.keys(n))if(!t.includes(r))return null;return n}function pe(e){return typeof e=="number"&&Number.isFinite(e)}function Q(e,t){return!Array.isArray(e)||e.length!==t||!e.every(pe)?null:e}function Ne(e){return e[0]!==0||e[1]!==0||e[2]!==0}function me(e){const t=G(e,["en","de"]);return!t||typeof t.en!="string"||typeof t.de!="string"?null:t.en.trim()&&t.de.trim()?{en:t.en,de:t.de}:null}function ue(e,t){return e===void 0?t??null:typeof e=="string"&&kr.has(e)?e:null}function Ar(e){return e===void 0?{}:typeof e=="string"&&/^#[0-9a-fA-F]{6}$/.test(e)?{color:e}:null}function ke(e){return typeof e=="string"&&e.length>0?e:null}function Sr(e){if(e===null||typeof e!="object"||Array.isArray(e))return null;const t=e.kind,n=Ar(e.color);if(!n)return null;if(t==="dimension"){const r=G(e,["kind","id","from","to","offset","text","tone","color"]),[i,s,a,o,c,l]=r?[ke(r.id),Q(r.from,3),Q(r.to,3),Q(r.offset,3),me(r.text),ue(r.tone,"neutral")]:[];return!i||!s||!a||!o||!c||!l||s[0]===a[0]&&s[1]===a[1]&&s[2]===a[2]?null:{kind:t,id:i,from:s,to:a,offset:o,text:c,tone:l,...n}}if(t==="angle"){const r=G(e,["kind","id","vertex","directionA","directionB","radiusPx","text","tone","color"]);if(!r)return null;const i=r.radiusPx===void 0?br:r.radiusPx,[s,a,o,c,l,u]=[ke(r.id),Q(r.vertex,3),Q(r.directionA,3),Q(r.directionB,3),me(r.text),ue(r.tone,"neutral")];return!s||!a||!o||!c||!l||!u||!pe(i)||i<16||i>256?null:Ne(o)&&Ne(c)?{kind:t,id:s,vertex:a,directionA:o,directionB:c,radiusPx:i,text:l,tone:u,...n}:null}if(t==="marker"){const r=G(e,["kind","id","position","shape","axis","text","tone","color"]);if(!r)return null;const i=r.shape===void 0?"dot":r.shape,s=r.axis===void 0?void 0:Q(r.axis,3),[a,o,c,l]=[ke(r.id),Q(r.position,3),me(r.text),ue(r.tone,"neutral")];return!a||!o||!c||!l||typeof i!="string"||!xr.has(i)||s===null||s&&!Ne(s)?null:{kind:t,id:a,position:o,shape:i,...s?{axis:s}:{},text:c,tone:l,...n}}if(t==="leader"){const r=G(e,["kind","id","anchor","labelOffsetPx","text","tone","color"]);if(!r)return null;const[i,s,a,o,c]=[ke(r.id),Q(r.anchor,3),Q(r.labelOffsetPx,2),me(r.text),ue(r.tone,"neutral")];return i&&s&&a&&o&&c?{kind:t,id:i,anchor:s,labelOffsetPx:a,text:o,tone:c,...n}:null}return null}function Ji(e){const t=G(e,["title","items"]);if(!t||!Array.isArray(t.items)||t.items.length>gr)return null;const n=t.title===void 0?void 0:me(t.title);if(n===null)return null;const r=[],i=new Set;for(const s of t.items){const a=Sr(s);if(!a||i.has(a.id))return null;i.add(a.id),r.push(a)}return n?{title:n,items:r}:{items:r}}function Qi(e){const t=G(e,["meshId","domain","values","ramp","range","legend"]);if(!t)return null;const n=ke(t.meshId),{domain:r,ramp:i,values:s}=t;if(!n||r!=="vertex"&&r!=="face"||typeof i!="string"||!Er.has(i)||!Array.isArray(s)||s.length===0||s.length>yr)return null;for(const u of s)if(u!==null&&!pe(u))return null;const a=G(t.range,["min","max"]);if(!a||!pe(a.min)||!pe(a.max)||!(a.min<a.max))return null;const o=G(t.legend,["title","unit","ticks"]),c=o?me(o.title):null;if(!o||!c)return null;const l=o.ticks===void 0?wr:o.ticks;return typeof l!="number"||!Number.isInteger(l)||l<2||l>9||o.unit!==void 0&&(typeof o.unit!="string"||o.unit.length===0)?null:{meshId:n,domain:r,values:s,ramp:i,range:{min:a.min,max:a.max},legend:typeof o.unit=="string"?{title:c,unit:o.unit,ticks:l}:{title:c,ticks:l}}}function Rr(e){const t=G(e,["origin","normal","cap"]),n=t?Q(t.origin,3):null,r=t?Q(t.normal,3):null;if(!t||!n||!r||!Ne(r))return null;if(t.cap===void 0)return{origin:n,normal:r};const i=G(t.cap,["tone"]),s=i?ue(i.tone,"neutral"):null;return s?{origin:n,normal:r,cap:{tone:s}}:null}function Ir(e){const t=G(e,["hover","selected","widthPx"]);if(!t)return null;const n=t.hover===void 0?void 0:ue(t.hover),r=t.selected===void 0?void 0:ue(t.selected);if(n===null||r===null)return null;const i=t.widthPx;return i!==void 0&&(!pe(i)||i<1||i>8)?null:{...n?{hover:n}:{},...r?{selected:r}:{},...i===void 0?{}:{widthPx:i}}}function Zi(e){const t=G(e,["pickFilter","section","highlight"]);if(!t)return null;const n={};if(t.pickFilter!==void 0){if(typeof t.pickFilter!="string"||!vr.has(t.pickFilter))return null;n.pickFilter=t.pickFilter}if(t.section!==void 0){const r=Rr(t.section);if(!r)return null;n.section=r}if(t.highlight!==void 0){const r=G(t.highlight,["face","edge","vertex"]);if(!r)return null;const i={};for(const s of["face","edge","vertex"]){if(r[s]===void 0)continue;const a=Ir(r[s]);if(!a)return null;i[s]=a}n.highlight=i}return n}function es(e,t){return t.toLowerCase().split("-")[0]==="de"?e.de:e.en}const Or={viridis:["#440154","#3b528b","#21918c","#5ec962","#fde725"],inferno:["#000004","#57106e","#bc3754","#f98e09","#fcffa4"],coolwarm:["#3b4cc0","#8db0fe","#dddddd","#f4987a","#b40426"],grayscale:["#000000","#ffffff"]},$r=Object.fromEntries(Object.entries(Or).map(([e,t])=>[e,t.map(n=>[1,3,5].map(r=>Number.parseInt(n.slice(r,r+2),16)/255))]));function et(e){return Math.min(255,Math.max(0,Math.floor(e*255+.5)))}function cn(e,t){const n=$r[e],r=n.length-1,i=Math.min(Math.max(t,0),1)*r,s=Math.min(Math.floor(i),r-1),a=i-s,o=n[s],c=n[s+1];return[et(o[0]+(c[0]-o[0])*a),et(o[1]+(c[1]-o[1])*a),et(o[2]+(c[2]-o[2])*a)]}function Br(e){return`#${e.map(t=>t.toString(16).padStart(2,"0")).join("")}`}function Pr(e,t){return Br(cn(e,t))}function ln(e,t){return(t-e.range.min)/(e.range.max-e.range.min)}function ts(e){const t=new Uint8Array(e.values.length*3),n=[128,128,128];for(let r=0;r<e.values.length;r+=1){const i=e.values[r],s=i===null?n:cn(e.ramp,ln(e,i));t[r*3]=s[0],t[r*3+1]=s[1],t[r*3+2]=s[2]}return t}function ns(e){const{min:t,max:n}=e.range,r=e.legend.ticks;return Array.from({length:r},(i,s)=>{const a=t+s*(n-t)/(r-1);return{value:a,hex:Pr(e.ramp,ln(e,a))}})}function rs(e){return e===void 0?{mesh:!0,face:!0,edge:!0,vertex:!0}:{mesh:e==="shape",face:e==="face",edge:e==="edge",vertex:e==="vertex"}}function is(e){const t=Math.hypot(e.normal[0],e.normal[1],e.normal[2]),n=[e.normal[0]/t,e.normal[1]/t,e.normal[2]/t],r=n[0]*e.origin[0]+n[1]*e.origin[1]+n[2]*e.origin[2];return[-n[0],-n[1],-n[2],r]}const _r=[{id:"en",variant:"En",label:"English"},{id:"de",variant:"De",label:"Deutsch"}],Tr=[{id:"native",variant:"Native"},{id:"reuse",variant:"Reuse"}],un={locales:_r,terminologies:Tr},ss=un.locales.map(e=>e.id),Nr=un.terminologies.map(e=>e.id),os=e=>Nr.includes(e),jr=16,Cr=2,Lr=18,Mr={content:jr,pages:Cr,controls:Lr},as="framework.stageActionFormPage",cs=Object.freeze(Mr),st=(e,t,n=[])=>{if(!e||typeof e!="object"||![Object.prototype,null].includes(Object.getPrototypeOf(e)))return;const r=Reflect.ownKeys(e);if(r.length<t.length||r.length>t.length+n.length||r.some(s=>typeof s!="string"||!t.includes(s)&&!n.includes(s)))return;const i={};for(const s of r){const a=Object.getOwnPropertyDescriptor(e,s);if(!a||!a.enumerable||!("value"in a))return;Object.defineProperty(i,s,{value:a.value,enumerable:!0})}return t.every(s=>Object.hasOwn(i,s))?i:void 0},tt=e=>typeof e=="string"&&e.length<=20&&/^(0|[1-9][0-9]*)$/.test(e)&&(e.length<20||e<="18446744073709551615");function Dr(e){const t=st(e,["fieldOffset","diagnosticOffset"],["choice"]);if(!t||!tt(t.fieldOffset)||!tt(t.diagnosticOffset))return!1;if(!Object.hasOwn(t,"choice"))return!0;const n=st(t.choice,["path","offset"]);if(!n||!tt(n.offset)||!Array.isArray(n.path)||Object.getPrototypeOf(n.path)!==Array.prototype||n.path.length<1||n.path.length>64||Reflect.ownKeys(n.path).length!==n.path.length+1)return!1;for(let r=0;r<n.path.length;r++){const i=Object.getOwnPropertyDescriptor(n.path,String(r));if(!i||!i.enumerable||!("value"in i)||typeof i.value!="string"||!i.value||["__proto__","prototype","constructor"].includes(i.value))return!1}return!0}function ls(e,t,n){const r=st(n,["token","page"]);if(!r||!ot(e.token,t)||!ot(r.token,t))throw new Error("staging.stale");if(!Dr(r.page))throw new Error("staging.page");const i=r.page;return{fieldOffset:i.fieldOffset,diagnosticOffset:i.diagnosticOffset,...i.choice?{choice:{path:[...i.choice.path],offset:i.choice.offset}}:{}}}const us="framework.stagedFormStatus",ds="framework.stageActionForm",kt=new Set(["__proto__","prototype","constructor"]);function Ct(e){if(!e||typeof e!="object"||![Object.prototype,null].includes(Object.getPrototypeOf(e))||Reflect.ownKeys(e).length!==4)return!1;const t={};for(const r of["action","generation","revision","window"]){const i=Object.getOwnPropertyDescriptor(e,r);if(!i||!i.enumerable||!("value"in i)||typeof i.value!="string"||!i.value)return!1;t[r]=i.value}const n=t.generation;return/^(0|[1-9][0-9]{0,19})$/u.test(n)&&(n.length<20||n<="18446744073709551615")}function ot(e,t){return Ct(e)&&Ct(t)&&e.action===t.action&&e.generation===t.generation&&e.revision===t.revision&&e.window===t.window}function at(e,t,n){const[r,...i]=t;if(!r||kt.has(r))throw new Error("staging.path");if(!e||typeof e!="object")throw new Error("staging.parent");if(Array.isArray(e)){if(!/^(0|[1-9][0-9]*)$/u.test(r))throw new Error("staging.index");const a=Number(r);if(!Number.isSafeInteger(a)||a>=e.length)throw new Error("staging.index");const o=[...e];if(i.length)o[a]=at(e[a],i,n);else if(n.kind==="remove")o.splice(a,1);else if(n.kind==="append"){if(!Array.isArray(e[a]))throw new Error("staging.array");o[a]=[...e[a],structuredClone(n.value)]}else o[a]=structuredClone(n.value);return o}const s={...e};if(i.length)s[r]=at(e[r],i,n);else if(n.kind==="remove")delete s[r];else if(n.kind==="append"){const a=e[r];if(a!==void 0&&!Array.isArray(a))throw new Error("staging.array");s[r]=[...a??[],structuredClone(n.value)]}else s[r]=structuredClone(n.value);return s}function fs(e,t,n,r){if(!ot(t.token,n.token))throw new Error("staging.stale");if(n.edits.length<1||n.edits.length>8)throw new Error("staging.binding");if(n.layout==="preserve"&&(n.edits.length!==1||n.edits[0].source!=="text"))throw new Error("staging.layout");const i=n.edits.filter(o=>o.source!=="fixed");if(i.length>1||i.length===0&&r!==void 0)throw new Error("staging.input");const s=[];for(const o of n.edits){let c;if(o.source==="fixed")c=o.edit;else if(o.source==="text"){if(typeof r!="string")throw new Error("staging.input");c={kind:"set",path:o.path,value:r}}else{if(typeof r!="string"||o.options.length<1||o.options.length>32||o.options.some(u=>!u.key)||new Set(o.options.map(u=>u.key)).size!==o.options.length)throw new Error("staging.choice");const l=o.options.find(u=>u.key===r);if(!l)throw new Error("staging.choice");c={kind:o.kind,path:o.path,value:l.value}}if(c.path.length<1||c.path.length>64||c.path.some(l=>!l||kt.has(l)))throw new Error("staging.path");s.push(c)}let a=e;for(const o of s)a=at(a,o.path,o);return a}function hs(e,t){let n=e;for(const r of t){if(kt.has(r)||!n||typeof n!="object"||!Object.hasOwn(n,r))return;n=n[r]}return n}function Ur(e,t){const n=(e.actionSets??[]).filter(r=>r.appIds.includes(t.id));return n.length===0?t:{...t,actions:[...n.flatMap(r=>r.actions),...t.actions??[]]}}function Fr(e){const t=e.actionSets??[],n=new Set;for(const[r,i]of t.entries()){if(n.has(i.id))return`action set ${i.id} is declared twice`;if(n.add(i.id),i.appIds.length===0)return`action set ${i.id} has no member app`;const s=new Set;for(const a of i.actions){if(s.has(a.id))return`action set ${i.id} declares action ${a.id} twice`;s.add(a.id)}for(const a of i.appIds){const o=e.apps.find(u=>u.id===a);if(!o)return`action set ${i.id} names unknown app ${a}`;const c=(o.actions??[]).find(u=>s.has(u.id));if(c)return`app ${a} declares action ${c.id} that action set ${i.id} already provides`;const l=t.slice(0,r).find(u=>u.appIds.includes(a)&&u.actions.some(d=>s.has(d.id)));if(l)return`app ${a} receives an action from both action sets ${l.id} and ${i.id}`}}}function Vr(e){if((e.actionSets??[]).length===0)return e;const{actionSets:t,...n}=e;return{...n,apps:e.apps.map(r=>Ur(e,r))}}const zr="http://json-schema.org/draft-07/schema#",qr="https://semio.tech/framework/kernel/descriptor-text-policy/v1",Kr="object",Wr=!1,Gr=["version","maximumBytes","maximumCodeUnits"],Hr={version:{const:1},maximumBytes:{type:"integer",minimum:1,maximum:9007199254740991},maximumCodeUnits:{type:"integer",minimum:1,maximum:9007199254740991}},Xr={PluginDescriptorTextPolicy:{const:{version:1,maximumBytes:67108864,maximumCodeUnits:16777216}}},dn={$schema:zr,$id:qr,type:Kr,additionalProperties:Wr,required:Gr,properties:Hr,$defs:Xr};function X(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)?e:void 0}function Re(e,t){if(e===t)return!0;if(typeof e!="object"||e===null||typeof t!="object"||t===null||Array.isArray(e)!==Array.isArray(t))return!1;if(Array.isArray(e))return e.length===t.length&&e.every((s,a)=>Re(s,t[a]));const n=e,r=t,i=Object.keys(n);return i.length===Object.keys(r).length&&i.every(s=>Object.hasOwn(r,s)&&Re(n[s],r[s]))}function ct(e){return Array.isArray(e)?`[${e.map(ct).join(",")}]`:e!==null&&typeof e=="object"?`{${Object.keys(e).sort().map(t=>`${JSON.stringify(t)}:${ct(Reflect.get(e,t))}`).join(",")}}`:`${typeof e}:${JSON.stringify(e)}`}function Yr(e){const t=new Map;for(const n of e){const r=ct(n),i=t.get(r);if(i?.some(s=>Re(s,n)))return!0;i?i.push(n):t.set(r,[n])}return!1}function fn(e,t){return Array.isArray(e)?e.some(n=>fn(n,t)):e==="object"?X(t)!==void 0:e==="array"?Array.isArray(t):e==="string"?typeof t=="string":e==="integer"?typeof t=="number"&&Number.isInteger(t):e==="number"?typeof t=="number"&&Number.isFinite(t):e==="boolean"?typeof t=="boolean":e==="null"?t===null:!0}function Jr(e){let t=e.length;for(let n=0;n+1<e.length;n++){const r=e.charCodeAt(n);if(r>=55296&&r<=56319){const i=e.charCodeAt(n+1);i>=56320&&i<=57343&&(t--,n++)}}return t}function Lt(e){const t=e.split("#",1)[0],n=t.indexOf("?"),r=n<0?t:t.slice(0,n),i=n<0?void 0:t.slice(n+1),s=r.indexOf(":"),a=s>0&&/^[A-Za-z][A-Za-z0-9+.-]*$/.test(r.slice(0,s))?r.slice(0,s):void 0,o=a===void 0?r:r.slice(s+1);if(!o.startsWith("//"))return{scheme:a,path:o,query:i};const c=o.indexOf("/",2);return{scheme:a,authority:c<0?o.slice(2):o.slice(2,c),path:c<0?"":o.slice(c),query:i}}function _e(e){let t="";for(;e.length;)if(e.startsWith("../"))e=e.slice(3);else if(e.startsWith("./"))e=e.slice(2);else if(e.startsWith("/./"))e=e.slice(2);else if(e==="/.")e="/";else if(e.startsWith("/../")||e==="/..")e=e==="/.."?"/":e.slice(3),t=t.slice(0,Math.max(0,t.lastIndexOf("/")));else if(e==="."||e==="..")e="";else{const n=e.indexOf("/",e.startsWith("/")?1:0),r=n<0?e.length:n;t+=e.slice(0,r),e=e.slice(r)}return t}function je(e,t){const n=Lt(e),r=Lt(t??""),i=n.scheme??r.scheme,s=n.scheme!==void 0?n.authority:n.authority??r.authority;let a,o;if(n.scheme!==void 0||n.authority!==void 0)a=_e(n.path),o=n.query;else if(n.path==="")a=_e(r.path),o=n.query??r.query;else if(n.path.startsWith("/"))a=_e(n.path),o=n.query;else{const c=r.authority!==void 0&&r.path===""?"/":r.path.slice(0,r.path.lastIndexOf("/")+1);a=_e(c+n.path),o=n.query}return(i===void 0?"":i+":")+(s===void 0?"":"//"+s)+a+(o===void 0?"":"?"+o)}function Qr(e,t){const n=t.indexOf("#"),r=n<0?t:t.slice(0,n),i=decodeURIComponent(n<0?"":t.slice(n+1)),s=je(r,typeof X(e.root)?.$id=="string"?X(e.root).$id:void 0),a=X(e.root)?.$id,o=X(e.originalRoot)?.$id,c=r===""||typeof a=="string"&&je(a)===s?e.root:typeof o=="string"&&je(o)===s?e.originalRoot:e.documents.get(s);if(c===void 0||i!==""&&!i.startsWith("/"))return;let l=c;if(i!=="")for(const u of i.slice(1).split("/")){const d=u.replace(/~1/g,"/").replace(/~0/g,"~");l=Array.isArray(l)?/^(?:0|[1-9][0-9]*)$/.test(d)?l[Number(d)]:void 0:X(l)?.[d]}return l===void 0?void 0:{...e,root:c,target:l}}function Zr(e){const t=new Map;for(const n of e){const r=X(n)?.$id;if(typeof r!="string")throw Error("sibling schema document requires an id");const i=je(r);if(t.has(i))throw Error("duplicate sibling schema id "+i);t.set(i,n)}return t}function hn(e,t=new Map){if(typeof e!="object"||e===null)return e;const n=t.get(e);if(n!==void 0)return n;const r=Array.isArray(e)?new Array(e.length):Object.create(null);t.set(e,r);for(const i of Object.keys(e))Reflect.set(r,i,hn(Reflect.get(e,i),t));return r}const ei=new Map([[String.raw`^(?!/)(?!.*(?:^|/)\.\.(?:/|$))(?!.*\\)(?!.*\u0000).+$`,String.raw`^(?=[^\n\r\u2028\u2029])(?!/)(?:(?!\.\.(?:/|$))[^/\\\u0000\n\r\u2028\u2029]*(?:/|$))+$`]]);function ti(e){return new RegExp(ei.get(e)??e,"u")}function ni(e,t=e,n=[]){const r=hn({schema:e,root:t,documents:n});return ri(r.schema,{root:r.root,originalRoot:r.root,documents:Zr(r.documents)})}function ri(e,t){const n=new Map,r=(s,a)=>{const o=X(s);if(!o){if(s===!0)return()=>[];if(s===!1)return(f,h)=>[`${h} is refused by its false schema`];throw new Error("Schema object or boolean required")}let c=n.get(a.root);c||(c=new Map,n.set(a.root,c));const l=c.get(o);if(l)return l;let u;const d=(f,h)=>u(f,h);c.set(o,d);const R=typeof o.$ref=="string"?a.references?a.references.has(o)?{...a,target:a.references.get(o)}:void 0:Qr(a,o.$ref):void 0;if(typeof o.$ref=="string"&&!R)throw new Error("Unresolvable schema reference "+o.$ref);const p=R?r(R.target,R):void 0,x=Array.isArray(o.allOf)?o.allOf.map(f=>r(f,a)):[],C=Array.isArray(o.anyOf)?o.anyOf.map(f=>r(f,a)):void 0,H=Array.isArray(o.oneOf)?o.oneOf.map(f=>r(f,a)):void 0,J="not"in o?r(o.not,a):void 0,L="if"in o?r(o.if,a):void 0,S="then"in o?r(o.then,a):void 0,B="else"in o?r(o.else,a):void 0,b=Array.isArray(o.enum)?o.enum:void 0,k=typeof o.pattern=="string"?ti(o.pattern):void 0,w=typeof o.minLength=="number"?o.minLength:void 0,E=typeof o.maxLength=="number"?o.maxLength:void 0,v=Array.isArray(o.items)?o.items.map(f=>r(f,a)):void 0,F=v===void 0&&"items"in o?r(o.items,a):void 0,M=v!==void 0&&"additionalItems"in o?r(o.additionalItems,a):void 0,D="contains"in o?r(o.contains,a):void 0,z=Array.isArray(o.required)?o.required.filter(f=>typeof f=="string"):[],I=Object.entries(X(o.dependencies)??{}).map(([f,h])=>[f,Array.isArray(h)?h.filter(g=>typeof g=="string"):r(h,a)]),A=X(o.properties)??{},P=Object.entries(A).map(([f,h])=>[f,r(h,a)]),O=Object.entries(X(o.patternProperties)??{}).map(([f,h])=>[new RegExp(f,"u"),r(h,a)]),T="propertyNames"in o?r(o.propertyNames,a):void 0,$=X(o.additionalProperties)?r(o.additionalProperties,a):void 0;return u=(f,h)=>{const g=[];p&&g.push(...p(f,h)),"const"in o&&!Re(f,o.const)&&g.push(`${h} must equal its const`),b&&!b.some(y=>Re(f,y))&&g.push(`${h} must be an allowed enum value`);for(const y of x)g.push(...y(f,h));if(C&&!C.some(y=>y(f,h).length===0)&&g.push(`${h} must match one anyOf branch`),H){const y=H.map(_=>_(f,h)),Z=y.filter(_=>_.length===0).length;Z!==1&&g.push(`${h} must match exactly one oneOf branch (${Z} matched${Z?"":"; first error per branch: "+y.map((_,re)=>`#${re} ${_[0]}`).join(" | ")})`)}if(J&&J(f,h).length===0&&g.push(`${h} must not match its not schema`),L){const y=L(f,h).length===0?S:B;y&&g.push(...y(f,h))}if(!fn(o.type,f))return g.push(`${h} must be ${String(o.type)}`),g;if(typeof f=="string"){if(w!==void 0||E!==void 0){const y=Jr(f);w!==void 0&&y<w&&g.push(`${h} must contain at least ${w} character(s)`),E!==void 0&&y>E&&g.push(`${h} must contain at most ${E} character(s)`)}k&&!k.test(f)&&g.push(`${h} must match ${o.pattern}`)}if(typeof f=="number"&&typeof o.minimum=="number"&&f<o.minimum&&g.push(`${h} must be at least ${o.minimum}`),typeof f=="number"&&typeof o.maximum=="number"&&f>o.maximum&&g.push(`${h} must be at most ${o.maximum}`),typeof f=="number"&&typeof o.exclusiveMinimum=="number"&&f<=o.exclusiveMinimum&&g.push(`${h} must be greater than ${o.exclusiveMinimum}`),typeof f=="number"&&typeof o.exclusiveMaximum=="number"&&f>=o.exclusiveMaximum&&g.push(`${h} must be less than ${o.exclusiveMaximum}`),Array.isArray(f)){if(typeof o.minItems=="number"&&f.length<o.minItems&&g.push(`${h} must contain at least ${o.minItems} item(s)`),typeof o.maxItems=="number"&&f.length>o.maxItems&&g.push(`${h} must contain at most ${o.maxItems} item(s)`),o.uniqueItems===!0&&Yr(f)&&g.push(`${h} items must be unique`),v)for(let y=0;y<f.length;y++){const Z=v[y]??M;Z&&g.push(...Z(f[y],`${h}/${y}`))}else if(F)for(let y=0;y<f.length;y++)g.push(...F(f[y],`${h}/${y}`));D&&!f.some((y,Z)=>D(y,`${h}/${Z}`).length===0)&&g.push(`${h} must contain a matching item`)}const K=X(f);if(K){const y=Object.keys(K),Z=y.length;typeof o.minProperties=="number"&&Z<o.minProperties&&g.push(`${h} must contain at least ${o.minProperties} property(s)`),typeof o.maxProperties=="number"&&Z>o.maxProperties&&g.push(`${h} must contain at most ${o.maxProperties} property(s)`);for(const _ of z)Object.hasOwn(K,_)||g.push(`${h}/${_} is required`);for(const[_,re]of I)if(Object.hasOwn(K,_))if(typeof re=="function")g.push(...re(f,h));else for(const Be of re)Object.hasOwn(K,Be)||g.push(`${h}/${Be} is required by ${_}`);for(const[_,re]of P)Object.hasOwn(K,_)&&g.push(...re(K[_],`${h}/${_}`));for(const _ of y){T&&g.push(...T(_,`${h}/${_} (name)`));let re=!1;for(const[Be,In]of O)Be.test(_)&&(re=!0,g.push(...In(K[_],`${h}/${_}`)));Object.hasOwn(A,_)||re||(o.additionalProperties===!1?g.push(`${h}/${_} is not allowed`):$&&g.push(...$(K[_],`${h}/${_}`)))}}return g},d},i=r(e,t);return Object.freeze({validate:s=>i(s,"")})}function ii(e,t,n=e,r=[]){return ni(e,n,r).validate(t)}const mn=Object.freeze(dn.$defs.PluginDescriptorTextPolicy.const);class Ce extends RangeError{constructor(t){super(`descriptor text exceeds its ${t} bound`),this.name="DescriptorTextLimitError"}}async function pn(e,t){t?.throwIfAborted();const n=e();if(!t){await n;return}let r;const i=new Promise((a,o)=>{r=o}),s=()=>{r(t.reason)};t.addEventListener("abort",s,{once:!0});try{t.aborted&&s(),await Promise.race([n,i]),t.throwIfAborted()}catch(a){throw t.throwIfAborted(),a}finally{t.removeEventListener("abort",s)}}async function si(e,t,n,r){if(r?.throwIfAborted(),ii(dn,n).length)throw Error("Invalid descriptor text policy");const{maximumBytes:i,maximumCodeUnits:s}=n;if(!e.body)return"";const a=e.body.getReader(),o=new TextDecoder;let c="",l=0;const u=()=>{a.cancel(r?.reason).catch(()=>{})};r?.addEventListener("abort",u,{once:!0});try{for(r?.throwIfAborted();;){const{done:R,value:p}=await a.read();if(r?.throwIfAborted(),R)break;if(l+=p.byteLength,l>i)throw new Ce("byte");const x=o.decode(p,{stream:!0});if(x.length>s-c.length)throw new Ce("code-unit");c+=x,await pn(t,r),r?.throwIfAborted()}const d=o.decode();if(d.length>s-c.length)throw new Ce("code-unit");return c+d}catch(d){throw await a.cancel(d).catch(()=>{}),r?.throwIfAborted(),d}finally{r?.removeEventListener("abort",u),a.releaseLock()}}const oi="🧰️framework/🔨️modules/📚️compiler/🌍️world/🔤️fonts",ai=["🧮️LibertinusMath-Regular.otf","📖️LibertinusSerif-Regular.otf","🖋️LibertinusSerif-Italic.otf","⌨️LibertinusMono-Regular.otf","🔤️NotoColorEmoji-subset.ttf"],xt=[{id:"compiler-fonts",route:"/r/326d694eab36/renderer-modules/compiler-fonts",directory:oi,files:ai},{id:"canvas-fonts",route:"/r/326d694eab36/renderer-modules/canvas-fonts",directory:"🧰️framework/🔨️modules/🖼️canvas/🖼️assets",files:["🔤️MapLabelSans.ttf"]},{id:"icon-pack",route:"/r/326d694eab36/renderer-modules/icon-pack",directory:"🧰️framework/🔨️modules/🖼️assets/🔣️icons/🤖️generated/🔤️shortcodes",files:["🔣️.json"]},{id:"emoji-fallback",route:"/r/326d694eab36/renderer-modules/emoji-fallback",directory:"🧰️framework/🔨️modules/🖼️assets/🔤️fonts/😀️noto-emoji/🌐️complete/📖️regular",files:["🔤️outline.ttf"],optional:!0}],ci=xt.filter(({optional:e})=>!e).flatMap(({id:e,route:t,files:n})=>n.map(r=>({channel:e,route:t,file:r})));async function li(e,t,n){const r=e.semioSetRuntimeAssets;if(!r)return!1;const i=async(x,C)=>{const H=new URL(`${x}/${encodeURIComponent(C)}`,t).href,J=await n(H);if(!J.ok)throw new Error(`runtime-assets: ${J.status} for ${H}`);return new Uint8Array(await J.arrayBuffer())},s=e.semioSetEmojiOutlineFace,a=s?Promise.all(xt.filter(({optional:x})=>x).flatMap(({route:x,files:C})=>C.map(H=>i(x,H)))).catch(x=>(console.error(`[runtime-assets] icons beyond the colour emoji face show placeholders: ${x instanceof Error?x.message:String(x)}`),[])):Promise.resolve([]),[o,c,l,u,d,R,p]=await Promise.all(ci.map(({route:x,file:C})=>i(x,C)));r(o,c,l,u,d,R,p);for(const x of await a)s(x);return!0}async function ms(e){try{await li(e,globalThis.location.href,t=>fetch(t))}catch(t){console.error(`[runtime-assets] icons and labels will not render: ${t instanceof Error?t.message:String(t)}`)}}const ui="/r/326d694eab36/renderer-modules/package-assets",di=["🧰️framework/🔨️modules/🖼️assets/🔤️fonts",...xt.map(({directory:e})=>e)];function fi(e,t){const n=e.split("/");if(!n.some(r=>r===""||r==="."||r==="..")&&di.some(r=>e.startsWith(r+"/")))return new URL(Kt(`${ui}/${n.map(encodeURIComponent).join("/")}`),t).href}async function hi(e){const t=new Uint8Array(await crypto.subtle.digest("SHA-256",e));return Array.from(t,n=>n.toString(16).padStart(2,"0")).join("")}async function ps(e,t,n,r=hi){const i=[];for(const s of e){const a=fi(s.name,t);if(a===void 0)continue;const o=await n(a);if(!o.ok)throw new Error(`package-assets: ${o.status} for ${s.name}`);const c=await o.arrayBuffer();if(c.byteLength!==s.sizeBytes)throw new Error(`package-assets: ${s.name} has ${c.byteLength} bytes, its declaration says ${s.sizeBytes}`);const l=await r(c);if(l!==s.sha256)throw new Error(`package-assets: ${s.name} hashes to ${l}, its declaration says ${s.sha256}`);i.push([s.name,c])}return i}function mi(e){const t=e.assets;if(t===void 0)return[];if(!Array.isArray(t))throw new Error("package-assets: descriptor assets is not a list");return t.map(n=>{const r=n;if(typeof r.name!="string"||r.name.length===0||typeof r.sizeBytes!="number"||!Number.isSafeInteger(r.sizeBytes)||r.sizeBytes<0||typeof r.sha256!="string"||!/^[0-9a-f]{64}$/u.test(r.sha256))throw new Error("package-assets: malformed asset declaration");return{name:r.name,sizeBytes:r.sizeBytes,sha256:r.sha256}})}class se extends Error{code;constructor(t,n){super(`${t}: ${n}`),this.code=t,this.name="PackageComponentError"}}const Mt=/^[a-z0-9_-]{1,128}$/u,Dt=64;function pi(e,t){const n=e.components;if(n===void 0)return null;if(!Array.isArray(n)||n.length===0||n.length>Dt)throw new se("package-components.shape",`components must list 1 to ${Dt} declarations`);const r=new Set(t),i=new Map,s=[];for(const o of n){if(o===null||typeof o!="object"||Array.isArray(o)||Object.keys(o).sort().join(",")!=="apps,id")throw new se("package-components.shape","a component declaration has exactly id and apps");const{id:c,apps:l}=o;if(typeof c!="string"||!Mt.test(c))throw new se("package-components.id",`component id ${JSON.stringify(c)} must match ${Mt.source}`);if(s.some(u=>u.id===c))throw new se("package-components.duplicate",`component ${c} is declared twice`);if(!Array.isArray(l)||l.length===0||l.some(u=>typeof u!="string"))throw new se("package-components.apps",`component ${c} must serve at least one app id`);for(const u of l){if(!r.has(u))throw new se("package-components.unknown-app",`component ${c} serves ${u}, which the app roster does not declare`);const d=i.get(u);if(d!==void 0)throw new se("package-components.shared-app",`app ${u} belongs to both ${d} and ${c}`);i.set(u,c)}s.push(Object.freeze({id:c,apps:Object.freeze([...l])}))}const a=t.find(o=>!i.has(o));if(a!==void 0)throw new se("package-components.unowned-app",`app ${a} belongs to no component`);return Object.freeze({declarations:Object.freeze(s),byApp:i})}function gs(e,t){if(e===null)return null;if(t===null)return e.declarations[0].id;const n=e.byApp.get(t);if(n===void 0)throw new se("package-components.unknown-app",`no component serves app ${t}`);return n}class gi extends Error{fault;constructor(t){super(t.message),this.name="SemioFaultError",this.fault=t}}mn.maximumCodeUnits;function $e(e,t,n){return new gi({origin:"framework",code:t,severity:"error",message:`${t}: ${n}`,scope:{pluginId:e},retryable:!0})}async function ys(e,t,n,r=()=>{}){const{descriptor:i,manifest:s}=await xi(e,t,n,r);let a;try{a=mi(i)}catch{throw $e(e,"plugin.descriptor-invalid","malformed package asset declaration")}a.length>0&&wn.set(s,a);const o=wi(e,i,s);o!==null&&bn.set(s,o);const c=bi(e,i);return c!==null&&yn.set(s,c),gn.set(s,yi(e,i)),s}function yi(e,t){const n=t.contributions?.ioEntries;if(n===void 0)return[];try{if(!Array.isArray(n))throw new Error("IO entries must be an array");return n.map(mr)}catch(r){throw $e(e,"plugin.descriptor-invalid",`malformed io entry declaration: ${r instanceof Error?r.message:String(r)}`)}}const gn=new WeakMap;function ws(e){return gn.get(e)??[]}function wi(e,t,n){try{return pi(t,n.apps.map(r=>r.id))}catch(r){throw $e(e,"plugin.descriptor-invalid",r instanceof se?r.message:"malformed package component declaration")}}function bi(e,t){const n=t.quotas,r=[n?.memoryBytes,n?.minimumMemoryBytes];if(r.every(i=>i===void 0))return null;if(r.some(i=>i!==void 0&&!(Number.isSafeInteger(i)&&i>0)))throw $e(e,"plugin.descriptor-invalid","malformed memory quota");return{wantedBytes:r[0]??null,minimumBytes:r[1]??null}}const yn=new WeakMap;function bs(e){return yn.get(e)}const wn=new WeakMap,bn=new WeakMap;function ks(e){return bn.get(e)}function xs(e){return wn.get(e)??[]}function ki(e){const t=e.split(/[?#]/u)[0];return t.slice(0,t.lastIndexOf("/")+1)+"🔣️.json"}async function xi(e,t,n,r){n?.throwIfAborted();const i=ki(t),s=(o,c)=>$e(e,o,c),a=await fetch(i,n?{signal:n}:void 0);try{if(await pn(r,n),n?.throwIfAborted(),!a.ok)throw s("plugin.descriptor-unavailable",`${i} (HTTP ${a.status})`);if(a.headers?.get?.("content-type")?.toLowerCase().includes("text/html"))throw s("plugin.descriptor-invalid",`${i} returned HTML`);let o;try{o=await si(a,r,mn,n)}catch(d){throw n?.throwIfAborted(),d instanceof Ce?s("plugin.descriptor-oversized",`${i} exceeds its response limit`):d}n?.throwIfAborted();let c;try{c=JSON.parse(o)}catch{throw n?.throwIfAborted(),s("plugin.descriptor-invalid",`${i} is not JSON`)}n?.throwIfAborted();const l=c&&typeof c=="object"&&"manifest"in c?c.manifest:void 0;if(!l||typeof l!="object"||!("pluginId"in l)||typeof l.pluginId!="string")throw s("plugin.descriptor-invalid","missing manifest owner");if(l.pluginId!==e)throw s("plugin.descriptor-identity-mismatch",`expected ${e}, received ${l.pluginId}`);if(!("apps"in l)||!Array.isArray(l.apps))throw s("plugin.descriptor-invalid","missing app roster");if(l.apps.some(d=>typeof d?.id!="string"||!d.id.length))throw s("plugin.descriptor-invalid","missing app identity");if("examples"in l&&Array.isArray(l.examples)){for(const d of l.examples)if(!d?.dialect)throw s("plugin.descriptor-invalid",`example ${String(d?.id??"?")} misses its dialect`)}const u=Fr(l);if(u!==void 0)throw s("plugin.descriptor-invalid",u);return{descriptor:c,manifest:Vr(l)}}catch(o){throw await a.body?.cancel(o).catch(()=>{}),n?.throwIfAborted(),o}}function kn(e){return(e.dependencies??[]).filter(t=>t.activation!=="on-demand")}function Ei(e){return(e.activationEvents??[]).length>0}function Es(e,t,n=!1){if(n||!t?.length)return e;const r=new Set(typeof t=="string"?[t]:t),i=new Map(e.map(u=>[u.pluginId,u])),s=e.filter(u=>r.has(u.pluginId)),a=new Set(s.flatMap(u=>u.consumes??[])),o=e.filter(u=>!r.has(u.pluginId)&&!Ei(u)&&(u.contributes??[]).some(d=>a.has(d))),c=new Map,l=[...s,...o];for(const u of l)c.set(u.pluginId,u);for(let u=0;u<l.length;u++){const d=l[u];for(const R of kn(d)){if(c.has(R.pluginId))continue;const p=i.get(R.pluginId);p&&(c.set(R.pluginId,p),l.push(p))}}return[...c.values()]}function vs(e,t){const n=new Set(t.map(s=>s.pluginId)),r=new Set(t.flatMap(s=>s.consumes??[])),i=new Set(t.flatMap(s=>(s.dependencies??[]).filter(a=>a.activation==="on-demand").map(a=>a.pluginId)));return e.filter(s=>!n.has(s.pluginId)&&(i.has(s.pluginId)||(s.contributes??[]).some(a=>r.has(a))))}function As(e,t,n){const r=new Map(e.map(o=>[o.pluginId,o])),i=[],s=new Set,a=o=>{if(t.has(o)||i.some(l=>l.pluginId===o))return!0;const c=r.get(o);if(!c||s.has(o))return!1;s.add(o);for(const l of kn(c))if(!a(l.pluginId))return!1;return s.delete(o),i.push(c),!0};return a(n)?i:void 0}function Ss(e){return e?.map(t=>({pluginId:t}))}function vi(e,t){Si.get(Ai(e))?.(e,t)}globalThis.__semioMainThreadPluginBackboneOutbound=vi;function Ai(e){return e.startsWith("actor://")?e.slice(8):e}const Si=new Map;new TextEncoder;new TextDecoder("utf-8",{fatal:!0});const Ut=64*1024*1024;function Et(e,t){let n=t;for(;;){const r=n&127;if(n=Math.floor(n/128),n===0){e.push(r);return}e.push(r|128)}}function vt(e,t){let n=0,r=1;for(let i=0;i<10;i++){const s=e[t[0]];if(s===void 0)throw new Error("wire frame varint: truncated");if(t[0]+=1,n+=(s&127)*r,(s&128)===0)return n;r*=128}throw new Error("wire frame varint: overlong varint (exceeds 10 bytes)")}function Rs(e,t){if(t<0n||t>0xffffffffffffffffn)throw new Error("wire frame varint: u64 range");let n=t;for(;;){const r=Number(n&0x7fn);if(n>>=7n,n===0n){e.push(r);return}e.push(r|128)}}function Is(e,t){let n=0n;for(let r=0;r<10;r++){const i=e[t[0]];if(i===void 0)throw new Error("wire frame varint: truncated");if(t[0]+=1,n|=BigInt(i&127)<<BigInt(7*r),(i&128)===0){if(n>0xffffffffffffffffn)throw new Error("wire frame varint: u64 range");return n}}throw new Error("wire frame varint: overlong varint (exceeds 10 bytes)")}function Os(e,t){const n=new TextEncoder().encode(t);Et(e,n.length);for(const r of n)e.push(r)}function $s(e,t){const n=vt(e,t),r=e.subarray(t[0],t[0]+n);if(r.length!==n)throw new Error("wire str: truncated");return t[0]+=n,new TextDecoder().decode(r)}function Ri(e,t){Et(e,t.length);for(const n of t)e.push(n)}function Ii(e,t){const n=vt(e,t),r=e.subarray(t[0],t[0]+n);if(r.length!==n)throw new Error("wire bytes: truncated");return t[0]+=n,Array.from(r)}function Bs(e,t){e.push(t?1:0)}function Ps(e,t){const n=e[t[0]];if(n===void 0)throw new Error("wire bool: truncated");return t[0]+=1,n!==0}function _s(e,t){const n=new ArrayBuffer(8);new DataView(n).setFloat64(0,t,!0);for(const r of new Uint8Array(n))e.push(r)}function Ts(e,t){const n=e.subarray(t[0],t[0]+8);if(n.length!==8)throw new Error("wire f64: truncated");return t[0]+=8,new DataView(n.buffer,n.byteOffset,8).getFloat64(0,!0)}function Ns(e,t){Et(e,t.length);for(const n of t)Ri(e,n)}function js(e,t){const n=vt(e,t),r=[];for(let i=0;i<n;i++)r.push(Ii(e,t));return r}function Oi(e,t){return{byte:e,bytes:t,varint:r=>{if(typeof r=="number"){let i=r;for(;i>127;i=Math.floor(i/128))e(i%128|128);e(i)}else{let i=r;for(;i>0x7fn;i>>=7n)e(Number(i&0x7fn)|128);e(Number(i))}}}}function $i(e,t){let n=0,r=!0;return e(Oi(s=>{r&&=t[n++]===s},s=>{for(let a=0;r&&a<s.length;a++)t[n+a]!==s[a]&&(r=!1);n+=s.length})),r&&n===t.length}const Bi=65536,Pi=2048,_i=2**30,xn=8192,Ti=/^[0-9a-f]{64}$/,En=e=>Number.isSafeInteger(e)&&e>=1&&e<=_i,ve=e=>"byteSize"in e,Ft=(e,t)=>e.root!==t.root?e.root<t.root?-1:1:ve(e)?ve(t)?e.byteSize-t.byteSize:1:ve(t)?-1:e.width!==t.width?e.width-t.width:e.height-t.height;function Ni(e){const t=[...e].sort(Ft).filter((n,r,i)=>r===0||Ft(i[r-1],n)!==0);return t.length===0?null:t.map(n=>ve(n)?`${n.root}:${n.byteSize}b`:`${n.root}:${n.width}x${n.height}`).join(",")}const ji=/^([0-9a-f]{64}):(?:([1-9][0-9]{0,9})b|([1-9][0-9]{0,9})x([1-9][0-9]{0,9}))$/;function vn(e){if(e.length>xn)return null;const t=[];for(const n of e.split(",")){const r=ji.exec(n);if(r===null)return null;const[,i,s,a,o]=r;if(s!==void 0){if(!En(Number(s)))return null;t.push({root:i,byteSize:Number(s)})}else{if(Number(a)>4294967295||Number(o)>4294967295)return null;t.push({root:i,width:Number(a),height:Number(o)})}}return Ni(t)===e?t:null}const Vt="semio-blob:";function Cs(e){if(!e.startsWith(Vt))return null;const t=vn(e.slice(Vt.length)),[n]=t??[];return t?.length===1&&ve(n)?n:null}const lt=e=>Bi*Pi**e,An=(e,t,n)=>t===0?{hash:e,kind:"chunk",bytes:n}:{hash:e,kind:"node",level:t,byteSize:n};function Ci(e){if(!Ti.test(e.root)||!En(e.byteSize))return null;let t=0;for(;lt(t)<e.byteSize;)t+=1;return An(e.root,t,e.byteSize)}const Li=e=>Array.from(e,t=>t.toString(16).padStart(2,"0")).join("");function Mi(e,t){const n=e.kind==="chunk"?e.bytes:Math.ceil(e.byteSize/lt(e.level-1))*32;if(t.length!==n||Vn(t)!==e.hash)return null;if(e.kind==="chunk")return[];const r=lt(e.level-1);return Array.from({length:t.length/32},(i,s)=>An(Li(t.subarray(s*32,s*32+32)),e.level-1,Math.min(r,e.byteSize-s*r)))}const zt=8,nt=(e,t)=>Object.assign(new Error(`${e}: ${t}`),{code:e});async function Ls(e,t,n={}){const r=Ci(e);if(r===null)throw nt("blob.reference-invalid",e.root);const i=new Uint8Array(e.byteSize),s=async c=>{n.signal?.throwIfAborted();const l=await t(c.hash);if(l===void 0)throw nt("blob.missing",c.hash);const u=Mi(c,l);if(u===null)throw nt("blob.hash-mismatch",c.hash);return{bytes:l,children:u}};let a=0;const o=async c=>{for(let l=0;l<c.length;l+=zt){const u=c.slice(l,l+zt);for(const d of await Promise.all(u.map(s)))d.children.length>0?await o(d.children):(i.set(d.bytes,a),a+=d.bytes.length,n.progress?.(a,e.byteSize))}};return await o([r]),n.signal?.throwIfAborted(),i}const oe=8192,Fe=256,Ae={maximumBytes:Ut,maximumEnvelopes:oe,maximumDependenciesPerEnvelope:oe,maximumTotalDependencies:oe,maximumTargetSegmentsPerEnvelope:oe,maximumTotalTargetSegments:oe,maximumIdentifierBytes:Fe,maximumSchemaBytes:Fe,maximumPayloadBytes:Ut},Di=262144;class U extends Error{outcome;reason;constructor(t,n){super(`document backbone batch: ${n}`),this.name="DocumentBackboneBatchError",this.outcome=t,this.reason=n}}const Ui=0xffffffffffffffffn;function ae(e,t,n){if(!Number.isSafeInteger(t)||t<0||t>n)throw new Error(`document backbone batch: invalid ${e}`);return t}function Fi(e,t){return{maximumBytes:ae("maximumBytes",e.maximumBytes,t.maximumBytes),maximumEnvelopes:ae("maximumEnvelopes",e.maximumEnvelopes,oe),maximumDependenciesPerEnvelope:ae("maximumDependenciesPerEnvelope",e.maximumDependenciesPerEnvelope,oe),maximumTotalDependencies:ae("maximumTotalDependencies",e.maximumTotalDependencies,oe),maximumTargetSegmentsPerEnvelope:ae("maximumTargetSegmentsPerEnvelope",e.maximumTargetSegmentsPerEnvelope,oe),maximumTotalTargetSegments:ae("maximumTotalTargetSegments",e.maximumTotalTargetSegments,oe),maximumIdentifierBytes:ae("maximumIdentifierBytes",e.maximumIdentifierBytes,Fe),maximumSchemaBytes:ae("maximumSchemaBytes",e.maximumSchemaBytes,Fe),maximumPayloadBytes:ae("maximumPayloadBytes",e.maximumPayloadBytes,t.maximumPayloadBytes)}}function Vi(e,t){const n=new TextEncoder,r=a=>{if(a<0n||a>Ui)throw new Error("document backbone batch: invalid u64");t.varint(a)},i=a=>{t.varint(a.length),t.bytes(a)},s=a=>i(n.encode(a));t.varint(e.length);for(const a of e){s(a.mutation_id),s(a.document_id),s(a.actor),t.varint(a.dependencies.length);for(const o of a.dependencies)s(o);a.observed===null?t.varint(0):(t.varint(1),s(a.observed)),t.varint(a.target.length);for(const o of a.target)s(o);s(a.diff.schema),i(a.diff.payload),s(a.inverse.schema),i(a.inverse.payload),r(a.timestamp.actor),r(a.timestamp.physical_ms),r(a.timestamp.logical),r((a.transaction===null?0n:1n)|(a.verb===null?0n:2n)|(a.line===null?0n:4n)|(a.references===void 0?0n:8n)),a.transaction!==null&&(s(a.transaction.id),s(a.transaction.tool)),a.verb!==null&&s(a.verb),a.line!==null&&s(a.line),a.references!==void 0&&s(a.references)}}function zi(e,t,n,r,i=Ae,s=Di){const a=Fi(n,i);if(!(e instanceof Uint8Array))throw new U("malformed","byte-array");if(!Number.isSafeInteger(t)||t<0||t>e.length)throw new U("malformed","position");if(e.length-t>a.maximumBytes)throw new U("limit","batch-bytes");const o=Math.min(e.length,t+a.maximumBytes),c=[t],l=()=>{const S=c[0];let B=0n;for(let b=0;b<10;b++){if(c[0]>=o&&o<e.length)throw new U("limit","batch-bytes");const k=e[c[0]];if(k===void 0)throw new U("malformed","truncated");c[0]+=1;const w=BigInt(k&127);if(b===9&&((k&128)!==0||w>1n))throw new U("malformed","u64-overflow");if(B|=w<<BigInt(b*7),(k&128)===0){if(c[0]-S>1&&w===0n)throw new U("malformed","nonminimal-varint");return B}}throw new U("malformed","u64-overflow")},u=(S,B)=>{const b=l();if(b>BigInt(S))throw new U("limit",B);return Number(b)},d=(S,B)=>{const b=u(S,B);if(b>o-c[0])throw o<e.length?new U("limit","batch-bytes"):new U("malformed","truncated");const k=e.slice(c[0],c[0]+b);return c[0]+=b,k},R=new TextDecoder("utf-8",{fatal:!0}),p=(S,B)=>{try{return R.decode(d(S,B))}catch(b){throw b instanceof U?b:new U("malformed","utf8")}},x=u(a.maximumEnvelopes,"envelopes"),C=[];let H=0,J=0,L=0;for(let S=0;S<x;S++){const B=p(a.maximumIdentifierBytes,"identifier-bytes"),b=p(a.maximumIdentifierBytes,"identifier-bytes"),k=p(a.maximumIdentifierBytes,"identifier-bytes"),w=u(a.maximumDependenciesPerEnvelope,"dependencies");if(w>a.maximumTotalDependencies-H)throw new U("limit","dependencies");H+=w;const E=[];for(let y=0;y<w;y++)E.push(p(a.maximumIdentifierBytes,"identifier-bytes"));const v=l();if(v>1n)throw new U("malformed","observed-flag");const F=v===1n?p(a.maximumIdentifierBytes,"identifier-bytes"):null,M=u(a.maximumTargetSegmentsPerEnvelope,"target-segments");if(M>a.maximumTotalTargetSegments-J)throw new U("limit","target-segments");J+=M;const D=[];for(let y=0;y<M;y++)D.push(p(a.maximumIdentifierBytes,"identifier-bytes"));const z=p(a.maximumSchemaBytes,"schema-bytes"),I=Math.min(s,a.maximumPayloadBytes-L),A=d(I,"payload-bytes");L+=A.length;const P=p(a.maximumSchemaBytes,"schema-bytes"),O=d(I-A.length,"payload-bytes");L+=O.length;const T={actor:l(),physical_ms:l(),logical:l()},$=l();if($>0b1111n)throw new U("malformed","trailing-flags");const f=($&0b01n)!==0n?{id:p(a.maximumIdentifierBytes,"identifier-bytes"),tool:p(a.maximumIdentifierBytes,"identifier-bytes")}:null,h=($&0b10n)!==0n?p(a.maximumIdentifierBytes,"identifier-bytes"):null,g=($&0b100n)!==0n?p(a.maximumIdentifierBytes,"identifier-bytes"):null,K=($&0b1000n)!==0n?p(xn,"reference-bytes"):null;if(K!==null&&vn(K)===null)throw new U("malformed","references");C.push({mutation_id:B,document_id:b,actor:k,dependencies:E,observed:F,target:D,diff:{schema:z,payload:A},inverse:{schema:P,payload:O},timestamp:T,transaction:f,verb:h,line:g,...K===null?{}:{references:K}})}if(c[0]!==e.length)throw new U("malformed","trailing-bytes");if(!$i(S=>Vi(C,S),e.subarray(t,c[0])))throw new U("malformed","noncanonical");return{envelopes:C,position:c[0]}}function Ms(e){return zi(e,0,Ae,!0,Ae,Ae.maximumPayloadBytes).envelopes}({...Ae});let q,Ve,ze,ut,Le;const qi=256,Se=e=>({kind:e,items:0,bytes:0}),te=e=>({kind:"pending",items:1,bytes:e}),At=e=>e.maxItems>=1&&e.maxBytes>=qi;function fe(e){if(!Number.isSafeInteger(e)||e<0)throw new RangeError("Numeric index IDs must be nonnegative safe integers");return{high:0,low:e===0?0:e}}function He(e,t){return e.high<t.high?-1:e.high>t.high?1:e.low<t.low?-1:e.low>t.low?1:0}function Ki(e){if(e.low<Number.MAX_SAFE_INTEGER)return{high:e.high,low:e.low+1};if(e.high===Number.MAX_SAFE_INTEGER)throw new RangeError("Numeric index insertion ordinal exhausted");return{high:e.high+1,low:0}}function qe(e){return e&&(Ke(e,1),e.refs++),e}function Ke(e,t){if(!Number.isSafeInteger(e.refs)||e.refs<1||e.refs>Number.MAX_SAFE_INTEGER-t)throw new RangeError("Numeric index reference capacity exhausted")}function W(e){if(!e.entry||e.refs<1)throw new Error("Retired numeric index node");return e.entry}function Ie(e){if(!e.payload)throw new Error("Retired numeric index payload");return e.payload.value}class St{#t=null;constructor(){Object.freeze(this)}static{q=(t,n)=>t.#e(n)}#e(t){t&&(this.#t={task:t,next:this.#t})}terminalIsEmpty(){return this.#t===null}advance(t){if(!this.#t)return Se("complete");if(!At(t))return Se("blocked");const n=this.#t;this.#t=n.next,n.next=null;const r=n.task;if(n.task=null,r.kind==="allocation"){const c=r.allocation.closeStep(this);return r.allocation.terminalIsEmpty()||this.#e(r),te(c+24)}if(r.kind==="frame"){const c=r.frame,l=c.next;return c.node=null,c.next=null,l&&this.#e({kind:"frame",frame:l}),te(64)}if(r.kind==="entry"){const c=r.entry;if(--c.refs<0)throw new Error("Numeric index entry released twice");if(c.refs!==0)return te(24);const l=Ie(c);return c.payload=null,{kind:"retired",value:l,items:1,bytes:40}}const i=r.node;if(--i.refs<0)throw new Error("Numeric index node released twice");if(i.refs!==0)return te(24);const s=i.left,a=i.right,o=i.entry;return i.left=null,i.right=null,i.entry=null,o&&this.#e({kind:"entry",entry:o}),a&&this.#e({kind:"node",node:a}),s&&this.#e({kind:"node",node:s}),te(128)}}function ee(e,t,n,r){return{key:e,entry:t,left:n,right:r,built:null,allocated:!1}}class we{#t=[];#e=0;#n=0;#r=null;#c=!1;#l=0;#i=!1;nodes;constructor(t){this.nodes=t}advance(){if(!this.#c){if(this.#r){const s=this.#t[this.#n];return s?(s.owner===this.#r?(s.count++,this.#r=null,this.#n=0):this.#n++,24):(this.#t.push({owner:this.#r,count:1}),this.#r=null,this.#n=0,40)}if(this.#e<this.nodes.length*3){const s=this.nodes[Math.floor(this.#e/3)],a=this.#e%3===0?s.entry:this.#e%3===1?s.left:s.right;return this.#e++,a!==null&&typeof a!="number"&&(this.#r=a),32}for(const s of this.#t)Ke(s.owner,s.count);for(const s of this.#t)s.owner.refs+=s.count;return this.#c=!0,32+this.#t.length*16}if(this.#l===this.nodes.length)return 0;const t=this.nodes[this.#l],n=s=>{if(typeof s!="number")return s;const a=this.nodes[s],o=a.built;return a.built=null,o},r=n(t.left),i=n(t.right);return t.built={refs:1,key:t.key,height:1+Math.max(r?.height??0,i?.height??0),left:r,right:i,entry:t.entry},t.allocated=!0,this.#l++,96}get ready(){return this.#c&&this.#l===this.nodes.length}get reservationsReady(){return this.#r===null&&this.#e===this.nodes.length*3}takeRoot(){if(!this.ready)throw new Error("Numeric allocation is incomplete");const t=this.nodes[this.nodes.length-1];if(!t.built)throw new Error("Numeric allocation already transferred");const n=t.built;return t.built=null,n}closeStep(t){this.#r=null;const n=this.nodes.pop();return n?(n.built&&q(t,{kind:"node",node:n.built}),this.#c&&!n.allocated&&(q(t,{kind:"entry",entry:n.entry}),n.left!==null&&typeof n.left!="number"&&q(t,{kind:"node",node:n.left}),n.right!==null&&typeof n.right!="number"&&q(t,{kind:"node",node:n.right})),n.built=null,136):this.#t.length?(this.#t.pop(),24):(this.#i=!0,16)}terminalIsEmpty(){return this.#i}}function be(e,t,n,r){const i=(n?.height??0)-(r?.height??0);if(i>1&&n){if((n.left?.height??0)>=(n.right?.height??0))return new we([ee(e,t,n.right,r),ee(n.key,W(n),n.left,0)]);const s=n.right;return new we([ee(n.key,W(n),n.left,s.left),ee(e,t,s.right,r),ee(s.key,W(s),0,1)])}if(i<-1&&r){if((r.right?.height??0)>=(r.left?.height??0))return new we([ee(e,t,n,r.left),ee(r.key,W(r),0,r.right)]);const s=r.left;return new we([ee(e,t,n,s.left),ee(r.key,W(r),s.right,r.right),ee(s.key,W(s),0,1)])}return new we([ee(e,t,n,r)])}class qt{#t;#e=null;#n=null;#r=null;#c=null;#l=null;#i=null;#s="search";#o=null;key;entry;retirement;constructor(t,n,r,i){this.key=n,this.entry=r,this.retirement=i,this.#t=t}#u(t){this.#i&&q(this.retirement,{kind:"node",node:this.#i}),this.#i=t}advance(){if(this.#s==="ready"||this.#s==="closed")return 0;if(this.#o){if(!this.#o.ready)return this.#o.advance();const n=this.#o;return this.#o=null,this.#u(n.takeRoot()),q(this.retirement,{kind:"allocation",allocation:n}),64}if(this.#s==="search"){const n=this.#t;if(!n)this.entry&&(this.#o=be(this.key,this.entry,null,null)),this.#s="rebuild";else{const r=He(this.key,n.key);r!==0?(this.#e={node:n,right:r>0,next:this.#e},this.#t=r>0?n.right:n.left):this.entry?(this.#o=be(this.key,this.entry,n.left,n.right),this.#t=null,this.#s="rebuild"):!n.left||!n.right?(this.#i=qe(n.left??n.right),this.#t=null,this.#s="rebuild"):(this.#r=n,this.#t=n.right,this.#s="successor")}return 112}if(this.#s==="successor"){const n=this.#t;return n.left?(this.#n={node:n,right:!1,next:this.#n},this.#t=n.left):(this.#c=W(n),this.#l=n.key,this.#i=qe(n.right),this.#t=null,this.#s="successor-rebuild"),48}if(this.#s==="successor-rebuild"){const n=this.#n;if(n){const r=n.node;this.#n=n.next,n.next=null,n.node=null,this.#o=be(r.key,W(r),this.#i,r.right)}else this.#o=be(this.#l,this.#c,this.#r.left,this.#i),this.#r=null,this.#c=null,this.#l=null,this.#s="rebuild";return 240}const t=this.#e;if(t){const n=t.node;this.#e=t.next,t.next=null,t.node=null,this.#o=be(n.key,W(n),t.right?n.left:this.#i,t.right?this.#i:n.right)}else this.#s="ready";return 240}get ready(){return this.#s==="ready"}takeRoot(){if(!this.ready)throw new Error("Numeric tree edit is not ready");const t=this.#i;return this.#i=null,this.#s="closed",t}closeInto(t){this.#i&&q(t,{kind:"node",node:this.#i}),this.#e&&q(t,{kind:"frame",frame:this.#e}),this.#n&&q(t,{kind:"frame",frame:this.#n}),this.#o&&q(t,{kind:"allocation",allocation:this.#o}),this.#o=null,this.#i=null,this.#e=null,this.#n=null,this.#r=null,this.#c=null,this.#l=null,this.#t=null,this.#s="closed"}}let dt;class ft{#t;constructor(t){this.#t=t,Object.freeze(this)}static{dt=t=>new ft(t),Ve=t=>t.#e(),ze=(t,n)=>t.#r(n)}static empty(t={high:0,low:0}){return fe(t.high),fe(t.low),new ft({ids:null,order:null,size:0,next:{high:t.high,low:t.low}})}#e(){if(!this.#t)throw new Error("Numeric index owner is closed");return this.#t}get size(){return this.#e().size}terminalIsEmpty(){return this.#t===null}nextOrdinal(){const t=this.#e().next;return{high:t.high,low:t.low}}capture(){const t=this.#e();return this.#n(),dt({ids:qe(t.ids),order:qe(t.order),size:t.size,next:t.next})}#n(){const t=this.#e();t.ids&&Ke(t.ids,t.ids===t.order?2:1),t.order&&t.order!==t.ids&&Ke(t.order,1)}assertCaptureCapacity(){this.#n()}get(t){const n=fe(t);let r=this.#e().ids;for(;r;){const i=He(n,r.key);if(i===0)return Ie(W(r));r=i>0?r.right:r.left}}*[Symbol.iterator](){let t=this.#e().order,n=null;for(;t||n;){if(this.#e(),t){n={node:t,right:!1,next:n},t=t.left;continue}const r=n;n=r.next,t=r.node;const i=W(t);yield[i.id,Ie(i)],this.#e(),t=t.right}}beginSet(t,n){const r=fe(t);return ut(this.capture(),r,{value:n})}beginRemove(t){const n=fe(t);return ut(this.capture(),n,null)}beginRead(){return Le(this.capture(),null,!0)}beginSortedRead(){return Le(this.capture(),null,!1)}beginLookup(t){const n=fe(t);return Le(this.capture(),n,!1)}beginClose(){const t=new St;return this.#r(t),t}#r(t){const n=this.#t;this.#t=null,n?.ids&&q(t,{kind:"node",node:n.ids}),n?.order&&q(t,{kind:"node",node:n.order})}}class Sn{#t;#e;#n=null;#r=!1;key;static{Le=(t,n,r)=>new Sn(t,n,r)}constructor(t,n,r){this.key=n,this.#t=t;const i=Ve(t);this.#e=r?i.order:i.ids,Object.freeze(this)}advance(t){if(!this.#t)throw new Error("Numeric index reader is closed");if(this.#r)return{kind:"complete",items:0,bytes:0};if(!At(t))return{kind:"blocked",items:0,bytes:0};if(this.key){const s=this.#e;if(!s)return this.#r=!0,{kind:"complete",items:1,bytes:16};const a=He(this.key,s.key);if(a!==0)return this.#e=a>0?s.right:s.left,{kind:"pending",items:1,bytes:32};this.#e=null,this.#r=!0;const o=W(s);return{kind:"value",id:o.id,ordinal:{...o.ordinal},value:Ie(o),items:1,bytes:64}}if(this.#e)return this.#n={node:this.#e,right:!1,next:this.#n},this.#e=this.#e.left,{kind:"pending",items:1,bytes:64};const n=this.#n;if(!n)return this.#r=!0,{kind:"complete",items:1,bytes:16};const r=n.node;this.#n=n.next,n.next=null,n.node=null,this.#e=r.right;const i=W(r);return{kind:"value",id:i.id,ordinal:{...i.ordinal},value:Ie(i),items:1,bytes:80}}terminalIsEmpty(){return this.#t===null&&this.#n===null&&this.#e===null}beginClose(){if(!this.#t)throw new Error("Numeric index reader is already closed");const t=new St;return ze(this.#t,t),this.#n&&q(t,{kind:"frame",frame:this.#n}),this.#t=null,this.#e=null,this.#n=null,this.#r=!0,t}}class Rn{#t;#e;#n;#r=null;#c=null;#l=null;#i=null;#s=null;#o=null;#u=new St;#a="lookup";key;static{ut=(t,n,r)=>new Rn(t,n,r)}constructor(t,n,r){this.key=n,this.#e=t,this.#n=Ve(t).ids,this.#t=r,Object.freeze(this)}advance(t){if(this.#a==="closed")return Se("complete");if(!At(t))return Se("blocked");const n=this.#u;if(!n.terminalIsEmpty())return n.advance(t);if(this.#a==="ready")return Se("ready");if(this.#a==="rejected")return{kind:"rejected",reason:"ordinal-exhausted",items:0,bytes:0};const r=Ve(this.#e);if(this.#a==="lookup"){const s=this.#n;if(!s)this.#a="entry";else{const a=He(this.key,s.key);a===0?(this.#r=W(s),this.#n=null,this.#a="entry"):this.#n=a>0?s.right:s.left}return te(32)}if(this.#a==="entry"){if(!this.#t&&!this.#r)return this.#o=this.#e.capture(),this.#a="ready",te(32);if(this.#t){if(!this.#r&&r.next.high===Number.MAX_SAFE_INTEGER&&r.next.low===Number.MAX_SAFE_INTEGER)return this.#a="rejected",{kind:"rejected",reason:"ordinal-exhausted",items:1,bytes:16};this.#c={refs:1,id:this.key.low,ordinal:this.#r?.ordinal??r.next,payload:this.#t},this.#t=null}return this.#l=new qt(r.ids,this.key,this.#c,n),this.#a="ids",te(96)}if(this.#a==="ids"||this.#a==="order"){if(!this.#l.ready)return te(this.#l.advance());const s=this.#l.takeRoot();return this.#l=null,this.#a==="ids"?(this.#i=s,this.#l=new qt(r.order,this.#r?.ordinal??this.#c.ordinal,this.#c,n),this.#a="order"):(this.#s=s,this.#a="publish"),te(64)}const i=this.#c!==null&&this.#r===null;return this.#o=dt({ids:this.#i,order:this.#s,size:r.size+(i?1:this.#c?0:-1),next:i?Ki(r.next):r.next}),this.#i=null,this.#s=null,this.#a="ready",te(64)}takeResult(){if(this.#a!=="ready")return null;const t=this.#o;return this.#o=null,t}terminalIsEmpty(){return this.#a==="closed"&&this.#u===null}beginClose(){if(this.#a==="closed")throw new Error("Numeric index edit is already closed");const t=this.#u;return this.#u=null,this.#e&&ze(this.#e,t),this.#o&&ze(this.#o,t),this.#i&&q(t,{kind:"node",node:this.#i}),this.#s&&q(t,{kind:"node",node:this.#s}),this.#c&&q(t,{kind:"entry",entry:this.#c}),this.#t&&q(t,{kind:"entry",entry:{refs:1,id:this.key.low,ordinal:this.key,payload:this.#t}}),this.#l?.closeInto(t),this.#e=null,this.#o=null,this.#i=null,this.#s=null,this.#c=null,this.#t=null,this.#l=null,this.#n=null,this.#r=null,this.#a="closed",t}}export{ot as $,$i as A,Ms as B,On as C,es as D,Ut as E,ns as F,rs as G,is as H,Or as I,ts as J,ys as K,xs as L,ks as M,ft as N,bs as O,Cs as P,Ls as Q,os as R,gi as S,Nr as T,Ji as U,N as V,Yi as W,Qi as X,Zi as Y,cs as Z,Wi as _,$s as a,ds as a0,as as a1,ls as a2,fs as a3,hs as a4,us as a5,Ct as a6,ht as a7,Es as a8,ws as a9,kn as aa,Ss as ab,vs as ac,Ei as ad,ki as ae,Ii as b,vn as c,Hi as d,Os as e,Bs as f,Ri as g,_s as h,Ts as i,gs as j,Kt as k,ps as l,ss as m,ms as n,As as o,Xi as p,Vn as q,vt as r,Gi as s,Ps as t,Rs as u,ii as v,Et as w,Is as x,Ns as y,js as z};
