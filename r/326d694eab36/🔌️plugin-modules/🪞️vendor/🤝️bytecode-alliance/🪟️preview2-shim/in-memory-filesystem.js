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

import { _getCwd } from "./config.js";
import { inputStreamCreate, outputStreamCreate } from "./io.js";
const rootEntries = new WeakSet();
const timeZero = {
    seconds: 0n,
    nanoseconds: 0,
};
/** Coerce the given object to a safe integer */
function coerceToSafeIntegerNumber(obj) {
    let n;
    if (typeof obj === "number") {
        n = obj;
    }
    else if (typeof obj == "bigint") {
        n = Number(obj);
    }
    else {
        throw new TypeError(`unexpected non-numeric type: ${obj}`);
    }
    if (n > Number.MAX_SAFE_INTEGER) {
        throw new TypeError(`excessively large number: ${n}`);
    }
    return n;
}
// Bound the total number of symlinks followed during a single path resolution.
const MAX_SYMLINK_DEPTH = 40;
/**
 * Resolve from the descriptor's base directory, retaining the directory stack
 * across symlink expansions so `..` cannot escape that capability. Intermediate
 * symlinks always follow; the final segment follows only when requested.
 * Creation may return a missing final entry, together with its resolved parent.
 */
function resolveEntry(root, path, followFinal, allowMissingFinal = false) {
    const directories = [root];
    const pending = path.split("/").reverse();
    let followed = 0;
    while (pending.length) {
        const parent = directories[directories.length - 1];
        if (!parent.dir) {
            throw "not-directory";
        }
        const name = pending.pop();
        if (name === "" || name === ".") {
            continue;
        }
        if (name === "..") {
            if (directories.length === 1) {
                throw "not-permitted";
            }
            directories.pop();
            continue;
        }
        const entry = parent.dir[name];
        const isFinal = pending.length === 0;
        if (!entry) {
            if (isFinal && allowMissingFinal) {
                return { entry: undefined, parent, name };
            }
            throw "no-entry";
        }
        if (entry.symlink !== undefined && (!isFinal || followFinal)) {
            if (++followed > MAX_SYMLINK_DEPTH) {
                throw "loop";
            }
            if (entry.symlink.startsWith("/")) {
                throw "not-permitted";
            }
            for (const segment of entry.symlink.split("/").reverse()) {
                pending.push(segment);
            }
            continue;
        }
        if (isFinal) {
            return { entry, parent, name };
        }
        directories.push(entry);
    }
    const entry = directories[directories.length - 1];
    return { entry, parent: entry, name: "" };
}
// Preserve the legacy root lookup of `.` without applying CWD substitution to
// symlink targets or to the parent paths used by mutations.
function lookupPath(root, path) {
    if (path === "." && rootEntries.has(root)) {
        return _getCwd();
    }
    return path;
}
function getChildEntry(parentEntry, subpath, followFinal) {
    return resolveEntry(parentEntry, lookupPath(parentEntry, subpath), !!followFinal).entry;
}
function getParentEntry(root, path) {
    const segments = path.split("/").filter((segment) => segment !== "" && segment !== ".");
    const name = segments.pop();
    if (!name || name === "..") {
        throw "invalid";
    }
    const parent = resolveEntry(root, segments.join("/"), true).entry;
    if (!parent.dir) {
        throw "not-directory";
    }
    return [parent, name];
}
function getSource(fileEntry) {
    if (typeof fileEntry.source === "string") {
        fileEntry.source = new TextEncoder().encode(fileEntry.source);
    }
    return fileEntry.source;
}
function describeEntry(entry) {
    if (entry.symlink !== undefined) {
        // Matches POSIX lstat: a symlink's size is the byte length of its target.
        return {
            type: "symbolic-link",
            size: BigInt(new TextEncoder().encode(entry.symlink).byteLength),
        };
    }
    if (entry.dir) {
        return { type: "directory", size: 0n };
    }
    return { type: "regular-file", size: BigInt(getSource(entry).byteLength) };
}
function containsEntry(root, target) {
    if (root === target) {
        return true;
    }
    return root.dir ? Object.values(root.dir).some((entry) => containsEntry(entry, target)) : false;
}
// Keep spare capacity separate so FileDataEntry.source always reflects the logical file size.
const fileWriteBuffers = new WeakMap();
let nextEntryId = 0n;
const entryMetadata = new WeakMap();
function metadata(entry) {
    let value = entryMetadata.get(entry);
    if (!value) {
        value = { id: ++nextEntryId, version: 0n, linkCount: 1n };
        entryMetadata.set(entry, value);
    }
    return value;
}
const fileLocks = new WeakMap();
function lockState(entry) {
    let state = fileLocks.get(entry);
    if (!state) {
        state = { exclusiveHolder: null, sharedHolders: new Set() };
        fileLocks.set(entry, state);
    }
    return state;
}
const touchListeners = new Set();
/**
 * Subscribe to every mutation across every in-memory tree (regardless of which
 * adapter loaded it). Lets a persistence layer (e.g. `OpfsFilesystemAdapter`)
 * react to writes without wrapping every mutating method individually. Returns
 * an unsubscribe function.
 */
