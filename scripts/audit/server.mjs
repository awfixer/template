import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  brotliCompressSync,
  constants as zlibConstants,
  gzipSync,
} from 'node:zlib';

const ROOT = resolve(import.meta.dir, '../..');

async function isReachable(url) {
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    });
    await response.body?.cancel();
    return response.status < 500;
  } catch {
    return false;
  }
}

function killServer(child, signal) {
  try {
    child.kill(signal);
  } catch {
    // Already exited.
  }
}

async function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  killServer(child, 'SIGTERM');
  const exited = await Promise.race([
    child.exited.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 2000)),
  ]);
  if (!exited) {
    killServer(child, 'SIGKILL');
    await Promise.race([
      child.exited,
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);
  }
}

async function waitFor(url, child, timeoutMs = 45_000, spawnErrorOf = null) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const spawnError = spawnErrorOf?.();
    if (spawnError) {
      throw new Error(`Server failed to start: ${spawnError.message}`);
    }
    if (child && child.exitCode !== null) {
      throw new Error(`Server exited early with code ${child.exitCode}`);
    }
    if (await isReachable(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function pumpLogs(stream, onChunk) {
  if (!stream) return;
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        onChunk(decoder.decode(value, { stream: true }));
      }
    } catch {
      // Stream closed while shutting down.
    }
  })();
}

// Local `dist/server/node.js` / `vite preview` serve uncompressed responses;
// Cloudflare's edge serves brotli/gzip. Mirror edge compression so Lighthouse
// measures transfer sizes the way production does. Bun.serve handles the
// proxy; compression stays on node:zlib because Bun has no brotli helper.
function startCompressionProxy(upstream) {
  const upstreamUrl = new URL(upstream);
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      try {
        const url = new URL(request.url);
        const headers = new Headers(request.headers);
        headers.set('accept-encoding', 'identity');
        const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
        const upstreamResponse = await fetch(
          `${upstreamUrl.origin}${url.pathname}${url.search}`,
          {
            method: request.method,
            headers,
            redirect: 'manual',
            ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
          },
        );
        let body = new Uint8Array(await upstreamResponse.arrayBuffer());
        const responseHeaders = new Headers();
        upstreamResponse.headers.forEach((value, key) => {
          if (
            [
              'set-cookie',
              'content-encoding',
              'content-length',
              'transfer-encoding',
              'connection',
            ].includes(key)
          ) {
            return;
          }
          responseHeaders.set(key, value);
        });
        const setCookies = upstreamResponse.headers.getSetCookie?.() ?? [];
        for (const cookie of setCookies)
          responseHeaders.append('set-cookie', cookie);
        const contentType = responseHeaders.get('content-type') || '';
        if (
          /text|javascript|json|css|svg|xml/.test(contentType) &&
          body.byteLength > 200
        ) {
          const accepted = request.headers.get('accept-encoding') || '';
          if (accepted.includes('br')) {
            body = brotliCompressSync(body, {
              params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 },
            });
            responseHeaders.set('content-encoding', 'br');
            responseHeaders.set('vary', 'Accept-Encoding');
          } else if (accepted.includes('gzip')) {
            body = gzipSync(body, { level: 6 });
            responseHeaders.set('content-encoding', 'gzip');
            responseHeaders.set('vary', 'Accept-Encoding');
          }
        }
        responseHeaders.set('content-length', String(body.byteLength));
        return new Response(request.method === 'HEAD' ? null : body, {
          status: upstreamResponse.status,
          headers: responseHeaders,
        });
      } catch (error) {
        return new Response(String(error), {
          status: 502,
          headers: { 'content-type': 'text/plain' },
        });
      }
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    close: async () => {
      await server.stop(true);
    },
  };
}

/**
 * Uses AUDIT_URL when provided, otherwise starts the built production server
 * (`dist/server/node.js` under Bun) on AUDIT_PORT (default 4173). Both are
 * fronted with the brotli/gzip proxy so budgets are measured the same way in
 * either mode.
 */
export async function ensureServer() {
  const explicitUrl = process.env.AUDIT_URL;
  if (explicitUrl) {
    const upstream = explicitUrl.replace(/\/+$/, '');
    await waitFor(`${upstream}/`, null);
    const proxy = await startCompressionProxy(upstream);
    return {
      url: proxy.url,
      stop: async () => {
        await proxy.close();
      },
    };
  }

  const entry = resolve(ROOT, 'dist/server/node.js');
  if (!existsSync(entry) || !existsSync(resolve(ROOT, 'dist/client'))) {
    throw new Error(
      'No build output found. Run `bun run build` before the audit (or pass AUDIT_URL).',
    );
  }

  const port = Number(process.env.AUDIT_PORT || 4173);
  const serverUrl = `http://127.0.0.1:${port}`;
  let child = null;
  if (!(await isReachable(`${serverUrl}/`))) {
    let spawnError = null;
    let logs = '';
    try {
      // Spawn the Bun running this script — never `node` (blocked here).
      child = Bun.spawn([process.execPath, entry], {
        cwd: ROOT,
        env: {
          ...process.env,
          PORT: String(port),
          HOST: '127.0.0.1',
        },
        stdin: 'ignore',
        stdout: 'pipe',
        stderr: 'pipe',
      });
    } catch (error) {
      spawnError = error;
    }
    if (child) {
      pumpLogs(child.stdout, (chunk) => (logs += chunk));
      pumpLogs(child.stderr, (chunk) => (logs += chunk));
    }
    try {
      await waitFor(`${serverUrl}/`, child, 45_000, () => spawnError);
    } catch (error) {
      await stopServer(child);
      throw new Error(
        `${error.message}\n${spawnError ?? ''}\n${logs.slice(-2000)}`,
        {
          cause: error,
        },
      );
    }
  }

  let proxy;
  try {
    proxy = await startCompressionProxy(serverUrl);
  } catch (error) {
    // Don't orphan the server when the proxy can't bind.
    await stopServer(child);
    throw error;
  }
  return {
    url: proxy.url,
    stop: async () => {
      await proxy.close();
      await stopServer(child);
    },
  };
}
