import { SITES_BOUNDARY_TARGETS, checkSitesBoundary } from "../../../lib/sites-boundary.js";

const SERVICE_TARGETS = [
  ...SITES_BOUNDARY_TARGETS,
  {
    key: "openwebui",
    name: "JackGPT AI Workspace",
    endpoint: "https://app.jackgpt.org/api/version",
    publicUrl: "https://app.jackgpt.org",
    description: "Workspace version endpoint only. No model request is made.",
  },
  {
    key: "office",
    name: "JackGPT Office page",
    endpoint: "https://office.jackgpt.org/",
    publicUrl: "https://office.jackgpt.org",
    description: "Office web page only; access and collector freshness unverified.",
    method: "GET",
  },
  {
    key: "images",
    name: "JackGPT Image Gen",
    endpoint: "https://images.jackgpt.org",
    publicUrl: "https://images.jackgpt.org",
    method: "GET",
    description: "Image studio page only. Generation is not tested.",
  },
  // Mesh admin and Moomoo are private. Public denial is not a liveness signal.
  {
    key: "jackgpt-search",
    name: "JackGPT Search",
    endpoint: "https://search.jackgpt.org/search?q=openai&categories=general&format=json",
    publicUrl: "https://search.jackgpt.org",
    method: "GET",
    minResults: 1,
    description: "Search response and presence of results.",
  },
  {
    key: "market-desk",
    name: "JackGPT Market Desk",
    endpoint: "https://market.jackgpt.org/health",
    publicUrl: "https://market.jackgpt.org",
    description: "Market Desk health endpoint, not individual quotes.",
  },
  {
    key: "casino",
    name: "JackGPT Casino",
    endpoint: "https://casino.jackgpt.org/health",
    publicUrl: "https://casino.jackgpt.org",
    description: "Casino health endpoint, not gameplay.",
  },
  {
    key: "kalshi-temperature-bot",
    name: "Kalshi Climate Desk",
    endpoint: "https://kalshi.jackgpt.org/health",
    publicUrl: "https://kalshi.jackgpt.org",
    description: "Public climate observations and market coverage.",
    readJsonStatus: true,
  },
  {
    key: "pearl-desk",
    name: "Pearl public feeds",
    endpoint: "https://pearl.jackgpt.org/health",
    publicUrl: "https://pearl.jackgpt.org",
    description: "Public Pearl network feeds, not miner or GPU health.",
    readJsonStatus: true,
  },
  {
    key: "salad-compute-node",
    name: "Salad worker report",
    endpoint: "https://salad.jackgpt.org/health",
    publicUrl: "https://salad.jackgpt.org",
    description: "Windows worker telemetry, not dashboard availability.",
    readJsonStatus: true,
  },
  {
    key: "minecraft",
    name: "Minecraft status relay",
    endpoint: "https://market.jackgpt.org/api/minecraft/health",
    publicUrl: "",
    showEndpoint: false,
    readJsonStatus: true,
    description: "Server report only. Player connections are not tested.",
  },
  {
    key: "website",
    name: "JackGPT Homepage",
    endpoint: "https://jackgpt.org",
    publicUrl: "https://jackgpt.org",
    description: "Portfolio homepage response.",
  },
  {
    key: "external-watchdog",
    name: "JackGPT Public Status",
    endpoint: "https://status.jackgpt.org/health",
    publicUrl: "https://status.jackgpt.org",
    description: "External status monitor, not individual services.",
    readJsonStatus: true,
  },
];

function buildTimeoutSignal(ms) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort("timeout"), ms);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId),
  };
}

async function checkOfficePage(response) {
  // The former Windows health relay is behind an unrelated access block.
  if (response.status !== 200 || response.redirected ||
      response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "text/html") return false;
  return /<title>Codex Office<\/title>/i.test(await response.text());
}

