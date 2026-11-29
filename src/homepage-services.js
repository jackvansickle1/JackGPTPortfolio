import { Shield } from "lucide-react";

// Public descriptions only. Never add owner portfolio data or private screenshots.
export const serviceProjects = [
  {
    id: "trade",
    name: "Portfolio Research",
    subtitle: "Private, owner-only research workspace",
    icon: Shield,
    accent: "emerald",
    accessLabel: "Private / owner access",
    accessTone: "private",
    tags: ["Private", "Portfolio research", "Owner access", "ChatGPT sign-in"],
    summary: "An owner-only portfolio research workspace. This public case study describes the interface and access boundary, not portfolio data or investment results.",
    description: "Portfolio Research at trade.jackgpt.org is a private, owner-only research workspace with ChatGPT sign-in. It is not a recruiter demo or a public financial dashboard. This overview intentionally excludes account details, positions, balances, research recommendations, and private screenshots.",
    howItWorks: [
      "The owner signs in with ChatGPT; signing in does not grant public access to the workspace.",
      "The private interface organizes portfolio research, review context, and system evidence.",
      "Only this high-level description is public. Private portfolio information remains inside the owner workspace.",
    ],
    developed: [
      "Designed a compact research interface with section navigation, readable tables, and clear review states.",
      "Used tabular numbers, restrained emphasis, and explicit freshness and warning treatments.",
      "Kept public discovery separate from owner-only access and financial data.",
    ],
    tech: ["Research interface", "Responsive UI", "Owner-only access"],
    links: [{ label: "Owner sign-in only", href: "https://trade.jackgpt.org" }],
    screenshots: [],
    screenshotPolicy: "private",
  },
];

export const serviceAccessLinks = serviceProjects.map((project) => ({
  label: project.name,
  href: project.links[0].href,
  description: project.subtitle,
  accessLabel: project.accessLabel,
  accessTone: project.accessTone,
  note: "Owner-only workspace with ChatGPT sign-in. Not a public demo; no private portfolio data is shown here.",
}));

// The parent owns backend probes. Missing records deliberately stay unknown.
export const serviceStatuses = serviceProjects.map((project) => ({
  key: project.id,
  name: "Portfolio Research / sign-in gate",
  description: "No verified service check yet.",
  accessMode: "Private",
  accessNote: "Private / owner access. ChatGPT sign-in. Gate reachability only; private backend health is not assessed.",
  publicUrl: project.links[0].href,
  showEndpoint: false,
  latencyMs: null,
  httpStatus: "-",
  checkedAt: null,
  status: "unknown",
}));