export function _onTouch(listener) {
    touchListeners.add(listener);
    return () => touchListeners.delete(listener);
}
function touch(entry) {
    metadata(entry).version++;
    for (const listener of touchListeners) {
        listener(entry);
    }
}
function getFileWriteBuffer(entry, source, requiredLength) {
    let buffer = fileWriteBuffers.get(entry);
    if (!buffer || buffer.buffer !== source.buffer || buffer.byteOffset !== source.byteOffset) {
        buffer = source;
    }
    if (requiredLength <= buffer.byteLength) {
        return buffer;
    }
    const newBuffer = new Uint8Array(Math.max(requiredLength, source.byteLength * 2));
    newBuffer.set(source);
    fileWriteBuffers.set(entry, newBuffer);
    return newBuffer;
}
class DirectoryEntryStream {
    idx = 0;
    entries = [];
    static _create(entries) {
        const stream = new DirectoryEntryStream();
        stream.entries = entries;
        return stream;
    }
    readDirectoryEntry() {
        if (this.idx === this.entries.length) {
            return undefined;
        }
        const [name, entry] = this.entries[this.idx];
        this.idx += 1;
        return {
            name,
            type: describeEntry(entry).type,
        };
    }
}
const descriptorEntryStreamCreate = DirectoryEntryStream._create;
// @ts-expect-error - Deleting static method
delete DirectoryEntryStream._create;
class Descriptor {
    #stream;
    #entry;
    #flags = {
        read: true,
        write: true,
        mutateDirectory: true,
    };
    #advice = "normal";
    _getEntry(descriptor) {
        return descriptor.#entry;
    }
    static _create(entry, isStream) {
        const descriptor = new Descriptor();
        if (isStream) {
            descriptor.#stream = entry;
        }
        else {
            descriptor.#entry = entry;
        }
        return descriptor;
    }
    readViaStream(_offset) {
        const source = getSource(this.#entry);
        let offset = Number(_offset);
        return inputStreamCreate({
            blockingRead(len) {
                if (offset === source.byteLength) {
                    throw { tag: "closed" };
                }
                const bytes = source.slice(offset, offset + Number(len));
                offset += bytes.byteLength;
                return bytes;
            },
        });
    }
    writeViaStream(_offset) {
        const entry = this.#entry;
        let offset = coerceToSafeIntegerNumber(_offset);
        return outputStreamCreate({
            write(buf) {
                if (buf.byteLength === 0) {
                    return;
                }
                const source = getSource(entry);
                const end = offset + buf.byteLength;
                if (!Number.isSafeInteger(end)) {
                    throw new TypeError(`excessively large number: ${end}`);
                }
                const buffer = getFileWriteBuffer(entry, source, end);
                if (offset > source.byteLength) {
                    buffer.fill(0, source.byteLength, offset);
                }
                buffer.set(buf, offset);
                entry.source = buffer.subarray(0, Math.max(source.byteLength, end));
                offset = end;
                touch(entry);
            },
        });
    }
    appendViaStream() {
        return this.writeViaStream(this.stat().size);
    }
    advise(_offset, _length, advice) {
        if (this.getType() === "directory") {
            throw "bad-descriptor";
        }
        // All data is already resident in memory, so there's nothing to prefetch or
        // evict here. Retain the last hint so it can be inspected by adapters that
        // do have a real backing store to optimize (e.g. a persistent/OPFS adapter).
        this.#advice = advice;
    }
    syncData() { }
    getFlags() {
        return { ...this.#flags };
    }
    getType() {
        if (this.#stream) {
            return "fifo";
        }
        if (this.#entry.symlink !== undefined) {
            return "symbolic-link";
        }
        if (this.#entry.dir) {
            return "directory";
        }
        if (this.#entry.source) {
            return "regular-file";
        }
        return "unknown";
    }
    setSize(size) {
        if (this.getType() === "directory") {
            throw "is-directory";
        }
        const length = coerceToSafeIntegerNumber(size);
        const source = getSource(this.#entry);
        const resized = new Uint8Array(length);
        resized.set(source.subarray(0, length));
        this.#entry.source = resized;
        touch(this.#entry);
    }
    setTimes(dataAccessTimestamp, dataModificationTimestamp) {
        if (dataAccessTimestamp?.tag !== "no-change" ||
            dataModificationTimestamp?.tag !== "no-change") {
            touch(this.#entry);
        }
    }
    read(length, offset) {
        const source = getSource(this.#entry);
        const off = coerceToSafeIntegerNumber(offset);
        const len = coerceToSafeIntegerNumber(length);
        const result = [
            source.slice(off, off + len),
            off + len >= source.byteLength,
        ];
        return result;
    }
    write(buffer, offset) {
        if (this.getType() === "directory") {
            throw "is-directory";
        }
        const off = coerceToSafeIntegerNumber(offset);
        const source = getSource(this.#entry);
        const end = off + buffer.byteLength;
        if (!Number.isSafeInteger(end)) {
            throw "file-too-large";
        }
        const target = new Uint8Array(Math.max(source.byteLength, end));
        target.set(source);
        target.set(buffer, off);
        this.#entry.source = target;
        touch(this.#entry);
        return BigInt(buffer.byteLength);
    }
    readDirectory() {
        if (!this.#entry?.dir) {
            throw "bad-descriptor";
        }
        return descriptorEntryStreamCreate(Object.entries(this.#entry.dir).sort(([a], [b]) => (a > b ? 1 : -1)));
    }
    sync() { }
    createDirectoryAt(path) {
        try {
            // Existence is checked against the literal entry (mkdir never follows
            // the final path component, even if it's a symlink).
            getChildEntry(this.#entry, path, false);
            throw "exist";
        }
        catch (error) {
            if (error !== "no-entry") {
                throw error;
            }
        }
        const [parent, name] = getParentEntry(this.#entry, path);
        parent.dir[name] = { dir: {} };
        touch(parent);
    }
    stat() {
        const { type, size } = describeEntry(this.#entry);
        return {
            type,
            linkCount: metadata(this.#entry).linkCount,
            size,
            dataAccessTimestamp: timeZero,
            dataModificationTimestamp: timeZero,
            statusChangeTimestamp: timeZero,
        };
    }
    statAt(pathFlags, path) {
        const entry = getChildEntry(this.#entry, path, pathFlags.symlinkFollow);
        const { type, size } = describeEntry(entry);
        return {
            type,
            linkCount: metadata(entry).linkCount,
            size,
            dataAccessTimestamp: timeZero,
            dataModificationTimestamp: timeZero,
            statusChangeTimestamp: timeZero,
        };
    }
    setTimesAt(pathFlags, path, _atime, mtime) {
        const entry = getChildEntry(this.#entry, path, pathFlags.symlinkFollow);
        if (mtime?.tag !== "no-change") {
            // Metadata is currently descriptor-local; touching the entry makes
            // the mutation visible through metadata hashes on newly opened handles.
            fileWriteBuffers.delete(entry);
            touch(entry);
        }
    }
    linkAt(oldPathFlags, oldPath, newDescriptor, newPath) {
        // Unlike open/stat, link never follows the final symlink unless the
        // caller explicitly asked for it via `symlink-follow`.
        const entry = getChildEntry(this.#entry, oldPath, oldPathFlags.symlinkFollow);
        if (entry.dir) {
            throw "not-permitted";
        }
        const [newParent, newName] = getParentEntry(descriptorGetEntry(unwrapDescriptor(newDescriptor)), newPath);
        if (newParent.dir[newName]) {
            throw "exist";
        }
        newParent.dir[newName] = entry;
        metadata(entry).linkCount++;
        touch(newParent);
    }
    openAt(pathFlags, path, openFlags, _flags) {
        const exclusiveCreate = !!(openFlags.create && openFlags.exclusive);
        const resolved = resolveEntry(this.#entry, lookupPath(this.#entry, path), !!pathFlags.symlinkFollow && !exclusiveCreate, !!openFlags.create);
        let childEntry = resolved.entry;
        if (childEntry && exclusiveCreate) {
            throw "exist";
        }
        if (!childEntry) {
            const { parent, name } = resolved;
            childEntry = parent.dir[name] = openFlags.directory
                ? { dir: {} }
                : { source: new Uint8Array() };
            touch(parent);
        }
        if (childEntry.symlink !== undefined) {
            // `symlink-follow` was unset and the final path component is a
            // symlink - matches opening with O_NOFOLLOW against a symlink.
            throw "loop";
        }
        if (openFlags.directory && !childEntry.dir) {
            throw "not-directory";
        }
        if (openFlags.truncate) {
            if (childEntry.dir) {
                throw "is-directory";
            }
            childEntry.source = new Uint8Array();
            touch(childEntry);
        }
        return descriptorCreate(childEntry);
    }
    readlinkAt(path) {
        // The literal entry, never resolved - readlink always reports the
        // immediate target, not what it ultimately points to.
        const entry = getChildEntry(this.#entry, path, false);
        if (entry.symlink === undefined) {
            throw "invalid";
        }
        if (entry.symlink.startsWith("/")) {
            throw "not-permitted";
        }
        return entry.symlink;
    }
    removeDirectoryAt(path) {
        const [parent, name] = getParentEntry(this.#entry, path);
        const entry = parent.dir?.[name];
        if (!entry) {
            throw "no-entry";
        }
        if (!entry.dir) {
            throw "not-directory";
        }
        if (Object.keys(entry.dir).length) {
            throw "not-empty";
        }
        delete parent.dir[name];
        metadata(entry).linkCount--;
        touch(parent);
    }
    renameAt(oldPath, newDescriptor, newPath) {
        const [oldParent, oldName] = getParentEntry(this.#entry, oldPath);
        const entry = oldParent.dir?.[oldName];
        if (!entry) {
            throw "no-entry";
        }
        const [newParent, newName] = getParentEntry(descriptorGetEntry(unwrapDescriptor(newDescriptor)), newPath);
        const replaced = newParent.dir[newName];
        if ((oldParent === newParent && oldName === newName) || replaced === entry) {
            return;
        }
        if (entry.dir && containsEntry(entry, newParent)) {
            throw "invalid";
        }
        if (replaced) {
            if (entry.dir && !replaced.dir) {
                throw "not-directory";
            }
            if (!entry.dir && replaced.dir) {
                throw "is-directory";
            }
            if (replaced.dir && Object.keys(replaced.dir).length > 0) {
                throw "not-empty";
            }
            metadata(replaced).linkCount--;
        }
        newParent.dir[newName] = entry;
        delete oldParent.dir[oldName];
        touch(oldParent);
        if (newParent !== oldParent) {
            touch(newParent);
        }
    }
    symlinkAt(oldPath, newPath) {
        // Matches the Node backend: guest-visible symlink targets are always
        // relative, since this sandboxed filesystem has no host-absolute root.
        if (oldPath.startsWith("/")) {
            throw "not-permitted";
        }
        const [parent, name] = getParentEntry(this.#entry, newPath);
        if (parent.dir[name]) {
            throw "exist";
        }
        parent.dir[name] = { symlink: oldPath };
        touch(parent);
    }
    unlinkFileAt(path) {
        const [parent, name] = getParentEntry(this.#entry, path);
        const entry = parent.dir?.[name];
        if (!entry) {
            throw "no-entry";
        }
        if (entry.dir) {
            throw "is-directory";
        }
        delete parent.dir[name];
        metadata(entry).linkCount--;
        touch(parent);
    }
    isSameObject(other) {
        return descriptorGetEntry(unwrapDescriptor(other)) === this.#entry;
    }
    metadataHash() {
        const value = metadata(this.#entry);
        return { upper: value.id, lower: value.version };
    }
    metadataHashAt(pathFlags, path) {
        const value = metadata(getChildEntry(this.#entry, path, pathFlags.symlinkFollow));
        return { upper: value.id, lower: value.version };
    }
    /**
     * Default advisory-locking implementation: a same-process reader/writer lock
     * keyed on the underlying entry. There's no real contention to wait out in a
     * single-threaded environment, so `lockShared`/`lockExclusive` don't block -
     * they throw `would-block` immediately when the lock isn't free, same as the
     * `tryLock*` variants report `false`.
     */
    tryLockShared() {
        const state = lockState(this.#entry);
        if (state.exclusiveHolder && state.exclusiveHolder !== this) {
            return false;
        }
        state.sharedHolders.add(this);
        return true;
    }
    tryLockExclusive() {
        const state = lockState(this.#entry);
        if (state.exclusiveHolder && state.exclusiveHolder !== this) {
            return false;
        }
        const otherReaders = state.sharedHolders.size - (state.sharedHolders.has(this) ? 1 : 0);
        if (otherReaders > 0) {
            return false;
        }
        state.sharedHolders.delete(this);
        state.exclusiveHolder = this;
        return true;
    }
    lockShared() {
        if (!this.tryLockShared()) {
            throw "would-block";
        }
    }
    lockExclusive() {
        if (!this.tryLockExclusive()) {
            throw "would-block";
        }
    }
    unlock() {
        const state = fileLocks.get(this.#entry);
        if (!state) {
            return;
        }
        state.sharedHolders.delete(this);
        if (state.exclusiveHolder === this) {
            state.exclusiveHolder = null;
        }
    }
}
const descriptorGetEntry = Descriptor.prototype._getEntry;
// @ts-expect-error - Deleting prototype method
delete Descriptor.prototype._getEntry;
const descriptorCreate = Descriptor._create;
// @ts-expect-error - Deleting static method
delete Descriptor._create;
/**
 * Well-known symbol a `BrowserFilesystemDescriptor` wrapper (e.g. the cross-tab-locking
 * `Proxy` from `OpfsFilesystemAdapter`) can implement to hand back the real descriptor it
 * wraps. `renameAt`/`linkAt`/`isSameObject` reach into a *second* descriptor argument's
 * private `#entry` field directly - private-field access bypasses `Proxy` traps and fails
 * its brand check against a wrapper, so a wrapper must be unwrapped via ordinary property
 * access (which a `Proxy` handles correctly) before that field access happens.
 */
export const UNWRAP_DESCRIPTOR = Symbol("browserFilesystemDescriptor.unwrap");
function unwrapDescriptor(descriptor) {
    let current = descriptor;
    for (;;) {
        const inner = current[UNWRAP_DESCRIPTOR];
        if (!inner || inner === current) {
            return current;
        }
        current = inner;
    }
}
/** Explicit ephemeral storage adapter for browser applications and tests. */
export class InMemoryFilesystemAdapter {
    getRoot(capability) {
        if (!capability.dir) {
            throw new TypeError("an in-memory preopen root must be a directory");
        }
        rootEntries.add(capability);
        return descriptorCreate(capability);
    }
}
