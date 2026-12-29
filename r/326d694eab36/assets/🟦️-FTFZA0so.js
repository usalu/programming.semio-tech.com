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

const b=Object.freeze({actors:2,actorBytes:67108864,messageBytes:262144,outputBytes:1048576,bootMs:3e4,loadMs:15e3,loadBytesPerMs:1024,invokeMs:5e3,wasiOutputBytes:65536,wasiOutputWrites:128}),m=Object.freeze(["received","verified","importing","imported","decode","compile","instantiate","activating","active"]),U="semio.os.browser-actor-child/v1",A=Object.freeze({pathBytes:128,classBytes:64,messageBytes:512,frameBytes:256,frames:4});function P(e,t){if(!e||typeof e!="object"||![Object.prototype,null].includes(Object.getPrototypeOf(e)))return!1;const r=Object.getOwnPropertyDescriptors(e);return Reflect.ownKeys(e).length===t.length&&t.every(o=>Object.hasOwn(r,o)&&Object.hasOwn(r[o],"value"))}const q=[Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,BigUint64Array,BigInt64Array,Float32Array,Float64Array];function z(e){return q.some(t=>e instanceof t)}function R(e,t){let r=0,o=0;const c=new Set,i=[],I=n=>{if(r+=n,r>t)throw new Error("browser actor child: message bound")},p=(n,d)=>{if(++o>4096||d>32)throw new Error("browser actor child: value depth/nodes");if(I(8),n==null||typeof n=="boolean")return;if(typeof n=="number"){if(!Number.isFinite(n))throw new Error("browser actor child: non-finite value");return}if(typeof n=="bigint"){if(n<-0x8000000000000000n||n>0xffffffffffffffffn)throw new Error("browser actor child: bigint bound");return}if(typeof n=="string"){if(n.length>t-r)throw new Error("browser actor child: string bound");I(new TextEncoder().encode(n).length);return}if(typeof n!="object")throw new Error("browser actor child: unsupported value type "+typeof n);if(c.has(n))throw new Error("browser actor child: value alias");if(c.add(n),n instanceof ArrayBuffer||z(n)){const a=n instanceof ArrayBuffer?n:n.buffer;if(!(a instanceof ArrayBuffer)||a.resizable||!(n instanceof ArrayBuffer)&&(n.byteOffset!==0||n.byteLength!==a.byteLength)||i.includes(a))throw new Error("browser actor child: exclusive fixed buffer required");new Uint8Array(a),I(a.byteLength),i.push(a);return}const l=Object.getOwnPropertyDescriptors(n),j=Reflect.ownKeys(n);if(Array.isArray(n)){if(j.length!==n.length+1||n.length>4096)throw new Error("browser actor child: dense array required");for(let a=0;a<n.length;a++){const S=l[String(a)];if(!S||!Object.hasOwn(S,"value"))throw new Error("browser actor child: own array data required");p(S.value,d+1)}return}if(![Object.prototype,null].includes(Object.getPrototypeOf(n))||j.length>4096)throw new Error("browser actor child: record required");for(const a of j){if(typeof a!="string"||!Object.hasOwn(l[a],"value"))throw new Error("browser actor child: own record data required");p(a,d+1),p(l[a].value,d+1)}};return p(e,0),{bytes:r,transfers:i}}function H(e,t){if(!e||typeof e!="object")return!1;const r=Object.getOwnPropertyDescriptors(e);return r.schema?.value===t.schema&&r.nonce?.value===t.nonce&&r.generation?.value===t.generation}function B(e,t){if(new TextEncoder().encode(e).byteLength<=t)return e;let r=e.length;for(;r>0&&new TextEncoder().encode(e.slice(0,r)).byteLength>t-3;)r-=1;return e.slice(0,r)+"..."}function v(e,t,r){const o=n=>{try{const d=n();return typeof d=="string"?d:null}catch{return null}},c=t.filter(n=>typeof n=="string").join("/"),i=o(()=>r?.name)||o(()=>r?.constructor?.name)||typeof r,p=o(()=>{const n=r?.payload;return n===void 0?void 0:JSON.stringify(n,(d,l)=>typeof l=="bigint"?l.toString():l instanceof Uint8Array?`<${l.byteLength} bytes>`:l)})??o(()=>r?.message)??o(()=>String(r))??"";return Object.freeze({phase:e,path:B(c,A.pathBytes),errorClass:B(i,A.classBytes),message:B(p,A.messageBytes),frame:B($(o(()=>r?.stack)),A.frameBytes)})}function $(e){const t=[];for(const r of(e??"").split(`
`).slice(1)){const o=/^\s*at\s+(?:(?:async\s+)?([^\s(]+)\s+)?\(?.*?:(\d+):(\d+)\)?\s*$/u.exec(r);if(o&&t.push((o[1]??"<anonymous>").split("/").pop()+"@"+o[2]+":"+o[3]),t.length>=A.frames)break}return t.join("<")}async function F(e){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",e)),t=>t.toString(16).padStart(2,"0")).join("")}const _=globalThis;let f=null,E=null,h=null,s="boot",O=0,L=!1,D="",g=null;const W=new AbortController,y=(e,t=[])=>f?.postMessage({...E,...e},t),N=()=>{if(s==="closed")return;s="closed",W.abort(),g&&URL.revokeObjectURL(g),g=null;const e=h;h=null,e?.close().catch(()=>{}),f&&(f.onmessage=null,f.onmessageerror=null,f.close(),f=null),_.close()},w=e=>{try{y(e?{kind:"fault",reason:e}:{kind:"fault"})}finally{N()}},k=()=>{throw new Error("browser actor child: host effect denied")};let x=0,T=0;const G=Object.freeze({nowNs(){if(s!=="loading"&&s!=="active")throw new Error("browser actor child: retired WASI clock");return BigInt(Math.floor(performance.now()*1e6))},wallNs(){if(s!=="loading"&&s!=="active")throw new Error("browser actor child: retired WASI clock");return BigInt(Date.now())*1000000n},write(e,t){if(s!=="loading"&&s!=="active"||e!=="stdout"&&e!=="stderr"||!(t instanceof Uint8Array)||t.byteLength>b.wasiOutputBytes-x||T>=b.wasiOutputWrites)throw new Error("browser actor child: WASI output capacity");R(t,b.messageBytes),x+=t.byteLength,T++,t.byteLength&&(e==="stdout"?console.log:console.warn)("[browser actor "+e+"] "+new TextDecoder().decode(t))},exit(){w()}}),J=Object.freeze({dispatch:k,cancelEffect:()=>"closed",log:k,traceSpan:k,nowMs:()=>BigInt(Date.now()),operationClockUs:()=>BigInt(Math.floor(performance.now()*1e3)),wasi:G});let C=null,M=0;const K=4*1024*1024,u=(e,t,r)=>{s!=="loading"||!m.includes(e)||!Number.isSafeInteger(t)||!Number.isSafeInteger(r)||t<0||t>r||e===C&&t<r&&t-M<K||(C=e,M=t,y({kind:"progress",stage:e,completedBytes:t,totalBytes:r}))};function Y(e){if(!e||typeof e!="object")return;const{phase:t,completed:r,total:o}=e;if(typeof t!="string"||!m.includes(t))return;const c=typeof r=="number"?r:0,i=typeof o=="number"?o:0;u(t,Math.min(c,i),i)}async function V(e){if(!E||s==="closed"||!H(e,E))return;const t=(...r)=>P(e,["schema","nonce","generation","kind",...r]);if(e.kind==="close"&&t()){N();return}if(e.kind==="load"&&t("bytes","sha256")&&s==="ready"){s="loading";const r=e.bytes;try{if(!(r instanceof ArrayBuffer)||r.byteLength<1||r.byteLength>b.actorBytes||r.resizable||typeof e.sha256!="string"||!/^[0-9a-f]{64}$/.test(e.sha256))throw new Error("load shape");const o=r.byteLength;u("received",o,o);const c=await F(r);if(c!==e.sha256||s!=="loading")throw new Error("load digest");u("verified",o,o),g=URL.createObjectURL(new Blob([r],{type:"text/javascript"}));let i;u("importing",0,o);try{i=await import(g)}finally{URL.revokeObjectURL(g),g=null,new Uint8Array(r).fill(0)}if(s!=="loading"||typeof i.activate!="function")throw new Error("load activation");if(u("imported",o,o),u("activating",0,o),h=await i.activate({actorId:D,activationGeneration:BigInt(E.generation)},J,{signal:W.signal,onProgress:Y}),!h||typeof h.invoke!="function"||typeof h.close!="function"||s!=="loading")throw new Error("activation shape");u("active",o,o),s="active",y({kind:"loaded",byteLength:o,sha256:c})}catch(o){try{new Uint8Array(r).fill(0)}catch{}w(v("load",["activate"],o))}return}if(e.kind==="invoke"&&t("sequence","path","args")&&s==="active"&&!L&&Number.isSafeInteger(e.sequence)&&e.sequence===O+1){if(!Array.isArray(e.path)||e.path.length<1||e.path.length>2||e.path.some(r=>typeof r!="string"||r.length<1||r.length>256)||!Array.isArray(e.args)||e.args.length>64){w();return}O=e.sequence,L=!0;try{R([e.path,e.args],b.messageBytes);const r=await h.invoke(e.path,e.args);if(s!=="active")return;const o=R(r,b.outputBytes);y({kind:"result",sequence:O,value:r},o.transfers),y({kind:"transferred",sequence:O,detached:o.transfers.filter(c=>c.byteLength===0).length})}catch(r){s==="active"&&y({kind:"rejected",sequence:O,reason:v("invoke",e.path,r)})}finally{L=!1}return}w()}_.onmessage=e=>{const t=e.data;if(s!=="boot"||!P(t,["schema","nonce","generation","kind","actorId","port"])||t.schema!==U||t.kind!=="init"||typeof t.nonce!="string"||!/^[0-9a-f-]{36}$/.test(t.nonce)||typeof t.generation!="string"||!/^[1-9][0-9]{0,19}$/.test(t.generation)||BigInt(t.generation)>0xffffffffffffffffn||typeof t.actorId!="string"||t.actorId.length<1||t.actorId.length>512||/[\x00-\x1f\x7f]/.test(t.actorId)||!(t.port instanceof MessagePort)){w();return}E={schema:U,nonce:t.nonce,generation:t.generation},D=t.actorId,f=t.port,s="ready",_.onmessage=null,f.onmessage=r=>{V(r.data).catch(o=>w(v(s==="loading"?"load":"invoke",[],o)))},f.onmessageerror=()=>w(),f.start(),y({kind:"ready"})};
