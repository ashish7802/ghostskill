"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Cpu,
  DollarSign,
  Ghost,
  Lock,
  Shield,
  Terminal,
  Zap,
} from "lucide-react";

interface OverviewData {
  skills: Array<{
    category: string;
    slug: string;
    name: string;
    version: string;
    description: string;
    targetDomain: string;
    endpoints: Array<{
      path: string;
      methods: string[];
      require_human_approval: boolean;
      rate_limit?: string;
    }>;
  }>;
  agents: Array<{
    id: string;
    name: string;
    configPath: string;
    detected: boolean;
  }>;
  metrics: {
    totalRuns: number;
    successfulRuns: number;
    driftEvents: number;
    avgDurationMs: number;
    totalSavingsUsd: number;
  };
}

export default function StudioPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [installingSlug, setInstallingSlug] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadOverview = () => {
    fetch("/api/overview")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const copyCmd = (slug: string) => {
    navigator.clipboard?.writeText(`npx ghostskill add ${slug}`);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1500);
  };

  const installFromStudio = async (slug: string) => {
    setInstallingSlug(slug);
    try {
      const res = await fetch("/api/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const json = (await res.json()) as { ok?: boolean; skillName?: string; configuredAgents?: string[] };
      if (json.ok) {
        setStatusMsg(
          `Installed ${json.skillName} (${json.configuredAgents?.length ? json.configuredAgents.join(", ") : "local ~/.ghostskill"})`,
        );
      }
    } finally {
      setInstallingSlug(null);
    }
  };

  const toggleHitl = async (slug: string, endpointPath: string, current: boolean) => {
    await fetch("/api/firewall", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, endpointPath, requireHumanApproval: !current }),
    });
    loadOverview();
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
            <Ghost className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">GhostSkill Studio</h1>
            <p className="text-sm text-zinc-400">
              Zero-LLM-Cost Deterministic Compiler, Firewall & Registry Dashboard
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <code>npx ghostskill record https://app.example.com --name my-skill</code>
        </div>
      </header>

      {statusMsg && (
        <div className="mb-6 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* Metrics Strip */}
      <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Deterministic Runs</span>
            <Activity className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white">{data?.metrics.totalRuns ?? 0}</p>
          <p className="mt-1 text-xs text-emerald-400">$0.00 LLM token cost</p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Avg Execution Latency</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white">
            {data?.metrics.avgDurationMs ? `${data.metrics.avgDurationMs}ms` : "~300ms"}
          </p>
          <p className="mt-1 text-xs text-zinc-400">vs 20–60s vision browser agent</p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Estimated Savings</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-400">
            ${(data?.metrics.totalSavingsUsd ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-zinc-400">@ $1.40 saved per vision run</p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Self-Healed Drifts</span>
            <Cpu className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white">{data?.metrics.driftEvents ?? 0}</p>
          <p className="mt-1 text-xs text-zinc-400">Single-shot LLM patch & lock-in</p>
        </div>
      </section>

      {/* Architecture Pipeline */}
      <section className="mb-10 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          4-Pillar Compilation Pipeline
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {[
            { title: "1. Ghost Recorder", desc: "Playwright CDP capture + auth scrubbing" },
            { title: "2. Deterministic Compiler", desc: "runner.ts, skill.json, SKILL.md, MCP" },
            { title: "3. Firewall & Runtime", desc: "permissions.yaml + OS Keychain vault" },
            { title: "4. Self-Healing Engine", desc: "Single-shot repair on 400/404/422 drift" },
          ].map((step) => (
            <div key={step.title} className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
              <div className="font-medium text-indigo-300">{step.title}</div>
              <div className="mt-1 text-xs text-zinc-400">{step.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Registry & Firewall Board */}
        <section className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Shield className="h-5 w-5 text-indigo-400" />
              Verified Registry Skills & Firewall Policies
            </h2>
            <span className="text-xs text-zinc-400">{data?.skills.length ?? 0} skills</span>
          </div>
          <div className="space-y-4">
            {data?.skills.map((skill) => (
              <div
                key={skill.slug}
                className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{skill.name}</span>
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                        v{skill.version}
                      </span>
                      <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-300">
                        {skill.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">{skill.description}</p>
                    <p className="mt-1 text-xs text-zinc-500">Domain: {skill.targetDomain}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => installFromStudio(skill.slug)}
                      disabled={installingSlug === skill.slug}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {installingSlug === skill.slug ? "Installing..." : "1-Click Install"}
                    </button>
                    <button
                      onClick={() => copyCmd(skill.slug)}
                      className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                    >
                      {copiedSlug === skill.slug ? "Copied!" : `npx ghostskill add ${skill.slug}`}
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-zinc-800 pt-3">
                  {skill.endpoints.map((ep, idx) => (
                    <div
                      key={`${ep.path}-${idx}`}
                      className="flex flex-wrap items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 text-zinc-300">
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-emerald-300">
                          {ep.methods.join(",")}
                        </span>
                        <code className="text-zinc-300">{ep.path}</code>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-400">
                        <button
                          onClick={() => toggleHitl(skill.slug, ep.path, ep.require_human_approval)}
                          className={`flex items-center gap-1 rounded px-2 py-0.5 ${
                            ep.require_human_approval
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          {ep.require_human_approval ? "HITL On" : "HITL Off"}
                        </button>
                        {ep.rate_limit && <span>{ep.rate_limit}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Detected AI Agents */}
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Detected AI Agents</h2>
          <div className="space-y-3">
            {data?.agents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
              >
                <div>
                  <div className="font-medium text-white">{agent.name}</div>
                  <div className="mt-0.5 max-w-[200px] truncate text-xs text-zinc-500">
                    {agent.configPath}
                  </div>
                </div>
                <span
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                    agent.detected
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-zinc-800 text-zinc-500"
                  }`}
                >
                  {agent.detected && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {agent.detected ? "Detected" : "Not found"}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