async function checkTarget(target) {
  if (target.key === "trade") {
    const gate = await checkSitesBoundary(target.key);
    // The expected 401 verifies the gate, never the private application.
    return gate.status === "online" ? { ...gate, status: "protected" } : gate;
  }
  if (target.maintenance) {
    return {
      ...target,
      status: "maintenance",
      httpStatus: "-",
      latencyMs: null,
      checkedAt: new Date().toISOString(),
    };
  }

  const startedAt = Date.now();
  const { signal, clear } = buildTimeoutSignal(6500);
  const isOffice = target.key === "office";
  const direct = isOffice || target.readJsonStatus;

  try {
    const fetchTarget = (method) =>
      fetch(target.endpoint, {
        method,
        // workerd supports manual, not error; do not follow redirects for health probes.
        redirect: "manual",
        credentials: "omit",
        signal,
        // Avoid Request.cache, which throws on older Pages compatibility dates.
        cf: direct ? { cacheTtlByStatus: { "100-599": -1 }, cacheEverything: false } : { cacheTtl: 20, cacheEverything: true },
        headers: {
          ...(direct ? { "cache-control": "no-cache, no-store", pragma: "no-cache" } : {}),
          accept: target.readJsonStatus || target.minResults ? "application/json" : "text/html,application/json;q=0.9,*/*;q=0.8",
          "user-agent": "jackgpt-status-probe",
        },
      });

    let response;
    const preferredMethod = target.readJsonStatus ? "GET" : target.method || "HEAD";

    if (preferredMethod === "HEAD") {
      try {
        response = await fetchTarget("HEAD");
        if (!response.ok && [405, 502, 503, 504].includes(response.status)) {
          response = await fetchTarget("GET");
        }
      } catch {
        response = await fetchTarget("GET");
      }
    } else {
      response = await fetchTarget(preferredMethod);
    }

    const latencyMs = Date.now() - startedAt;
    const httpStatus = response.status;
    let status =
      response.ok && !response.redirected
        ? latencyMs > 2000
          ? "degraded"
          : "online"
        : "offline";
    let description = target.description;
    let checkedAt;

    if (isOffice) {
      if (!await checkOfficePage(response)) status = "offline";
    } else if (target.readJsonStatus) {
      try {
        if (response.redirected || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw Error();
        const data = await response.json();
        const state = ["pearl-desk", "external-watchdog"].includes(target.key) && data.status === "ok" ? "online" : data.status;
        if (!["online", "degraded", "offline"].includes(state) ||
            ![200, 503].includes(response.status) || (state === "online" && !response.ok)) throw Error();
        if (target.key === "minecraft") {
          const stamp = data.checkedAt;
          if (typeof stamp !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)) throw Error();
          const [year, month, day] = stamp.slice(0, 10).split("-").map(Number);
          const now = Date.now();
          const age = now - Date.parse(stamp);
          if (!Number.isFinite(age) || day > new Date(Date.UTC(year, month, 0)).getUTCDate() ||
              age < -5000 || age > 180000) throw Error();
          checkedAt = new Date(Math.min(now, now - age)).toISOString();
        }
        if (state !== "online") status = state;
        if (target.key === "salad-compute-node" && state === "offline")
          description = "No current worker confirmation. Dashboard availability is separate.";
      } catch {
        status = "offline";
        description = "No valid current health report.";
      }
    }

    if (target.minResults) {
      try {
        const data = await response.clone().json();
        const resultCount = Array.isArray(data.results) ? data.results.length : 0;
        if (!response.ok || response.redirected) {
          status = "offline";
          description = "JackGPT Search functional probe failed.";
        } else if (resultCount < target.minResults) {
          status = "degraded";
          description = `JackGPT Search loaded but returned ${resultCount} result(s).`;
        } else if (status === "online") {
          description = `JackGPT Search returned ${resultCount} result(s).`;
        }
      } catch {
        status = "offline";
        description = "JackGPT Search functional probe did not return valid JSON.";
      }
    }

    return {
      ...target,
      status,
      httpStatus,
      latencyMs,
      description,
      checkedAt: checkedAt || new Date().toISOString(),
    };
  } catch (error) {
    return {
      ...target,
      status: "offline",
      httpStatus: "ERR",
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      description:
        error === "timeout" || String(error).includes("timeout")
          ? "Status probe timed out."
          : "Status probe failed.",
    };
  } finally {
    clear();
  }
}

export async function onRequestGet() {
  const checks = await Promise.all(SERVICE_TARGETS.map(checkTarget));

  return new Response(
    JSON.stringify(
      {
        services: checks,
        generatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=20, s-maxage=20, stale-while-revalidate=40",
      },
    },
  );
}
