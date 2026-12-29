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
  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🔣️.json */
  var __️_default2 = {
    en: { start: "Preparing the app", load: "Loading the program", pause: "Pause download", paused: "Download paused", resume: "Resume download", of: "of", retry: "Try again", anyway: "Try anyway", failed: "The app could not be started.", unsupported: "This browser cannot run the app. It needs Chrome or Edge 137, Firefox 153, Safari 27 or newer.", storageBusy: "The app is waiting for browser storage. Close other tabs with this site and try again.", storage: "This browser does not allow this website to store data, so no document could be kept. Leave private browsing or allow site data.", memory: "This device reports less than 4 GB of memory. The app may not start.", second: "This app is also open in another tab. A change there is never overwritten from here: if saving is refused, export your document and reload.", dismiss: "Dismiss", slow: "The app is not responding and could not be started.", without: "Start without the saved form", kept: "Your saved form is kept. Nothing done this time is saved.", code: "Error code", copy: "Copy code", copied: "Code copied", manualCopy: "Select and copy the error code manually.", withoutBlocked: "The browser blocked starting without the saved form." },
    de: { start: "Anwendung wird vorbereitet", load: "Programm wird geladen", pause: "Download pausieren", paused: "Download pausiert", resume: "Download fortsetzen", of: "von", retry: "Erneut versuchen", anyway: "Trotzdem versuchen", failed: "Die Anwendung konnte nicht gestartet werden.", unsupported: "Dieser Browser kann die Anwendung nicht ausführen. Nötig ist Chrome oder Edge 137, Firefox 153, Safari 27 oder neuer.", storageBusy: "Die Anwendung wartet auf den Browserspeicher. Schließen Sie andere Tabs mit dieser Website und versuchen Sie es erneut.", storage: "Dieser Browser erlaubt dieser Website nicht, Daten zu speichern. Es könnte kein Dokument behalten werden. Verlassen Sie den privaten Modus oder erlauben Sie Websitedaten.", memory: "Dieses Gerät meldet weniger als 4 GB Arbeitsspeicher. Die Anwendung startet möglicherweise nicht.", second: "Diese Anwendung ist auch in einem anderen Tab geöffnet. Eine Änderung dort wird von hier nie überschrieben: Wird das Speichern verweigert, exportieren Sie Ihr Dokument und laden Sie neu.", dismiss: "Ausblenden", slow: "Die Anwendung reagiert nicht und konnte nicht gestartet werden.", without: "Ohne das gespeicherte Formular starten", kept: "Ihr gespeichertes Formular bleibt erhalten. Was Sie diesmal tun, wird nicht gespeichert.", code: "Fehlercode", copy: "Code kopieren", copied: "Code kopiert", manualCopy: "Wählen Sie den Fehlercode aus und kopieren Sie ihn manuell.", withoutBlocked: "Der Browser hat den Start ohne das gespeicherte Formular blockiert." }
  };
  /* 🧰️framework/🔨️modules/🚥️boot-progress/🔣️.json */
  var __️_default3 = {
    channel: "semio.boot-progress",
    languages: {
      en: {
        loading: "Loading {title}",
        amount: "{loaded} of {total} MB",
        unsupported: "This browser cannot run {title} because it lacks {missing}. Try Chrome 137, Edge 137, Firefox 153, Safari 27, or a later version.",
        failed: "Loading {title} failed. Check the connection and reload.",
        reload: "Reload",
        requirements: { webassembly: "WebAssembly", jspi: "WebAssembly JavaScript Promise Integration (JSPI)", workers: "Web Workers", decompression: "DecompressionStream", webgl2: "WebGL 2", "secure-context": "a secure connection (HTTPS)" }
      },
      de: {
        loading: "{title} wird geladen",
        amount: "{loaded} von {total} MB",
        unsupported: "Dieser Browser kann {title} nicht ausführen, da {missing} fehlt. Verwenden Sie Chrome 137, Edge 137, Firefox 153, Safari 27 oder eine neuere Version.",
        failed: "{title} konnte nicht geladen werden. Prüfen Sie die Verbindung und laden Sie neu.",
        reload: "Neu laden",
        requirements: { webassembly: "WebAssembly", jspi: "WebAssembly JavaScript Promise Integration (JSPI)", workers: "Web Workers", decompression: "DecompressionStream", webgl2: "WebGL 2", "secure-context": "eine sichere Verbindung (HTTPS)" }
      }
    }
  };

  /* 🧰️framework/🔨️modules/🚥️boot-progress/🟦️.ts */
  var BOOT_WITHOUT_SAVED_KEY = "semio.boot.without-saved";
  var BOOT_READY_SHELL = ["[data-ui-node-id]", "[data-semio-window-fault]", "[data-plugin-recovery]", "[data-shell-route-not-found]", "[data-semio-bootstrap-status][role=alert]"].map((marker) => `#root ${marker}`).join(", ");
  var BOOT_PROGRESS_CHANNEL = __️_default3.channel;
  var BOOT_PROGRESS_LANGUAGES = __️_default3.languages;

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/⏳️usable/🟦️.ts */
  var TIMEOUT_CODE = "boot.timeout";
  function bootFailureCodeV1(detail) {
    return /(?<![\w./-])[a-z]+(?:-[a-z]+)*\.[a-z]+(?:-[a-z]+)+(?![\w./-])/u.exec(detail)?.[0] ?? "boot.failed";
  }

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🚨️failure/🟦️.ts */
  function showBootFailureV1(view, error, host) {
    const document2 = view.ownerDocument;
    const reported = error?.code;
    const code = typeof reported === "string" ? reported : bootFailureCodeV1(String(error?.message ?? error));
    const line = (tag, content) => {
      const element = document2.createElement(tag);
      element.textContent = content;
      element.style.cssText = "margin:0;max-width:32rem";
      return element;
    };
    const button = (label, run) => {
      const element = document2.createElement("button");
      element.type = "button";
      element.textContent = label;
      element.style.cssText = "font:inherit;padding:8px 16px;min-height:44px";
      element.onclick = () => run(element);
      return element;
    };
    const shown = line("code", code);
    shown.style.userSelect = "all";
    const status = line("p", "");
    status.setAttribute("role", "status");
    status.hidden = true;
    const announce = (text) => {
      status.hidden = !text;
      status.textContent = text;
    };
    const retry = button(host.text("retry"), () => host.reload());
    view.setAttribute("role", "alert");
    view.replaceChildren(line("p", host.text(code === TIMEOUT_CODE ? "slow" : "failed")), retry);
    if (host.saved) {
      const without = button(host.text("without"), () => {
        try {
          host.storage.setItem(BOOT_WITHOUT_SAVED_KEY, "1");
        } catch {
          announce(host.text("withoutBlocked"));
          return;
        }
        host.reload();
      });
      view.append(without, line("p", host.text("kept")));
    }
    view.append(line("p", host.text("code")), shown, button(host.text("copy"), async (element) => {
      try {
        await host.copy(code);
        element.textContent = host.text("copied");
        announce("");
      } catch {
        element.textContent = host.text("copy");
        announce(host.text("manualCopy"));
      }
    }), status);
    retry.focus();
  }

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🟦️.ts */
  var STORAGE_PROBE_MS = 1e4;
  function staticBootText(languages, key) {
    const language = languages.map((tag) => tag.slice(0, 2).toLowerCase()).find((tag) => (tag in __️_default2));
    return language ? __️_default2[language][key] : `${__️_default2.en[key]} / ${__️_default2.de[key]}`;
  }
  function startStaticSiteV1(site) {
    const text = (key) => staticBootText(navigator.languages ?? [navigator.language], key);
    const megabytes = (count) => `${(count / 1e6).toFixed(0)} MB`;
    function panel() {
      const root = document.createElement("div"), label = document.createElement("div"), bar = document.createElement("progress");
      root.id = "semio-loader";
      label.setAttribute("role", "status");
      bar.setAttribute("aria-label", text("load"));
      root.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;font:16px system-ui,sans-serif;background:light-dark(#f7f3e3,#001117);color:light-dark(#001117,#f7f3e3);color-scheme:light dark;padding:24px;text-align:center";
      bar.style.cssText = "width:min(320px,80vw);accent-color:#ff344f";
      root.append(label, bar);
      document.body.append(root);
      let spoken = "";
      return { root, bar, say: (value) => {
        if (value === spoken)
          return;
        spoken = value;
        label.textContent = value;
      } };
    }
    function button(parent, label, run) {
      const element = document.createElement("button");
      element.type = "button";
      element.textContent = label;
      element.style.cssText = "font:inherit;padding:8px 16px;min-height:44px";
      element.onclick = () => run(element);
      parent.append(element);
      return element;
    }
    async function missing() {
      const wasm = WebAssembly;
      if (typeof wasm.Suspending !== "function" || typeof wasm.promising !== "function" || typeof DecompressionStream === "undefined")
        return "unsupported";
      try {
        return await new Promise((resolve) => {
          const request = indexedDB.open("semio-probe");
          const finish = (problem) => {
            clearTimeout(timer);
            resolve(problem);
          };
          const timer = setTimeout(() => finish("storageBusy"), STORAGE_PROBE_MS);
          request.onblocked = () => finish("storageBusy");
          request.onerror = () => finish("storage");
          request.onsuccess = () => {
            request.result.close();
            finish();
          };
        });
      } catch {
        return "storage";
      }
    }
    async function download(view, controller) {
      const allParts = site.files.flatMap((file) => file.parts);
      const parts = [...new Map(site.files.filter((file) => file.load !== "on-demand").flatMap((file) => file.parts.map((part) => [part.path, part]))).values()];
      const total = parts.reduce((sum, row) => sum + row.bytes, 0), { signal } = controller;
      const first = parts[0];
      if (!first)
        return;
      const cacheName = staticSitePartCacheV1(first.path).name;
      const cache = await openStaticSitePartCacheV1(globalThis, cacheName);
      if (cacheName === STATIC_SITE_PARTS_CACHE) {
        const wanted = new Set(allParts.map((row) => row.path));
        for (const request of await cache?.keys().catch(() => []) ?? []) {
          signal.throwIfAborted();
          if (!wanted.has(new URL(request.url).pathname))
            await cache?.delete(request).catch(() => false);
        }
      }
      let received = 0;
      view.bar.max = total;
      const show = () => {
        view.bar.value = received;
        view.say(`${text("load")}: ${megabytes(received)} ${text("of")} ${megabytes(total)}`);
      };
      const queue = parts.values();
      const worker = async () => {
        try {
          for (const row of queue) {
            signal.throwIfAborted();
            const { key } = staticSitePartCacheV1(row.path);
            const cached = await cachedStaticSitePartV1(row, cache, signal);
            if (cached) {
              received += row.bytes;
              show();
              continue;
            }
            const payload = await readStaticSitePartV1(row, await fetch(row.path, { signal }), (bytes) => {
              signal.throwIfAborted();
              received += bytes;
              show();
            }, globalThis.crypto, signal);
            signal.throwIfAborted();
            await cache?.put(key, new Response(payload, { headers: { "content-type": "application/gzip" } })).catch(() => {
              return;
            });
          }
        } catch (error) {
          controller.abort(error);
        }
      };
      show();
      await Promise.all([worker(), worker()]);
      signal.throwIfAborted();
    }
    async function announceSecondTab(document2) {
      const locks = navigator.locks;
      if (!locks)
        return;
      const name = "semio-static-site";
      await locks.request(name, { mode: "shared" }, async () => {
        const state = await locks.query().catch(() => {
          return;
        });
        if ((state?.held?.filter((lock) => lock.name === name).length ?? 0) > 1) {
          const notice = document2.createElement("div");
          notice.id = "semio-second-tab";
          notice.setAttribute("role", "alert");
          notice.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483646;display:flex;gap:12px;align-items:center;justify-content:center;font:14px system-ui,sans-serif;background:Canvas;color:CanvasText;color-scheme:light dark;border:1px solid CanvasText;padding:8px 12px";
          notice.textContent = text("second");
          button(notice, text("dismiss"), () => notice.remove());
          document2.body.append(notice);
        }
        await new Promise(() => {
          return;
        });
      });
    }
    async function load(view) {
      try {
        view.say(text("start"));
        if (site.files.some((file) => file.load !== "on-demand" && file.parts.length)) {
          const controller = new AbortController, paused = new DOMException("Download paused", "AbortError");
          const cancel = button(view.root, text("pause"), () => controller.abort(paused));
          try {
            await download(view, controller);
          } catch (error) {
            if (error !== paused)
              throw error;
            view.bar.hidden = true;
            view.say(text("paused"));
            const resume = button(view.root, text("resume"), (element) => {
              element.remove();
              view.bar.hidden = false;
              load(view);
            });
            resume.focus();
            return;
          } finally {
            cancel.remove();
          }
        }
        view.bar.removeAttribute("value");
        view.say(text("start"));
        const since = performance.now(), tick = setInterval(() => view.say(`${text("start")} … ${Math.round((performance.now() - since) / 1000)} s`), 1000);
        try {
          for (const source of site.entries)
            await import(source);
        } finally {
          clearInterval(tick);
        }
        view.root.remove();
        announceSecondTab(view.root.ownerDocument).catch(() => {
          return;
        });
      } catch (error) {
        console.error(error);
        showBootFailureV1(view.root, error, { text, saved: document.documentElement.hasAttribute("data-semio-os-saved"), reload: () => location.reload(), storage: { setItem: (key, value) => sessionStorage.setItem(key, value) }, copy: (value) => navigator.clipboard.writeText(value) });
      }
    }
    return (async () => {
      const view = panel();
      view.say(text("start"));
      const lack = await missing();
      if (lack) {
        view.bar.remove();
        view.say(text(lack));
        if (lack !== "unsupported")
          button(view.root, text("retry"), () => location.reload()).focus();
        return;
      }
      const begin = () => {
        Promise.resolve().then(() => navigator.storage?.persist?.()).catch(() => {
          return;
        });
        if (site.files.some((file) => file.load !== "on-demand" && file.parts.length)) {
          for (const source of site.entries) {
            const entry = document.createElement("link");
            entry.rel = "modulepreload";
            entry.href = source;
            document.head.append(entry);
          }
        }
        return load(view);
      };
      if (!(navigator.deviceMemory < 4))
        return begin();
      view.say(text("memory"));
      button(view.root, text("anyway"), (element) => {
        element.remove();
        begin();
      });
    })();
  }
  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🛡️update/🔣️.json */
  var __️_default4 = {
    worker: "/semio-update-worker.js",
    registration: { type: "module", scope: "/" },
    noticeId: "semio-held-update",
    texts: {
      en: { waiting: "An update is ready. Save your work, then close all tabs for this site and reopen it to use the update.", dismiss: "Dismiss" },
      de: { waiting: "Ein Update ist bereit. Speichern Sie Ihre Arbeit, schließen Sie alle Tabs dieser Website und öffnen Sie sie erneut, um das Update zu verwenden.", dismiss: "Ausblenden" }
    }
  };

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🛡️update/🟦️.ts */
  async function installHeldUpdateNoticeV1(page = document, browser = navigator) {
    let services, registration;
    try {
      if (!browser.serviceWorker)
        return;
      services = browser.serviceWorker;
      registration = await services.register(__️_default4.worker, __️_default4.registration);
    } catch {
      return;
    }
    const script = new URL(__️_default4.worker, page.URL).href;
    const preferred = (browser.languages ?? [browser.language]).map((tag) => tag.slice(0, 2).toLowerCase()).find((tag) => Object.hasOwn(__️_default4.texts, tag));
    const languages = preferred === undefined ? ["en", "de"] : [preferred];
    const watched = new WeakSet;
    let shown = null, dismissed = null;
    let notice;
    const reconcile = () => {
      for (const worker of [registration.installing, registration.waiting]) {
        if (worker === null || watched.has(worker))
          continue;
        watched.add(worker);
        worker.addEventListener("statechange", reconcile);
      }
      const waiting = registration.active ? registration.waiting : null;
      const next = waiting?.scriptURL === script && waiting.state === "installed" ? waiting : null;
      if (shown === next)
        return;
      notice?.remove();
      notice = undefined;
      shown = next;
      if (next === null || next === dismissed || !page.body)
        return;
      const root = page.createElement("div"), status = page.createElement("span"), dismiss = page.createElement("button");
      root.id = __️_default4.noticeId;
      root.style.cssText = "position:fixed;inset-block-start:8px;inset-inline-end:8px;z-index:2147483645;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;max-inline-size:min(28rem,calc(100vw - 16px));box-sizing:border-box;font:14px system-ui,sans-serif;background:Canvas;color:CanvasText;color-scheme:light dark;border:1px solid CanvasText;padding:8px 12px";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.setAttribute("aria-atomic", "true");
      dismiss.type = "button";
      dismiss.style.cssText = "font:inherit;padding:8px 16px;min-height:44px";
      const returnFocus = page.activeElement;
      dismiss.addEventListener("click", () => {
        const focused = page.activeElement === dismiss;
        dismissed = next;
        root.remove();
        notice = undefined;
        if (focused && returnFocus?.isConnected)
          returnFocus.focus?.();
      });
      root.append(status, dismiss);
      page.body.append(root);
      notice = root;
      const say = (element, key) => {
        for (const [index, language] of languages.entries()) {
          if (index > 0)
            element.append(" / ");
          const line = page.createElement("span");
          line.lang = language;
          line.textContent = __️_default4.texts[language][key];
          element.append(line);
        }
      };
      say(status, "waiting");
      say(dismiss, "dismiss");
    };
    registration.addEventListener("updatefound", reconcile);
    services.addEventListener("controllerchange", reconcile);
    reconcile();
  }

  /* 🧰️framework/🛍️products/💻️os/🔨️modules/🧑‍💻dev/🚚️distribution/🌐️static-site/🚀️boot/🚪️install/🟦️.ts */
  installStaticRoutesV1({ version: 1, files: [{ path: "/r/326d694eab36/%F0%9F%94%8C%EF%B8%8Fplugin-modules/%F0%9F%8F%9B%EF%B8%8Farchitect/semio_hub_architect_component.core.wasm.gz.bin", load: "startup", type: "application/octet-stream", encoding: "identity", bytes: 52925745, sha256: "e123578f8d3f4863c2ebd763d9b801757a19b548979376a6d1d9037de5b50e8d", parts: [{ path: "/r/326d694eab36/semio-parts/1ae8c5ab6960234e39ca3a6c1b75d2158bd9662793914df8e1bb494d62efb2c3.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/206f1ce41c8295c3173f2568b2acbf07607756177f7e912c57c738fd2b2e939e.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/0a3fd9e7f767fda5c12e11dfc74c2bdb7d75acf3bc3ca6dfc8177fff136f979f.gzpart", bytes: 10982705 }] }], entries: ["/r/326d694eab36/assets/index-DPUiJEky.js"], documentStorage: "application" });
  installHeldUpdateNoticeV1();
  startStaticSiteV1({ version: 1, files: [{ path: "/r/326d694eab36/%F0%9F%94%8C%EF%B8%8Fplugin-modules/%F0%9F%8F%9B%EF%B8%8Farchitect/semio_hub_architect_component.core.wasm.gz.bin", load: "startup", type: "application/octet-stream", encoding: "identity", bytes: 52925745, sha256: "e123578f8d3f4863c2ebd763d9b801757a19b548979376a6d1d9037de5b50e8d", parts: [{ path: "/r/326d694eab36/semio-parts/1ae8c5ab6960234e39ca3a6c1b75d2158bd9662793914df8e1bb494d62efb2c3.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/206f1ce41c8295c3173f2568b2acbf07607756177f7e912c57c738fd2b2e939e.gzpart", bytes: 20971520 }, { path: "/r/326d694eab36/semio-parts/0a3fd9e7f767fda5c12e11dfc74c2bdb7d75acf3bc3ca6dfc8177fff136f979f.gzpart", bytes: 10982705 }] }], entries: ["/r/326d694eab36/assets/index-DPUiJEky.js"], documentStorage: "application" });
})();
