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

import{_ as J}from"./🟦️-G7j2Z3ah.js";import{s as Re,f as Ne,b as ye,e as Ve,d as Ue}from"./🟦️--b8GrhpH.js";import{u as re,T as O,g as ue,t as me,i as fe,P as R,v as ve,j as K,l as je,k as Ce,h as Be,n as j,o as Q}from"./🟦️-Cw0_xOjW.js";const ze="semio.os.directory.access-policy/v1",We=[{effect:"allow",roles:["authenticated"],actions:["space.create","preference.record","preference.read"]},{effect:"allow",roles:["admin"],actions:["space.create","space.rename","space.visibility","space.archive","space.delete","member.upsert","member.remove","invite.create","invite.revoke","document.announce"]},{effect:"allow",roles:["owner"],actions:["space.archive","space.delete"]},{effect:"allow",roles:["author"],actions:["space.rename","space.visibility","member.upsert","member.remove","invite.create","invite.revoke","document.announce","agent.delegate","document.read","document.write","document.check-in","artifact.create","blob.read","blob.write"]},{effect:"allow",roles:["spectator"],actions:["document.read","blob.read"]},{effect:"allow",roles:["share"],actions:["document.read"]},{effect:"allow",roles:["agent-reader"],actions:["document.read","blob.read"]},{effect:"allow",roles:["agent-editor"],actions:["document.announce","document.read","document.write","document.check-in","artifact.create","blob.read","blob.write"]},{effect:"deny",roles:["admin","owner","author","agent-editor"],actions:["document.write","document.check-in","artifact.create","blob.write"],spaceKinds:["archive"]}],Ke={schema:ze,grants:We},Fe={DirectoryAccessRoleV1:{enum:["admin","owner","author","spectator","share","authenticated","agent-reader","agent-editor"]},DirectoryAccessActionV1:{enum:["space.create","space.rename","space.visibility","space.archive","space.delete","member.upsert","member.remove","invite.create","invite.revoke","document.announce","document.read","document.write","document.check-in","artifact.create","blob.read","blob.write","agent.delegate","preference.record","preference.read"]},DirectoryAccessGrantV1:{properties:{spaceKinds:{items:{enum:["atelier","studio","archive"]}}}},DirectoryAccessPolicyV1:{properties:{schema:{const:"semio.os.directory.access-policy/v1"},grants:{minItems:1,maxItems:64}}}},F={$defs:Fe};function we(e,n,r=[]){if(e===null||typeof e!="object"||Array.isArray(e))throw new Error("access policy requires an object");const c=e;if(n.some(o=>!Object.hasOwn(c,o))||Object.keys(c).some(o=>!n.includes(o)&&!r.includes(o)))throw new Error("access policy fields differ from its schema");return c}function Z(e,n){if(!Array.isArray(e)||e.length===0||e.some(r=>typeof r!="string"||!n.includes(r))||new Set(e).size!==e.length)throw new Error("access policy choices must be known, nonempty and unique");return[...e]}function Ge(e){const n=we(e,["schema","grants"]),r=F.$defs.DirectoryAccessPolicyV1.properties;if(n.schema!==r.schema.const||!Array.isArray(n.grants)||n.grants.length<r.grants.minItems||n.grants.length>r.grants.maxItems)throw new Error("access policy schema or grant count is invalid");return{schema:"semio.os.directory.access-policy/v1",grants:n.grants.map(o=>{const u=we(o,["effect","roles","actions"],["spaceKinds"]);if(u.effect!=="allow"&&u.effect!=="deny")throw new Error("access policy effect is invalid");const f=Z(u.roles,F.$defs.DirectoryAccessRoleV1.enum),w=Z(u.actions,F.$defs.DirectoryAccessActionV1.enum);return{effect:u.effect,roles:f,actions:w,...Object.hasOwn(u,"spaceKinds")?{spaceKinds:Z(u.spaceKinds,F.$defs.DirectoryAccessGrantV1.properties.spaceKinds.items.enum)}:{}}})}}function Ye(e,n,r,c){let o=!1;for(const u of e.grants)if(!(!u.actions.includes(r)||!u.roles.some(f=>n.includes(f)))&&!(u.spaceKinds!==void 0&&c===void 0)){if(u.effect==="deny")return!1;o=!0}return o}const qe={operationRevealDelay:{anyOf:[{type:"integer",minimum:0,maximum:2e3,multipleOf:50},{type:"null"}],default:400}},He={DataClasses:{const:{appearance:"persistedShared",layout:"persistedLocalOnly",driverId:"persistedShared",customDrivers:"persistedShared",locale:"persistedShared",terminology:"persistedShared",operationRevealDelay:"persistedLocalOnly",themeId:"persistedShared",customThemes:"persistedShared",keybindingOverrides:"persistedShared",namedLayouts:"persistedShared"}}},Se={properties:qe,$defs:He},Xe=(()=>{const e=Se.properties.operationRevealDelay,n=e.anyOf.find(r=>r.type==="integer");if(n?.minimum===void 0||n.maximum===void 0||n.multipleOf===void 0)throw Error("operationRevealDelay declares no integer range in the ui-preferences schema");return Object.freeze({default:e.default,minimum:n.minimum,maximum:n.maximum,step:n.multipleOf})})(),Je=Se.$defs.DataClasses.const,Qe=JSON.parse('{"PreferenceKeys":{"$comment":"The one UiPreferences key each mutation writes; its data class is that key\'s (`../../../🎨️ui-preferences/🔣️.json` DataClasses).","const":{"setAppearance":"appearance","setLayout":"layout","setDriver":"driverId","setCustomDriver":"customDrivers","setLocale":"locale","setTerminology":"terminology","setOperationRevealDelay":"operationRevealDelay","setTheme":"themeId","setCustomTheme":"customThemes","setKeybindingOverride":"keybindingOverrides","setNamedLayout":"namedLayouts"}},"SetAppearance":{"type":"object","additionalProperties":false,"required":["mutation","appearance"],"properties":{"mutation":{"type":"string","const":"setAppearance","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"appearance":{"anyOf":[{"type":"string","enum":["system","light","dark"]},{"type":"null"}],"x-semio-ui":{"widget":"segmented","role":"value","label":{"en":"Appearance","de":"Erscheinungsbild"},"options":{"system":{"en":"System","de":"System"},"light":{"en":"Light","de":"Hell"},"dark":{"en":"Dark","de":"Dunkel"}},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Appearance","de":"Erscheinungsbild"}}},"SetLayout":{"type":"object","additionalProperties":false,"required":["mutation","layout"],"properties":{"mutation":{"type":"string","const":"setLayout","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"layout":{"anyOf":[{"type":"string","enum":["desktop","tablet"]},{"type":"null"}],"x-semio-ui":{"widget":"segmented","role":"value","label":{"en":"Layout","de":"Layout"},"options":{"desktop":{"en":"Desktop","de":"Desktop"},"tablet":{"en":"Tablet","de":"Tablet"}},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Layout","de":"Layout"}}},"SetDriver":{"type":"object","additionalProperties":false,"required":["mutation","driverId"],"properties":{"mutation":{"const":"setDriver","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"driverId":{"anyOf":[{"type":"string"},{"type":"null"}],"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Driver","de":"Treiber"},"description":{"en":"Id of the input driver; empty resets to the default.","de":"ID des Eingabetreibers; leer setzt auf den Standard zurück."},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Driver","de":"Treiber"}}},"SetCustomDriver":{"type":"object","additionalProperties":false,"required":["mutation","driverId","driver"],"properties":{"mutation":{"const":"setCustomDriver","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"driverId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Driver ID","de":"Treiber-ID"},"group":"identity","order":20}},"driver":{"anyOf":[{"$ref":"#/$defs/UiDriver"},{"type":"null"}],"x-semio-ui":{"role":"value","label":{"en":"Driver","de":"Treiber"},"group":"record","order":30}}},"x-semio-ui":{"label":{"en":"Custom driver","de":"Eigener Treiber"}}},"SetLocale":{"type":"object","additionalProperties":false,"required":["mutation","locale"],"properties":{"mutation":{"type":"string","const":"setLocale","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"locale":{"anyOf":[{"type":"string","enum":["en","de"]},{"type":"null"}],"x-semio-ui":{"widget":"segmented","role":"value","label":{"en":"Language","de":"Sprache"},"options":{"en":{"en":"English","de":"Englisch"},"de":{"en":"German","de":"Deutsch"}},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Language","de":"Sprache"}}},"SetTerminology":{"type":"object","additionalProperties":false,"required":["mutation","terminology"],"properties":{"mutation":{"const":"setTerminology","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"terminology":{"anyOf":[{"type":"string"},{"type":"null"}],"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Terminology","de":"Terminologie"},"description":{"en":"Terminology the shell names things with; empty resets it.","de":"Terminologie, mit der die Oberfläche Dinge benennt; leer setzt sie zurück."},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Terminology","de":"Terminologie"}}},"SetOperationRevealDelay":{"type":"object","additionalProperties":false,"required":["mutation","operationRevealDelay"],"properties":{"mutation":{"const":"setOperationRevealDelay","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"operationRevealDelay":{"anyOf":[{"type":"integer","minimum":0,"maximum":2000,"multipleOf":50},{"type":"null"}],"default":400,"x-semio-ui":{"widget":"stepper","role":"value","label":{"en":"Operation reveal delay","de":"Einblendeverzögerung für Vorgänge"},"description":{"en":"Milliseconds an operation must run before its progress and Cancel control appear; 0 shows them at once, empty restores the default.","de":"Millisekunden, die ein Vorgang laufen muss, bevor sein Fortschritt und Abbrechen erscheinen; 0 zeigt sie sofort, leer stellt den Standard wieder her."},"step":50,"unit":"ms","group":"shell","order":30}}},"x-semio-ui":{"label":{"en":"Operation reveal delay","de":"Einblendeverzögerung für Vorgänge"}}},"SetTheme":{"type":"object","additionalProperties":false,"required":["mutation","themeId"],"properties":{"mutation":{"const":"setTheme","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"themeId":{"anyOf":[{"type":"string"},{"type":"null"}],"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Theme","de":"Design"},"group":"shell","order":20}}},"x-semio-ui":{"label":{"en":"Theme","de":"Design"}}},"SetCustomTheme":{"type":"object","additionalProperties":false,"required":["mutation","themeId","theme"],"properties":{"mutation":{"const":"setCustomTheme","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"themeId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Theme ID","de":"Design-ID"},"group":"identity","order":20}},"theme":{"anyOf":[{"$ref":"#/$defs/UiTheme"},{"type":"null"}],"x-semio-ui":{"role":"value","label":{"en":"Theme","de":"Design"},"group":"record","order":30}}},"x-semio-ui":{"label":{"en":"Custom theme","de":"Eigenes Design"}}},"SetKeybindingOverride":{"type":"object","additionalProperties":false,"required":["mutation","controlId","keys"],"properties":{"mutation":{"const":"setKeybindingOverride","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"controlId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Control","de":"Steuerelement"},"description":{"en":"Id of the remappable control.","de":"ID des umbelegbaren Steuerelements."},"group":"keybinding","order":20}},"keys":{"anyOf":[{"type":"string"},{"type":"null"}],"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Key binding","de":"Tastenkürzel"},"description":{"en":"Chord such as Ctrl+Shift+Z; empty restores the default.","de":"Tastenkombination wie Strg+Umschalt+Z; leer stellt den Standard wieder her."},"group":"keybinding","order":30}}},"x-semio-ui":{"label":{"en":"Key binding","de":"Tastenkürzel"}}},"SetNamedLayout":{"type":"object","additionalProperties":false,"required":["mutation","appId","layoutId","layout"],"properties":{"mutation":{"const":"setNamedLayout","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Preference","de":"Einstellung"}}},"appId":{"type":"string","minLength":1,"x-semio-ui":{"widget":"text","role":"value","label":{"en":"App","de":"App"},"group":"identity","order":20}},"layoutId":{"type":"string","minLength":1,"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Layout ID","de":"Layout-ID"},"group":"identity","order":30}},"layout":{"anyOf":[{"$ref":"#/$defs/UserNamedLayout"},{"type":"null"}],"x-semio-ui":{"role":"value","label":{"en":"Named layout","de":"Benanntes Layout"},"group":"record","order":40}}},"x-semio-ui":{"label":{"en":"Named layout","de":"Benanntes Layout"}}},"UiDriver":{"type":"object","additionalProperties":false,"required":["driverId","label","config"],"properties":{"driverId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Driver ID","de":"Treiber-ID"},"group":"identity","order":10}},"label":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Label","de":"Bezeichnung"},"group":"identity","order":20}},"config":{"x-semio-ui":{"role":"value","label":{"en":"Configuration","de":"Konfiguration"},"group":"record","order":30}}}},"UiTheme":{"type":"object","additionalProperties":false,"required":["themeId","label","config"],"properties":{"themeId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Theme ID","de":"Design-ID"},"group":"identity","order":10}},"label":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Label","de":"Bezeichnung"},"group":"identity","order":20}},"config":{"x-semio-ui":{"role":"value","label":{"en":"Configuration","de":"Konfiguration"},"group":"record","order":30}}}},"UserNamedLayout":{"$comment":"Same shape as `../../../🎨️ui-preferences/🔣️.json` $defs.UserNamedLayout.","type":"object","additionalProperties":false,"required":["label","layout"],"properties":{"label":{"type":"string","minLength":1,"maxLength":256,"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Label","de":"Bezeichnung"},"group":"identity","order":10}},"layout":{"$ref":"#/$defs/WindowLayout","x-semio-ui":{"role":"value","label":{"en":"Window layout","de":"Fensterlayout"},"group":"record","order":20}}}},"WindowLayout":{"type":"object","additionalProperties":false,"required":["root"],"properties":{"root":{"oneOf":[{"$ref":"#/$defs/WindowLayoutStackNode"},{"$ref":"#/$defs/WindowLayoutSplitNode"}],"x-semio-ui":{"role":"value","label":{"en":"Root","de":"Wurzel"},"group":"record","order":10}}}},"WindowLayoutSplitNode":{"type":"object","additionalProperties":false,"required":["kind","axis","children"],"properties":{"kind":{"const":"split","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Kind","de":"Art"}}},"axis":{"enum":["horizontal","vertical"],"x-semio-ui":{"widget":"segmented","role":"value","label":{"en":"Direction","de":"Richtung"},"options":{"horizontal":{"en":"Horizontal","de":"Horizontal"},"vertical":{"en":"Vertical","de":"Vertikal"}},"group":"layout","order":10}},"size":{"type":"number","exclusiveMinimum":0,"maximum":1,"x-semio-ui":{"widget":"stepper","role":"value","label":{"en":"Size","de":"Größe"},"description":{"en":"Fraction of the parent split\'s extent.","de":"Anteil an der Ausdehnung des Elternknotens."},"step":0.05,"precision":2,"group":"layout","order":20}},"children":{"type":"array","items":{"oneOf":[{"$ref":"#/$defs/WindowLayoutStackNode"},{"$ref":"#/$defs/WindowLayoutSplitNode"}]},"x-semio-ui":{"role":"value","label":{"en":"Children","de":"Kinder"},"group":"record","order":30},"minItems":2}},"x-semio-ui":{"label":{"en":"Split","de":"Aufteilung"}}},"WindowLayoutStackNode":{"type":"object","additionalProperties":false,"required":["kind","children"],"properties":{"kind":{"const":"stack","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Kind","de":"Art"}}},"size":{"type":"number","exclusiveMinimum":0,"maximum":1,"x-semio-ui":{"widget":"stepper","role":"value","label":{"en":"Size","de":"Größe"},"description":{"en":"Fraction of the parent split\'s extent.","de":"Anteil an der Ausdehnung des Elternknotens."},"step":0.05,"precision":2,"group":"layout","order":20}},"activeWindowId":{"type":"string","minLength":1,"x-semio-ui":{"widget":"text","role":"value","label":{"en":"Active window","de":"Aktives Fenster"},"group":"layout","order":25}},"children":{"type":"array","items":{"$ref":"#/$defs/WindowLayoutWindowNode"},"x-semio-ui":{"role":"value","label":{"en":"Children","de":"Kinder"},"group":"record","order":30}}},"x-semio-ui":{"label":{"en":"Window stack","de":"Fensterstapel"}}},"WindowLayoutWindowNode":{"type":"object","additionalProperties":false,"required":["kind","windowKindId"],"properties":{"kind":{"const":"window","x-semio-ui":{"widget":"hidden","role":"discriminator","label":{"en":"Kind","de":"Art"}}},"windowKindId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Window kind","de":"Fensterart"},"group":"window","order":20}},"title":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Title","de":"Titel"},"group":"window","order":30}},"instanceId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Window instance","de":"Fensterinstanz"},"group":"window","order":40}},"templateId":{"type":"string","x-semio-ui":{"widget":"text","role":"value","label":{"en":"Template","de":"Vorlage"},"group":"window","order":50}},"corner":{"enum":["topLeft","topRight","bottomLeft","bottomRight"],"x-semio-ui":{"widget":"select","role":"value","label":{"en":"Corner","de":"Ecke"},"options":{"topLeft":{"en":"Top left","de":"Oben links"},"topRight":{"en":"Top right","de":"Oben rechts"},"bottomLeft":{"en":"Bottom left","de":"Unten links"},"bottomRight":{"en":"Bottom right","de":"Unten rechts"}},"group":"window","order":60}}}}}'),Ze={$defs:Qe},oe=Ze.$defs.PreferenceKeys.const;function et(e){return Je[oe[e.mutation]]}const tt={ComponentProfilePolicies:{const:{release:{directory:"dist/components/release",maximumBytes:1073741824,shipped:!0},prototype:{directory:"dist/components/prototype",maximumBytes:536870912,shipped:!1}}}},nt={$defs:tt},rt="🧾️receipt.json",Ee=Object.freeze(Object.fromEntries(Object.entries(nt.$defs.ComponentProfilePolicies.const).map(([e,n])=>[e,Object.freeze({directory:n.directory,maximumBytes:n.maximumBytes,shipped:n.shipped})])));Ee.release.maximumBytes;Ee.prototype.maximumBytes;const D=Re.$defs,C=D.TrustedPluginModuleBundleV1.properties,Pe=D.TrustedPluginModuleIndexEntryV1.properties,ot=C.schema.const,xe=D.TrustedPluginModuleIndexV1.properties.schema.const,pe=D.TrustedPluginModuleIndexEntryV1.properties.bundleByteLength.maximum,Ae=D.TrustedPluginModuleFileV1.properties.byteLength.maximum,it=D.TrustedPluginModuleIndexV1.properties.modules.maxItems,st="🔣️.json",at="🛂️.descriptor.semio",lt=rt,dt=D.PluginModuleIdentityV1.maxLength,ct=D.TrustedPluginModulePathV1.maxLength,ut=new RegExp(D.TrustedPluginModulePathV1.pattern,"u"),mt=C.moduleDirectory.maxLength,ft=new RegExp(C.moduleDirectory.pattern,"u"),pt=new RegExp(D.PluginModuleDigestV1.pattern,"u"),gt=C.files.minItems,ht=C.files.maxItems,yt=Pe.dependencies.maxItems,wt=Pe.dialectArtifactKinds.maxItems,bt=D.TrustedPluginModuleBundleV1.required,It=D.TrustedPluginModuleFileV1.required,vt=D.TrustedPluginModuleIndexV1.required,St=D.TrustedPluginModuleIndexEntryV1.required,E=e=>{throw new O(`trusted plugin module ${e}`)},De=new TextEncoder;function H(e,n){if(e===null||typeof e!="object"||Array.isArray(e))return E("record is not an object");const r=e;return Object.keys(r).sort().join("\0")!==[...n].sort().join("\0")?E("record fields differ from the schema"):r}function _(e){return typeof e=="string"&&e.length>0&&De.encode(e).length<=dt&&e.trim()===e}function Le(e){if(!_(e)||!e.startsWith("semio:"))return!1;const n=e.slice(6);return n.length>0&&!n.startsWith("-")&&!n.endsWith("-")&&!n.includes("--")&&/^[a-z0-9-]+$/u.test(n)}const T=e=>typeof e=="string"&&pt.test(e),Te=(e,n)=>typeof e=="number"&&Number.isSafeInteger(e)&&e>=1&&e<=n;function ge(e){return typeof e=="string"&&[...e].length<=ct&&ut.test(e)}function Et(e){const n=H(e,It);return!ge(n.path)||!Te(n.byteLength,Ae)||!T(n.sha256)||!T(n.blake3)?E("file record is invalid"):Object.freeze({path:n.path,byteLength:n.byteLength,sha256:n.sha256,blake3:n.blake3})}function Pt(e,n){const r=H(e,bt);if(r.schema!==ot||!_(r.pluginId)||!Le(r.packageId)||!_(r.version)||!T(r.sourceComponentSha256)||!T(r.sourceDescriptorByteSha256))return E("identity or schema is invalid");if(typeof r.moduleDirectory!="string"||[...r.moduleDirectory].length>mt||!ft.test(r.moduleDirectory)||!ge(r.entry))return E("directory or entry is not a canonical path");if(!Array.isArray(r.files)||r.files.length<gt||r.files.length>ht)return E("file count is out of bounds");const c=r.files.map(Et),o=`${r.moduleDirectory}/`,u=`${Ne}/`;if(c.some(w=>!w.path.startsWith(o)&&!w.path.startsWith(u)))return E("file lies outside its module directory and the vendor root");if(c.some((w,S)=>S>0&&re(c[S-1].path,w.path)>=0))return E("files are not in strictly ascending byte order");const f=w=>c.find(S=>S.path===`${o}${w}`);return r.entry!==`${o}${ye}`||!f(ye)||!f(st)?E("entry or JSON descriptor is missing"):f(at)?.sha256!==r.sourceDescriptorByteSha256?E("packed descriptor is not the package's own descriptor"):f(lt)?.sha256!==n.receiptSha256?E("component receipt is not the package's own receipt"):r.pluginId!==n.pluginId||r.packageId!==n.packageId||r.version!==n.version||r.sourceComponentSha256!==n.componentSha256||r.sourceDescriptorByteSha256!==n.descriptorByteSha256?E("was not derived from its package"):Object.freeze({schema:r.schema,pluginId:r.pluginId,packageId:r.packageId,version:r.version,sourceComponentSha256:r.sourceComponentSha256,sourceDescriptorByteSha256:r.sourceDescriptorByteSha256,moduleDirectory:r.moduleDirectory,entry:r.entry,files:Object.freeze(c)})}function xt(e){const n={schema:e.schema,pluginId:e.pluginId,packageId:e.packageId,version:e.version,sourceComponentSha256:e.sourceComponentSha256,sourceDescriptorByteSha256:e.sourceDescriptorByteSha256,moduleDirectory:e.moduleDirectory,entry:e.entry,files:e.files.map(r=>({path:r.path,byteLength:r.byteLength,sha256:r.sha256,blake3:r.blake3}))};return De.encode(`${JSON.stringify(n)}
`)}function he(e,n){if(e.byteLength===0||e.byteLength>pe)return E("manifest exceeds its bound");let r;try{r=JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(e))}catch{return E("manifest is not UTF-8 JSON")}const c=Pt(r,n),o=xt(c);return o.byteLength!==e.byteLength||o.some((u,f)=>u!==e[f])?E("manifest is not canonical"):c}function Oe(e){const n=H(e,vt);if(n.schema!==xe||!T(n.generationId)||!Array.isArray(n.modules)||n.modules.length>it)return E("index shape is invalid");const r=n.modules.map(c=>{const o=H(c,St),u=o.dependencies,f=o.dialectArtifactKinds;return!_(o.pluginId)||!Le(o.packageId)||!_(o.version)||!T(o.componentSha256)||!T(o.descriptorByteSha256)||!T(o.receiptSha256)||!T(o.bundleSha256)||!Te(o.bundleByteLength,pe)||!ge(o.entry)||!Array.isArray(u)||u.length>yt||!u.every(_)||new Set(u).size!==u.length||!Array.isArray(f)||f.length>wt||!f.every(_)||f.some((w,S)=>S>0&&re(f[S-1],w)>=0)||o.extendsPluginId!==null&&(!_(o.extendsPluginId)||!u.includes(o.extendsPluginId))?E("index entry is invalid"):Object.freeze({pluginId:o.pluginId,packageId:o.packageId,version:o.version,componentSha256:o.componentSha256,descriptorByteSha256:o.descriptorByteSha256,receiptSha256:o.receiptSha256,dependencies:Object.freeze([...u]),dialectArtifactKinds:Object.freeze([...f]),extendsPluginId:o.extendsPluginId,bundleSha256:o.bundleSha256,bundleByteLength:o.bundleByteLength,entry:o.entry})});return r.some((c,o)=>o>0&&re(r[o-1].pluginId,c.pluginId)>=0)?E("index is not in strictly ascending plugin order"):Object.freeze({schema:n.schema,generationId:n.generationId,modules:Object.freeze(r)})}const ie=e=>{throw new O(`plugin store ${e}`)};function At(e,n){if(e===null||typeof e!="object"||Array.isArray(e))return ie("record requires an object");const r=e;return Object.keys(r).length!==n.length||n.some(c=>!Object.hasOwn(r,c))?ie("record fields differ from its schema"):r}const Dt=e=>typeof e=="string"&&/^[0-9a-f]{64}$/u.test(e),se=ue.$defs.PluginModuleStoreRecordV1.properties.schema.const,Lt=ue.$defs.PluginModuleStoreRecordV1.required,Tt=ue.$defs.PluginModuleStoreRecordV1.properties.installedAtMs.maximum;function _e(e){const n=At(e,Lt);if(n.schema!==se||!Dt(n.generationId)||typeof n.installedAtMs!="number"||!Number.isSafeInteger(n.installedAtMs)||n.installedAtMs<0||n.installedAtMs>Tt)return ie("store record is invalid");const r=Oe({schema:xe,generationId:n.generationId,modules:[n.entry]});return Object.freeze({schema:se,generationId:n.generationId,entry:r.modules[0],installedAtMs:n.installedAtMs})}function Ot(e,n,r){return _e({schema:se,generationId:e,entry:n,installedAtMs:r})}class ke extends Error{name="PluginModuleStoreQuotaError"}function V(e){const n=`${e}${R.storeRoot}`;return Object.freeze({recordPrefix:`${n}/record/`,manifestPrefix:`${n}/manifest/`,blobPrefix:`${n}/blob/`,record:(r,c)=>`${n}/record/${r}/${c}`,manifest:r=>`${n}/manifest/${r}`,blob:r=>`${n}/blob/${r}`})}function ee(e,n,r){return`${R.serveRoute}/${e}/${n}/${r.split("/").map(encodeURIComponent).join("/")}`}async function Me(e){return e===void 0?null:new Uint8Array(await e.arrayBuffer())}async function Y(e,n){const r=V(n),c=[];for(const o of await e.keys())if(o.url.startsWith(r.recordPrefix))try{const u=_e(JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(await Me(await e.match(o.url)))));if(o.url!==r.record(u.generationId,u.entry.bundleSha256))throw new Error("record key differs from its content");c.push(u)}catch{await e.delete(o.url)}return c}async function q(e,n,r){const c=V(n),o=await Me(await e.match(c.manifest(r.entry.bundleSha256)));if(o===null||await me(o)!==r.entry.bundleSha256)return null;let u;try{u=he(o,fe(r.entry))}catch{return null}const f=[];for(const w of u.files)await e.match(c.blob(w.sha256))===void 0&&f.push(w);return Object.freeze({bundle:u,missing:Object.freeze(f)})}async function ae(e,n,r){return await e.match(V(n).blob(r))!==void 0}async function le(e,n,r,c){try{await e.put(n,new Response(r,{headers:{"content-type":c,"content-length":String(r.byteLength)}}))}catch(o){throw o instanceof Error&&(o.name==="QuotaExceededError"||/quota/iu.test(o.message))?new ke(`the plugin module store is full: ${o.message}`):o}}async function _t(e,n,r,c){if(!await ve(r,c))throw new Error(`plugin module file ${r.path} differs from its manifest`);await le(e,V(n).blob(r.sha256),c,"application/octet-stream")}async function kt(e,n,r,c){const o=V(n);if(await me(c)!==r.entry.bundleSha256)throw new Error("plugin module manifest differs from its content address");const u=he(c,fe(r.entry));for(const f of u.files)if(!await ae(e,n,f.sha256))throw new Error(`plugin module file ${f.path} is not stored`);await le(e,o.manifest(r.entry.bundleSha256),c,"application/json"),await le(e,o.record(r.generationId,r.entry.bundleSha256),new TextEncoder().encode(JSON.stringify(r)),"application/json")}async function Mt(e,n,r,c){const o=V(n),u=[],f=[],w=[],S=[];for(const b of await Y(e,n))b.generationId!==r&&await c(b)?(await e.delete(o.record(b.generationId,b.entry.bundleSha256)),u.push(o.record(b.generationId,b.entry.bundleSha256))):S.push(b);const x=new Set(S.map(b=>o.manifest(b.entry.bundleSha256))),A=new Set;for(const b of S){const N=await q(e,n,b);for(const k of N?.bundle.files??[])A.add(o.blob(k.sha256))}for(const b of await e.keys())b.url.startsWith(o.manifestPrefix)&&!x.has(b.url)?(await e.delete(b.url),f.push(b.url)):b.url.startsWith(o.blobPrefix)&&!A.has(b.url)&&(await e.delete(b.url),w.push(b.url));return Object.freeze({records:Object.freeze(u),manifests:Object.freeze(f),blobs:Object.freeze(w)})}const $t="/_semio/hub",de="/trusted-catalog/plugin-modules",Rt=4*1024*1024,Nt=1e4;async function $e(e,n,r){const c=Number(e.headers.get("content-length")??"0");if(c>n)throw new O(`trusted plugin module response declares ${c} bytes against ${n}`);const o=e.body?.getReader();if(!o)return new Uint8Array(await e.arrayBuffer());const u=[];let f=0;for(;;){const{done:x,value:A}=await o.read();if(x)break;if(f+=A.byteLength,f>n)throw await o.cancel(),new O(`trusted plugin module response exceeds ${n} bytes`);u.push(A),r(A.byteLength)}const w=new Uint8Array(f);let S=0;for(const x of u)w.set(x,S),S+=x.byteLength;return w}class ce extends O{}async function te(e,n,r,c=()=>{}){let o;try{o=await fetch(e,{signal:r})}catch(u){throw r.throwIfAborted(),new ce(`trusted plugin module ${e} failed before any answer: ${u instanceof Error?u.message:String(u)}`)}if(!o.ok){await o.body?.cancel();const u=`trusted plugin module ${e} answered HTTP ${o.status}`;throw j.transientStatuses.includes(o.status)?new ce(u):new O(u)}return $e(o,n,c)}function Vt(e,n){const r=Math.min(j.backoffMaxMs,j.backoffInitialMs*2**(e-1));return new Promise((c,o)=>{n.throwIfAborted();const u=setTimeout(()=>{n.removeEventListener("abort",f),c()},r),f=()=>{clearTimeout(u),o(n.reason)};n.addEventListener("abort",f,{once:!0})})}async function ne(e,n,r=()=>{}){for(let c=1;;c+=1)try{return await e()}catch(o){if(!(o instanceof ce)||c>=j.maxAttempts)throw o;r(c+1,j.maxAttempts),await Vt(c,n)}}function Ut(e,n,r){return`${e}${de}/${n}/${r.split("/").map(encodeURIComponent).join("/")}`}function jt(e){const n=e.now??(()=>Date.now()),r=new Set;let c=null;const o=()=>e.caches.open(R.name),u=()=>(c??=(async()=>{await e.serviceWorker.register(e.storeWorkerUrl,{type:"module",scope:"/"}),await e.serviceWorker.ready,!e.serviceWorker.controller&&await new Promise((m,g)=>{const h=setTimeout(()=>g(new Error("the plugin module store's service worker did not take control")),Nt);e.serviceWorker.addEventListener("controllerchange",()=>{clearTimeout(h),m()},{once:!0})})})(),c),f=m=>{r.has(m)||(r.add(m),e.locks.request(`${R.lockPrefix}${m}`,{mode:"shared"},()=>new Promise(()=>{})))},w=async(m,g)=>{await e.locks.request(R.storeLock,{mode:"exclusive"},()=>Mt(m,e.origin,g,h=>e.locks.request(`${R.lockPrefix}${h.entry.bundleSha256}`,{mode:"exclusive",ifAvailable:!0},t=>t!==null)))},S=async m=>{const g=await ne(()=>te(`${e.hubMount}${de}`,Rt,m),m);return Oe(JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(g)))},x=m=>(f(m.entry.bundleSha256),{moduleUrl:ee(m.generationId,m.entry.bundleSha256,m.entry.entry),rebuiltAt:n()}),A=async(m,g)=>{const h=await ne(()=>te(`${e.hubMount}${de}/${m.bundleSha256}`,pe,g),g);if(h.byteLength!==m.bundleByteLength||await me(h)!==m.bundleSha256)throw new O("trusted plugin module manifest differs from its content address");const t=he(h,fe(m));if(t.entry!==m.entry)throw new O("trusted plugin module entry differs from its index");return{manifestBytes:h,bundle:t}},b=async(m,g,h,t)=>{const s=[];for(const a of h.files)await ae(m,e.origin,a.sha256)||s.push(a);const i=s.reduce((a,y)=>a+y.byteLength,0);let l=0;t.onProgress?.({completedBytes:l,totalBytes:i});const d=[];for(const a of s){t.signal.throwIfAborted();let y;const p=l,I=await ne(()=>(l=p,te(Ut(e.hubMount,g.bundleSha256,a.path),Math.min(a.byteLength,Ae),t.signal,v=>{l+=v,t.onProgress?.({completedBytes:l,totalBytes:i,...y===void 0?{}:{retry:y}})})),t.signal,(v,P)=>{l=p,y={attempt:v,of:P},t.onProgress?.({completedBytes:l,totalBytes:i,retry:y})});if(y!==void 0&&t.onProgress?.({completedBytes:l,totalBytes:i}),!await ve(a,I))throw new O(`trusted plugin module file ${a.path} differs from its manifest`);d.push([a,I])}return d},N=async(m,g,h,t,s,i)=>{i.throwIfAborted();const l=Ot(g,h,n());try{await e.locks.request(R.storeLock,{mode:"exclusive"},async()=>{for(const[d,a]of s)await ae(m,e.origin,d.sha256)||await _t(m,e.origin,d,a);await kt(m,e.origin,l,t)})}catch(d){throw d instanceof ke&&e.onNotice({kind:"quota-exceeded",pluginId:h.pluginId}),d}return await e.persist?.().catch(()=>!1),l},k=async(m,g,h,t)=>{const{manifestBytes:s,bundle:i}=await A(h,t.signal);return N(m,g,h,s,await b(m,h,i,t),t.signal)},B=(m,g)=>async h=>{let t;try{t=await fetch(`${m}${h.path.split("/").map(encodeURIComponent).join("/")}`,{signal:g,cache:"no-store"})}catch{return g.throwIfAborted(),null}if(!t.ok)return await t.body?.cancel(),null;try{return await $e(t,h.byteLength,()=>{})}catch{return g.throwIfAborted(),null}},z=async(m,g,h)=>{const t=(await Y(m,e.origin)).find(i=>i.generationId===g&&i.entry.bundleSha256===h.bundleSha256),s=t?await q(m,e.origin,t):null;return{record:t,complete:t!==void 0&&s!==null&&s.missing.length===0}},U=async()=>Y(await o(),e.origin),M=async m=>{try{return await S(m)}catch{return m.throwIfAborted(),null}},X=(m,g)=>m.filter(h=>h.entry.pluginId===g).sort((h,t)=>t.installedAtMs-h.installedAtMs)[0];return{id:"hub",ready:u,async list(){const m=await M(new AbortController().signal);return(m?.modules.map(h=>({generationId:m.generationId,entry:h}))??(await U()).map(h=>({generationId:h.generationId,entry:h.entry}))).map(({generationId:h,entry:t})=>({pluginId:t.pluginId,moduleUrl:ee(h,t.bundleSha256,t.entry),dependencies:t.dependencies.map(s=>({pluginId:s}))}))},async ownerOfDialect(m){return((await M(new AbortController().signal))?.modules??(await U()).map(t=>t.entry)).find(t=>t.dialectArtifactKinds.includes(m))?.pluginId},catalog:M,async installProgram(m,g,h,t){try{await u()}catch(d){throw new K("hub",g.pluginId,d instanceof Error?d.message:String(d))}const s=await o(),i=await z(s,m,g);let l="store";if(!i.complete){const{manifestBytes:d,bundle:a}=await A(g,t.signal),y=h===null?null:je(h,a.entry),p=a.files.reduce((P,$)=>P+$.byteLength,0);let I=0;const v=await Ce({bundle:a,storedComplete:!1,readLocal:y===null?null:B(y,t.signal),signal:t.signal,onVerified:P=>{I+=P,t.onProgress?.({completedBytes:I,totalBytes:p})}});i.record&&e.onNotice({kind:"reinstalling",pluginId:g.pluginId}),l=v.source,await N(s,m,g,d,v.source==="local"?v.files:await b(s,g,a,t),t.signal)}return await w(s,m),f(g.bundleSha256),Object.freeze({programId:Be(g.pluginId,g.bundleSha256),pluginId:g.pluginId,generationId:m,bundleSha256:g.bundleSha256,moduleUrl:ee(m,g.bundleSha256,g.entry),source:l})},async acquireModule(m,g,h){try{await u()}catch(p){throw new K("hub",m,p instanceof Error?p.message:String(p))}const t=await o(),s=await Y(t,e.origin),i=await M(h.signal);if(i===null){const p=X(s,m),I=p?await q(t,e.origin,p):null;if(p&&I&&I.missing.length===0)return x(p);throw new K("hub",m,"the hub index is unreachable and this device holds no complete copy")}const l=i.modules.find(p=>p.pluginId===m);if(!l)throw new K("hub",m,`generation ${i.generationId} carries no plugin module for it`);const d=s.find(p=>p.generationId===i.generationId&&p.entry.bundleSha256===l.bundleSha256),a=d?await q(t,e.origin,d):null;if(d&&a&&a.missing.length===0)return await w(t,i.generationId),x(d);d&&e.onNotice({kind:"reinstalling",pluginId:m});const y=await k(t,i.generationId,l,h);return await w(t,i.generationId),x(y)},subscribe(){return()=>{}}}}const Ct=""+new URL("🟦️-CKb5oY6u.js",import.meta.url).href,Bt="transaction.already-applied",zt=4,be=[500,1e3,2e3,4e3],G="local";function Wt(e,n){return n.filter(r=>r.slot===e.slot).length===1?e.slot:`${e.slot}:${e.childId}`}function Kt(e,n){return n.length===0||e===null||typeof e!="object"?e:Object.fromEntries([...Object.entries(e),...n.flatMap(r=>Object.entries(r.value!==null&&typeof r.value=="object"?r.value:{}).map(([c,o])=>[`${Wt(r,n)}/${c}`,o]))])}async function Ie(e,n){if(n.length===0)return e;const r=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(n)));return`${e}:${Array.from(new Uint8Array(r,0,8),c=>c.toString(16).padStart(2,"0")).join("")}`}async function Ft(e,n){const r=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(`${e}\0${n}`));return`artifact-${Array.from(new Uint8Array(r,0,16),c=>c.toString(16).padStart(2,"0")).join("")}`}const Gt=["transaction.unknown-mutation","transaction.member-rejected"];function Yt(e){const n=async t=>(await Promise.all(t.map(async i=>{const l=await e.identity(i).catch(()=>null);return l===null?null:{instance:i,...l}}))).filter(i=>i!==null),r=(t,s)=>`${t??G}\0${s}`,c=async(t,s)=>{const i=(await n(e.instances())).filter(l=>l.documentId===s&&(t===void 0||l.instance.spaceId===t));return i.find(l=>l.instance.writable)??i[0]},o=new Map,u=new Map,f=new Map,w=new Map,S=(t,s)=>{u.delete(t),s.unwatch?.(),w.set(t,e.release(s.instance).catch(()=>{}).finally(()=>w.delete(t)))},x=()=>{let t=[...u.values()].filter(s=>!s.shared).length;for(const[s,i]of u)if(!(i.unsaved||f.has(s)))if(i.shared)e.unsent(i.instance)?i.unwatch??=e.subscribe(i.instance,()=>{e.unsent(i.instance)||x()}):S(s,i);else{if(t<=zt)continue;t-=1,S(s,i)}},A=(t,s)=>{const i=r(t,s);f.set(i,(f.get(i)??0)+1);const l=u.get(i);l!==void 0&&(u.delete(i),u.set(i,l));let d=!1;return()=>{if(d)return;d=!0;const a=f.get(i)-1;a>0?f.set(i,a):f.delete(i),x()}},b=async(t,s)=>{for(let i=0;;i++){const l=await e.openShared(t,s);if(l!=="offline"||i>=be.length)return l;await e.pause(be[i],s),s.throwIfAborted()}},N=(t,s,i)=>{const l=new AbortController,d={waiting:0,controller:l,result:Promise.resolve("")};return d.result=i(l.signal).then(async a=>{if(typeof a=="string")return a;u.set(t,{instance:a,unsaved:!1,shared:s});const y=(await n([a]))[0]??(s?"session":"closed");return f.has(t)||x(),y}).finally(()=>o.delete(t)),o.set(t,d),d},k=async(t,s,i,l)=>{const d=r(t,s);await w.get(d);const a=await c(t,s);if(a!==void 0)return a;const y=t!==void 0&&t!==G;if(y?i===void 0:!e.closed().some(P=>P.documentId===s))return"closed";await l.opening(),l.signal.throwIfAborted();const p=o.get(d)??N(d,y,P=>y?b({spaceId:t,artifactId:s,kind:i},P):e.open(s));p.waiting+=1;let I;const v=new Promise((P,$)=>{I=()=>$(l.signal.reason)});l.signal.addEventListener("abort",I,{once:!0});try{return await Promise.race([p.result,v])}finally{l.signal.removeEventListener("abort",I),p.waiting-=1,p.waiting===0&&l.signal.aborted&&p.controller.abort()}},B=async(t,s)=>Ie(s,await e.children(t)),z=async(t,s)=>{if(t.pin!=="live")return{artifact:t,revision:s.revision,content:await e.content(s.instance,t.pin.checkpoint)};const i=await e.children(s.instance);return{artifact:t,revision:await Ie(s.revision,i),content:Kt(await e.content(s.instance,void 0),i)}};let U=Promise.resolve();const M=(t,s)=>({mutationId:t.mutationId,artifactId:t.artifactId,code:Gt.includes(s)?"invalid":"conflict",reason:s}),X=async(t,s)=>{if(s.mutation!==void 0)return[[s.mutationId,{...s.inputs,mutation:s.mutation}]];const i=Object.keys(s.inputs);if(i.length===0)return[];const l=(await e.describe(t)).initial??[],d=i.find(a=>!l.some(y=>y.name===a));return d!==void 0?`unknown-input:${d}`:l.filter(a=>i.includes(a.name)).map(a=>[`${s.mutationId}/${a.name}`,{mutation:a.mutation,[a.argument]:s.inputs[a.name]}])},m=async(t,s)=>{const{mutationId:i}=t,l=await Ft("local",i);if(await c(G,l)!==void 0||e.closed().some(p=>p.documentId===l))return{mutationId:i,artifactId:l,duplicate:!0};const a=await e.spawn(t.kind,t.name??t.kind);if(typeof a=="string")return{mutationId:i,code:"unavailable",reason:a};let y=!1;try{const p=await e.claim(a,l);if(p!==null)return{mutationId:i,code:"unavailable",reason:p};const I=await X(a,t);if(typeof I=="string")return{mutationId:i,code:"invalid",reason:I};for(const[P,$]of I){const L=await e.apply(a,P,$);if(L!==null)return M(t,L)}s.throwIfAborted(),await e.keep(a,s),y=!0;const v=await e.identity(a);return v===null?{mutationId:i,code:"unavailable",reason:"create"}:{mutationId:i,artifactId:l,revision:await B(a,v.revision),duplicate:!1}}finally{y||await e.discard(a)}},g=async(t,s)=>{const{mutationId:i,artifactId:l}=t;if(t.mutation===void 0)return{mutationId:i,artifactId:l,code:"invalid"};const d=A(t.spaceId,l);try{const a=await k(t.spaceId,l,t.kind,s);if(typeof a=="string")return{mutationId:i,artifactId:l,code:"unavailable",reason:a};if(!a.instance.writable)return{mutationId:i,artifactId:l,code:"missing-right"};const y=await e.apply(a.instance,i,{...t.inputs,mutation:t.mutation});if(y!==null&&y!==Bt)return M(t,y);const p=u.get(r(t.spaceId,l));(y===null||p?.unsaved)&&(p!==void 0&&(p.unsaved=!0),await e.publish(a.instance,s.signal),p!==void 0&&(p.unsaved=!1));const I=await B(a.instance,(await e.identity(a.instance))?.revision??a.revision);return{mutationId:i,artifactId:l,revision:I,duplicate:y!==null}}finally{d()}};return{describe:async(t,s)=>{const i=async(a,y,p)=>({kind:y,title:p,...await e.describe(a)});if(t.artifact!==void 0){const{spaceId:a,artifactId:y,kind:p}=t.artifact,I=A(a,y);try{const v=await k(a,y,p,s);if(typeof v=="string")throw new Q("unavailable",v);return await i(v.instance,v.instance.kind,v.instance.name)}finally{I()}}const l=e.instances().find(a=>a.kind===t.kind&&a.writable);if(l!==void 0)return i(l,t.kind,e.title(t.kind));const d=await e.spawn(t.kind,e.title(t.kind));if(typeof d=="string")throw new Q("unavailable",d);try{return await i(d,t.kind,e.title(t.kind))}finally{await e.discard(d)}},kinds:async()=>e.creatable(),async list(t){const i=[...(await n(e.instances().filter(d=>t===void 0||d.spaceId===t))).map(({instance:d,documentId:a})=>({...d,documentId:a})),...e.closed().filter(d=>t===void 0||d.spaceId===t)],l=new Set;return i.filter(d=>!l.has(d.documentId)&&l.add(d.documentId)!==void 0).map(d=>({artifact:{$schema:"artifact",spaceId:d.spaceId,artifactId:d.documentId,kind:d.kind,pin:"live"},name:d.name,writable:d.writable}))},async read(t,s,i){const l=A(t.spaceId,t.artifactId);let d,a;try{const L=await k(t.spaceId,t.artifactId,t.kind,i);if(typeof L=="string")throw new Q("unavailable",L);d=L,a=await z(t,d)}catch(L){throw l(),L}if(s===null||t.pin!=="live")return l(),{snapshot:a,stop(){}};let y=a.revision,p=!1,I=!1,v=!1;const P=async()=>{if(I){v=!0;return}I=!0;do{v=!1;const L=await e.identity(d.instance).catch(()=>null);if(p||L===null||L.documentId!==d.documentId)continue;const W=await z(t,{...d,revision:L.revision}).catch(()=>null);p||W===null||W.revision===y||(y=W.revision,s(W))}while(v&&!p);I=!1},$=e.subscribe(d.instance,()=>{P()});return P(),{snapshot:a,stop(){p=!0,$(),l()}}},mayWrite:async t=>{if(t.op==="create")return!0;const s=await c(t.spaceId,t.artifactId);return s!==void 0?s.instance.writable:t.spaceId!==void 0&&t.spaceId!==G?e.mayShare(t.spaceId):e.closed().find(i=>i.documentId===t.artifactId)?.writable!==!1},write(t,s){const i=U.then(async()=>{const l=[],d=t.filter(a=>a.op==="update").map(a=>A(a.spaceId,a.artifactId));try{for(const a of t){if(s.signal.aborted)break;const y=await(a.op==="create"?m(a,s.signal):g(a,s)).catch(()=>s.signal.aborted?null:{mutationId:a.mutationId,artifactId:a.artifactId,code:"unavailable"});if(y===null)break;l.push(y),await s.progress(l.length,t.length)}return l}finally{for(const a of d)a()}});return U=i.catch(()=>{}),i}}}const qt=e=>`This build does not include the ${e} engine, so this content cannot be opened here. / Diese Ausgabe enthält die ${e}-Engine nicht, daher lässt sich dieser Inhalt hier nicht öffnen.`,Ht=e=>()=>Promise.reject(new Error(qt(e))),Xt=Object.freeze({surface:()=>J(()=>import("./framework_surface-DcbDlPgE.js"),[],import.meta.url),flow:Ht("flow"),editor:()=>J(()=>import("./framework_editor-CWGKKRWv.js"),[],import.meta.url),nodeGraph:()=>J(()=>import("./framework_os_node_graph-CDuQ8V5N.js"),[],import.meta.url)}),Jt=Ge(Ke),Qt=Object.freeze({knows:e=>e in oe,keyOf:e=>oe[e.mutation],dataClassOf:et}),Zt=Xe,en=Object.freeze({admit:Ue,catalogOf:Ve}),tn=Object.freeze({hubPluginSource:({onNotice:e})=>typeof navigator<"u"&&"serviceWorker"in navigator&&typeof caches<"u"&&"locks"in navigator?jt({hubMount:$t,storeWorkerUrl:Ct,origin:globalThis.location.origin,onNotice:e,caches,locks:navigator.locks,serviceWorker:navigator.serviceWorker,persist:()=>navigator.storage?.persist?.()??Promise.resolve(!1)}):null}),nn=Object.freeze({permitsDocumentWrite:e=>Ye(Jt,[e],"document.write")});function an(e={}){return Object.freeze({...e,catalogAdmission:en,pluginDistribution:tn,documentAccess:nn,artifactAccess:Yt,preferenceVocabulary:Qt,operationRevealDelay:Zt,wasmBindings:Xt})}export{Zt as OPERATION_REVEAL_DELAY_BOUNDS_V1,Qt as UI_PREFERENCE_VOCABULARY_V1,an as createFrameworkOsHostPortsV1};
