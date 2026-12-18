const COMPANION_BACKEND_URL = "https://market.jackgpt.org/api/ecosystem-chat";
const MAX_QUESTION_CHARS = 900;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function timeoutSignal(ms) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort("timeout"), ms);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId),
  };
}

function cleanText(value) {
  return Array.from(String(value || ""), (character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127 ? " " : character;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text, words) {
  return words.some((word) => text.includes(word));
}

// Keep first-party product facts close to the links the visitor can actually use.
// Leave open-ended requests and follow-ups to the contextual assistant.
function projectGuide(question) {
  const q = question.trim().toLowerCase();
  if (/^(?:give me a 5-minute recruiter tour|walk me through the guided demo mode)[.!?]?$/.test(q) ||
      /\b(?:where (?:do|should|can) i start|five.minute tour|5.minute tour)\b/.test(q)) {
    return [
      "Start with a task, then check how the system handled it.",
      "1. In Market Desk, search WD (Walker & Dunlop). Compare the balance sheet with the research brief.",
      "2. Sign up at app.jackgpt.org and ask JackGPT 4.0 for a short answer with a source. Check the citation.",
      "3. Open the Ops case study and compare its monitoring design with the live service checks.",
    ].join("\n");
  }
  if (/\b(?:app\.jackgpt\.org|ai workspace|jackgpt (?:3\.1|3\.8|4\.0)|openwebui)\b/.test(q) &&
      /\b(?:model|default|version|try|sign up|signup|join|get started|access|use)\b/.test(q)) {
    return "JackGPT 4.0 is the only model in the AI Workspace at app.jackgpt.org. Choose Sign up on the sign-in page for a new account.\nTry the Market Desk walkthrough, or enable Web Search and ask which planet is largest, citing NASA. Open the source to check the answer.";
  }
  if (q === "what is new in the jackgpt ecosystem?") {
    return "JackGPT 4.0 now powers the AI Workspace at app.jackgpt.org. Try the six starter prompts, including a Market Desk walkthrough.\nThe homepage separates public availability from private access and worker telemetry. The Casino demo also checks blackjack stakes before dealing.";
  }
  if (q === "what should i inspect in market desk?" || q === "which demo best proves full-stack engineering?") {
    return "Open market.jackgpt.org and search WD (Walker & Dunlop). Change the chart period, inspect the financial statements, and check the research brief against the numbers.\nThe React interface uses a FastAPI backend that combines delayed quotes, company filings and news. Look at how missing data is labeled. The rating is the demo's own, not analyst consensus or investment advice.";
  }
  if (q === "explain the architecture map.") return fallbackAnswer("architecture map");
  if (/\b(?:moomoo|moo moo|opend|meshcentral|jackgpt mesh|salad|pearl|kalshi|minecraft)\b/.test(q) &&
      !/\b(?:compare|versus|vs|both)\b/.test(q)) {
    const topic = q.match(/\b(moomoo|moo moo|opend|meshcentral|jackgpt mesh|salad|pearl|kalshi|minecraft)\b/)[1];
    return fallbackAnswer(topic);
  }
  return null;
}

function guideReply(question, answer) {
  return Response.json({ app: "JackGPT Homepage Companion", source: "guide", question, answer,
    generatedAt: new Date().toISOString() }, { headers: jsonHeaders });
}

function fallbackAnswer(question) {
  const text = question.toLowerCase();

  if (hasAny(text, ["moomoo", "moo moo", "paper trader", "paper trading", "opend"])) {
    return "The Moomoo paper runner was retired. Reports are private. The project case study covers the original scheduler, gateway and risk controls.";
  }

  if (hasAny(text, ["5 minute", "five minute", "quick", "start", "first", "recommend", "where", "recruiter"])) {
    return [
      "Best recruiter path:",
      "1. Use Guided Demo Mode if you want the clean scripted tour. It orders the strongest proof points for a cold recruiter visit.",
      "2. Open Market Desk first. It is the strongest full product demo: React UI, FastAPI backend, public market data, financial statements, signals, news, AI analysis, stock-aware chat, and health checks.",
      "3. Open JackGPT AI Workspace next. It proves self-hosted LLM operations, branded product polish, web search, image generation, and Docker/Cloudflare infrastructure.",
      "4. Use Image Gen, Search, Kalshi Climate Desk, Pearl Desk, and the Ops case study to show GPU services, utility tooling, automation operations, telemetry, and reliability work.",
      "5. Check status.jackgpt.org, project cards, the architecture map, blog posts, and GitHub. Those prove operations discipline and recruiter-safe code.",
      "6. Read the Moomoo and Mesh case studies for historical context. Salad reports worker telemetry; Minecraft reports server status. Casino is a secondary demo.",
    ].join("\n");
  }

  if (hasAny(text, ["best project", "full-stack", "full stack", "strongest", "impressive", "prove", "skill"])) {
    return [
      "The strongest full-stack proof is Market Desk: it has a polished product UI, backend aggregation, health endpoints, external data fallbacks, AI-assisted analysis, and deployment through Docker/Cloudflare.",
      "For infrastructure, compare the JackGPT 4.0 workspace, Image Gen and Search. Kalshi and Pearl demonstrate public data coverage; Moomoo and Mesh are case studies only.",
    ].join("\n\n");
  }

  if (hasAny(text, ["public-safe", "public safe", "private", "secret", "safe to show", "valuable"])) {
    return [
      "Public examples include Market Desk, the JackGPT 4.0 workspace sign-in page, Image Gen, Search, Kalshi weather coverage, Pearl network feeds, and Casino.",
      "Restricted or intentionally redacted areas: secrets, credentials, tunnel tokens, private host paths, admin device controls, order IDs, profitable trading formulas, model weights, exact Kalshi/Moomoo trade details, and source screenshots that reveal valuable strategy code.",
      "Moomoo reports, Mesh and Ops are private. Salad reports worker telemetry separately from website availability.",
    ].join("\n\n");
  }

  if (hasAny(text, ["github", "code", "repo", "repository"])) {
    return [
      "Use the GitHub link on the homepage or visit https://github.com/jackvansickle1.",
      "Good recruiter read: compare the public repo structure with the live services. The repos are intentionally public-safe: useful demos, deployment templates, and implementation examples are visible, while secrets, credentials, order IDs, tunnel tokens, and valuable private trading strategy code stay private.",
    ].join("\n\n");
  }

  if (hasAny(text, ["guided demo", "demo mode", "tour mode", "scripted tour"])) {
    return [
      "Guided Demo Mode is the best self-serve path on jackgpt.org. It gives a recruiter the order I would narrate live: Market Desk, AI Workspace, Image Gen/Search, Kalshi/Pearl/Ops, then GitHub/contact.",
      "It also includes demo clip cards with the short story to tell while opening each flow.",
    ].join("\n\n");
  }

  if (hasAny(text, ["architecture", "map", "diagram", "stack", "system design"])) {
    return [
      "The Architecture Map explains JackGPT as four layers: visitor-facing product surfaces, Docker/FastAPI/OpenWebUI applications, AI/data dependencies, and operations monitoring.",
      "The important point: public pages show product behavior, uptime, sanitized metrics, screenshots, and architecture while private controls, credentials, account IDs, order rows, local paths, and strategy logic stay hidden.",
    ].join("\n\n");
  }

  if (hasAny(text, ["blog", "post", "writeup", "engineering note", "article"])) {
    return [
      "The blog on jackgpt.org has public-safe engineering notes about operating JackGPT like a product, building a self-hosted AI workspace, Market Desk's data/AI design, public-safe automation dashboards, and the Cloudflare external watchdog.",
      "The posts are meant to make the engineering choices legible to a recruiter without leaking private strategy or credentials.",
    ].join("\n\n");
  }

  if (hasAny(text, ["status.jackgpt", "public status", "external watchdog", "cloudflare watchdog", "outside monitor"])) {
    return [
      "status.jackgpt.org is the public Cloudflare-hosted external watchdog. It runs outside the home PC, checks public reachability and synthetic user journeys, and reports a sanitized status page.",
      "Private Ops remains behind Cloudflare Access and handles internal checks and repair actions. The public status page is the outside witness; Ops is the private control room.",
    ].join("\n\n");
  }

  if (hasAny(text, ["market", "stock", "finance", "ticker", "balance", "analysis", "signal"])) {
    return [
      "Market Desk is the main finance demo. Try NVDA, MSFT, AAPL, or another ticker.",
      "What to inspect: snapshot fields, advanced charting, financial statements, news, buy/sell signal analysis, AI rating, bull/bear cases, and the stock-aware chat. The important engineering story is graceful degradation: public data can be messy, so the app exposes source health and falls back instead of crashing.",
      "It is a research/demo tool, not investment advice.",
    ].join("\n\n");
  }

  if (hasAny(text, ["app", "chat", "jackgpt 4.0", "account", "sign", "openwebui", "workspace"])) {
    return [
      "app.jackgpt.org is the account-based JackGPT AI Workspace. Visitors can sign up from the sign-in page.",
      "JackGPT 4.0 is the only workspace model. The interface combines local inference, web search, image generation and conversation history.",
    ].join("\n\n");
  }

  if (hasAny(text, ["casino", "craps", "crapless", "bubble", "horse", "racing", "game"])) {
    return [
      "JackGPT Casino at casino.jackgpt.org is a secondary interactive UI demo.",
      "What to inspect: standard craps, crapless craps, bubble craps, blackjack, animated horse racing, shared bankroll, chips, sound, race/dice/card state, table-specific layouts, and mobile responsiveness. It is polished, but Market Desk and JackGPT AI Workspace are stronger recruiter starting points.",
    ].join("\n\n");
  }

  if (hasAny(text, ["search", "web search", "engine"])) {
    if (hasAny(text, ["power", "powered", "backend", "technical", "technically", "underlying"])) {
      return "JackGPT Search at search.jackgpt.org is the branded public search surface. At the backend level it is powered by SearXNG, wrapped in JackGPT branding and kept free of private configuration details.";
    }

    return "JackGPT Search at search.jackgpt.org is the branded public web-search endpoint. Recruiters can use it directly, and JackGPT services can use it as search context. Backend engine details stay quiet unless someone specifically asks for implementation internals.";
  }

  if (hasAny(text, ["image", "images", "video", "animate", "motion", "generate", "picture", "stable", "diffusion"])) {
    return "JackGPT Image Gen at images.jackgpt.org is the local GPU creative demo for text-to-image, text-to-video, and image-to-video generation. It uses a branded FastAPI surface over private Dockerized inference backends, metadata-strips uploaded source images, bounds public video jobs in a single-GPU queue, and coordinates video renders with Ollama, still-image work, Ops recovery, and idle-only mining. The AI Workspace also uses its still-image API.";
  }

  if (hasAny(text, ["pearl", "prl", "miner", "mining", "hashrate", "wallet", "gpu idle", "idle guard"])) {
    return [
      "Pearl Desk at pearl.jackgpt.org shows public network feeds.",
      "Inspect network and block data availability. A missing source can leave coverage incomplete.",
      "Earlier wallet and GPU monitoring screenshots are historical, not current mining reports.",
    ].join("\n\n");
  }

  if (hasAny(text, ["kalshi", "climate", "temperature", "trade", "trading", "position", "orders", "exit"])) {
    return [
      "Kalshi Climate Desk at kalshi.jackgpt.org shows weather observations and market coverage by city.",
      "Look for partial coverage and the freshness of the latest update.",
      "Earlier automation screenshots are historical. The public check does not verify trading activity.",
    ].join("\n\n");
  }

  if (hasAny(text, ["salad", "compute node", "bowl", "workload"])) {
    return [
      "The Salad page at salad.jackgpt.org reports Windows worker telemetry. Container jobs were retired.",
      "An offline worker report does not mean the website is down or establish the state of other workloads.",
    ].join("\n\n");
  }

  if (hasAny(text, ["minecraft", "mc.jackgpt", "paper", "server"])) {
    return "Minecraft status comes from a timestamped relay. It does not verify a player connection.";
  }

  if (hasAny(text, ["mesh", "admin", "remote", "device"])) {
    return "JackGPT Mesh is private. Its case study describes the original remote-management design, not a public demo.";
  }

  if (hasAny(text, ["docker", "cloudflare", "deploy", "infrastructure", "architecture", "how", "built"])) {
    return [
      "Architecture pattern: most services run in Docker or Docker Compose, publish a small health endpoint, and are routed through Cloudflare Tunnel on clean subdomains.",
      "Ops is private. Public checks are available at status.jackgpt.org.",
      "The homepage is the command center: it lists public endpoints, guided demo mode, project case studies, screenshots, architecture map, blog posts, live status, and GitHub. The design story is an operated ecosystem with monitoring, theming, restart policies, auto-repair hooks, external checks, and public-safe boundaries.",
    ].join("\n\n");
  }

  return [
    "Here is the useful way to evaluate JackGPT:",
    "1. Market Desk: best full-stack AI/finance product demo.",
    "2. JackGPT AI Workspace: self-hosted LLM operations, web search, image generation, and branded AI product polish.",
    "3. Image Gen and Search: fast self-hosted utility demos.",
    "4. Kalshi Climate Desk and Pearl Desk: weather coverage and public network feeds.",
    "5. Moomoo and Salad: historical monitoring design and the distinction between worker reports and page availability.",
    "6. Project cards, status, and GitHub: deeper case studies, uptime, and recruiter-safe code.",
    "7. Guided demo mode, architecture map, and blog posts: the self-serve explanation layer for recruiters.",
  ].join("\n");
}

function fallbackPayload(question, reason = "backend unavailable") {
  return {
    app: "JackGPT Homepage Companion",
    generatedAt: new Date().toISOString(),
    question,
    answer: fallbackAnswer(question),
    suggestions: [
      "Give me a 5-minute recruiter tour.",
      "Walk me through the guided demo mode.",
      "Explain the architecture map.",
      "Which demo best proves full-stack engineering?",
      "What should I inspect in Market Desk?",
      "What is new in the JackGPT ecosystem?",
    ],
    dependencies: {
      backend: {
        status: "degraded",
        message: `Using same-origin public-context fallback because the AI backend was ${reason}.`,
      },
      ollama: {
        status: "degraded",
        message: "AI companion backend was unavailable; no private data was exposed.",
      },
    },
  };
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      ...jsonHeaders,
      allow: "HEAD, POST, OPTIONS",
    },
  });
}

// This probe exercises only curated answers. It must never reserve inference.
export function onRequestHead() {
  const checks = [
    ["Which model does the AI workspace use?", /JackGPT 4\.0/],
    ["Give me a 5-minute recruiter tour.", /Walker & Dunlop/],
    ["What should I inspect in Market Desk?", /market\.jackgpt\.org/],
  ];
  const ready = checks.every(([question, expected]) => {
    const answer = projectGuide(question);
    return answer && expected.test(answer) && !/JackGPT 3\.|(?:mesh|moomoo|ops)\.jackgpt\.org/i.test(answer);
  });
  return new Response(null, {
    status: ready ? 204 : 503,
    headers: { "cache-control": "no-store", "x-guide-check": "curated-v1", allow: "HEAD, POST, OPTIONS" },
  });
}

export async function onRequestPost({ request }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ detail: "Request body must be JSON." }), {
      status: 400,
      headers: jsonHeaders,
    });
  }

  const question = cleanText(body?.question);
  if (!question) {
    return new Response(JSON.stringify({ detail: "Ask a question about JackGPT." }), {
      status: 400,
      headers: jsonHeaders,
    });
  }

  if (question.length > MAX_QUESTION_CHARS) {
    return new Response(
      JSON.stringify({ detail: `Questions are limited to ${MAX_QUESTION_CHARS} characters.` }),
      {
        status: 400,
        headers: jsonHeaders,
      },
    );
  }

  const direct = projectGuide(question);
  if (direct) return guideReply(question, direct);
  const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
  const { signal, clear } = timeoutSignal(19000);

  try {
    const response = await fetch(COMPANION_BACKEND_URL, {
      method: "POST",
      signal,
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "user-agent": "jackgpt-homepage-companion",
      },
      body: JSON.stringify({ question, messages }),
    });

    if (!response.ok) {
      return new Response(JSON.stringify(fallbackPayload(question, `unhealthy (${response.status})`)), {
        status: 200,
        headers: jsonHeaders,
      });
    }

    const data = await response.json();
    if (typeof data?.answer !== "string" || !data.answer.trim()) {
      return Response.json(fallbackPayload(question, "empty"), { headers: jsonHeaders });
    }
    if (/JackGPT 3\.(?:1|8)\b/i.test(data.answer)) {
      return guideReply(question, fallbackAnswer("JackGPT 4.0"));
    }
    if (/\b(?:moomoo|mesh)\.jackgpt\.org\b/i.test(data.answer)) {
      return guideReply(question, fallbackAnswer(question));
    }
    if (data.dependencies?.ollama?.status === "checking" ||
        data.dependencies?.ollama?.message?.startsWith("Answered instantly")) {
      return guideReply(question, data.answer);
    }
    return new Response(JSON.stringify(data), {
      headers: jsonHeaders,
    });
  } catch (error) {
    return new Response(JSON.stringify(fallbackPayload(question, error === "timeout" ? "timed out" : "unreachable")), {
      status: 200,
      headers: jsonHeaders,
    });
  } finally {
    clear();
  }
}
