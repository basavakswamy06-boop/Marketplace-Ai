import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Download,
  Loader2,
  Lock,
  Play,
  Plus,
  Power,
  Sparkles,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { ConnectedChannelsCard } from "../components/ConnectedChannelsCard";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { buildN8nWorkflowJson } from "../data/n8nWorkflowTemplate";
import { generateAutonomousWhatsAppMessageWithFirebaseAI } from "../services/firebaseAiClient";
import type { N8nAgentConfig, N8nAgentRunLog } from "../types";

export const AutomationStudioScreen: React.FC = () => {
  const {
    shop,
    products,
    customers,
    language,
    planInfo,
    incrementUsage,
    navigate,
    showToast,
  } = useApp();
  const { user, getIdToken } = useAuth();

  const storageScope = user?.uid || "demo";
  const agentsKey = `marketmate_n8n_agents_${storageScope}`;
  const logsKey = `marketmate_n8n_logs_${storageScope}`;

  const [agents, setAgents] = useState<N8nAgentConfig[]>(() => {
    try {
      const saved = localStorage.getItem(agentsKey);
      if (saved) return JSON.parse(saved) as N8nAgentConfig[];
    } catch {
      // ignore
    }
    return [
      {
        id: "agent-daily-special",
        name: "Daily Fresh Special Agent",
        goal: "Highlight our top fresh item with a warm greeting and easy WhatsApp reply CTA",
        audience: "All Consented",
        cadence: "Daily",
        scheduleTime: "11:00",
        webhookUrl: "",
        active: true,
      },
    ];
  });

  const [logs, setLogs] = useState<N8nAgentRunLog[]>(() => {
    try {
      const saved = localStorage.getItem(logsKey);
      if (saved) return JSON.parse(saved) as N8nAgentRunLog[];
    } catch {
      // ignore
    }
    return [];
  });

  const [runningId, setRunningId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [exportAgent, setExportAgent] = useState<N8nAgentConfig | null>(null);

  // Create form state
  const [newName, setNewName] = useState("");
  const [newGoal, setNewGoal] = useState(
    "Promote today's best-seller and invite pre-orders via WhatsApp"
  );
  const [newAudience, setNewAudience] =
    useState<N8nAgentConfig["audience"]>("All Consented");
  const [newCadence, setNewCadence] =
    useState<N8nAgentConfig["cadence"]>("Daily");
  const [newTime, setNewTime] = useState("11:00");
  const [newWebhook, setNewWebhook] = useState("");
  const [newSecret, setNewSecret] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(agentsKey, JSON.stringify(agents));
    } catch {
      // ignore
    }
  }, [agents, agentsKey]);

  useEffect(() => {
    try {
      localStorage.setItem(logsKey, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs, logsKey]);

  const isUnlocked = planInfo.n8nAutomation;

  const resolveRecipients = (audience: N8nAgentConfig["audience"]) => {
    const consented = customers.filter((c) => c.whatsappOk);
    if (audience === "All Consented") return consented;
    const tag = audience === "Regulars" ? "Regular" : audience;
    return consented.filter((c) => c.tag === tag);
  };

  const handleCreateAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) {
      navigate("billing");
      return;
    }
    if (!newName.trim()) return;
    const created: N8nAgentConfig = {
      id: `agent-${Date.now()}`,
      name: newName.trim(),
      goal: newGoal.trim() || "Promote fresh shop specials",
      audience: newAudience,
      cadence: newCadence,
      scheduleTime: newTime || "11:00",
      webhookUrl: newWebhook.trim(),
      webhookSecret: newSecret.trim() || undefined,
      active: true,
    };
    setAgents((prev) => [created, ...prev]);
    setNewName("");
    setNewWebhook("");
    setNewSecret("");
    setShowCreate(false);
    showToast("n8n WhatsApp AI Agent created!");
  };

  const handleRunAgentNow = async (agent: N8nAgentConfig) => {
    if (!isUnlocked) {
      showToast("n8n WhatsApp Autopilot requires the Growth Plan.");
      navigate("billing");
      return;
    }

    setRunningId(agent.id);
    try {
      let message = "";
      try {
        message = await generateAutonomousWhatsAppMessageWithFirebaseAI({
          agentName: agent.name,
          goal: agent.goal,
          audience: agent.audience,
          shopName: shop.shopName,
          businessType: shop.businessType,
          location: shop.location,
          products,
          language,
        });
        incrementUsage("ai");
      } catch {
        const featured = products[0];
        message = `Namaste from ${shop.shopName}! ${
          featured
            ? `Fresh ${featured.name} (₹${featured.price}) is ready today.`
            : `${shop.whatYouSell || "Today's specials"} are ready.`
        } Reply here on WhatsApp to reserve yours!`;
      }

      const recipients = resolveRecipients(agent.audience).map((c) => ({
        name: c.name,
        phone: c.phone,
      }));

      const token = await getIdToken();
      const res = await fetch("/api/v1/automations/n8n/dispatch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          agentId: agent.id,
          agentName: agent.name,
          shopName: shop.shopName,
          shopHandle: shop.slug,
          generatedMessage: message,
          audience: agent.audience,
          scheduleTime: agent.scheduleTime,
          cadence: agent.cadence,
          recipients,
          webhookUrl: agent.webhookUrl,
          webhookSecret: agent.webhookSecret || "",
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        data?: {
          mode: "live_webhook" | "dry_run";
          dispatchedAt: string;
          recipientCount: number;
          deliveryStatus: string;
        };
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Agent dispatch failed.");
      }

      const newLog: N8nAgentRunLog = {
        id: `run-${Date.now()}`,
        agentId: agent.id,
        agentName: agent.name,
        timestamp: new Date().toLocaleTimeString(),
        mode: json.data.mode,
        recipientCount: json.data.recipientCount,
        generatedMessage: message,
        deliveryStatus: json.data.deliveryStatus,
      };

      setLogs((prev) => [newLog, ...prev].slice(0, 15));
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agent.id
            ? {
                ...a,
                lastRunAt: newLog.timestamp,
                lastStatus: json.data?.deliveryStatus,
              }
            : a
        )
      );
      showToast(
        json.data.mode === "live_webhook"
          ? "Sent autonomous message via n8n!"
          : "AI Agent dry-run completed!"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not run agent.");
    } finally {
      setRunningId(null);
    }
  };

  const handleDownloadWorkflow = (agent: N8nAgentConfig) => {
    const jsonText = buildN8nWorkflowJson({ agent, shop, products, language });
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `marketmate-n8n-${shop.slug}-${agent.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded n8n workflow JSON!");
  };

  return (
    <AppShell activeNav="automations" maxWidthClass="max-w-xl lg:max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="min-h-11 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </button>
          <div>
            <span className="text-xs font-bold text-leaf inline-flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-marigold" />
              <span>Growth Plugin · n8n WhatsApp AI Agents</span>
            </span>
            <h1 className="font-display text-[28px] leading-[34px] font-bold">
              WhatsApp Autopilot (n8n)
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (isUnlocked ? setShowCreate(true) : navigate("billing"))}
          className="min-h-11 px-4 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isUnlocked ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          <span>{isUnlocked ? "New AI Agent" : "Unlock with Growth"}</span>
        </button>
      </header>

      <ConnectedChannelsCard />

      {/* Growth Plan Gate Banner (when on Free or Starter) */}
      {!isUnlocked && (
        <section className="bg-peach rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-marigold text-on-marigold border border-light-outline text-xs font-bold">
              <Workflow className="w-3.5 h-3.5" />
              <span>Premium Growth Feature</span>
            </span>
            <h2 className="font-display text-2xl font-bold">
              Hands-Free Scheduled WhatsApp AI Agents
            </h2>
            <p className="text-sm leading-relaxed">
              Connect n8n once and let MarketMate AI write fresh product messages and broadcast them to consented WhatsApp customers on schedule — zero manual effort.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("billing")}
            className="min-h-12 px-5 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>Upgrade to Growth (₹799/mo)</span>
          </button>
        </section>
      )}

      {/* Agent Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agents.map((agent) => {
          const recipientCount = resolveRecipients(agent.audience).length;
          const isRunning = runningId === agent.id;

          return (
            <article
              key={agent.id}
              className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-11 h-11 rounded-full bg-sky text-on-sky border-2 border-light-outline flex items-center justify-center shrink-0">
                      <Workflow className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold leading-snug">
                        {agent.name}
                      </h2>
                      <span className="text-xs font-semibold text-light-on-surface-secondary inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {agent.cadence} · {agent.scheduleTime} · {recipientCount} opted-in
                        </span>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() =>
                      setAgents((prev) =>
                        prev.map((a) =>
                          a.id === agent.id ? { ...a, active: !a.active } : a
                        )
                      )
                    }
                    className={`px-3 py-1 rounded-full border border-light-outline text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      agent.active
                        ? "bg-leaf-soft text-on-leaf-soft"
                        : "bg-light-background text-light-on-surface-secondary"
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    <span>{agent.active ? "Active" : "Paused"}</span>
                  </button>
                </div>

                <p className="text-sm bg-light-background rounded-[14px] border border-light-outline p-3">
                  <strong>AI Goal:</strong> {agent.goal}
                </p>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-light-on-surface-secondary">
                    n8n Webhook URL (optional for dry-run)
                  </label>
                  <input
                    type="url"
                    disabled={!isUnlocked}
                    value={agent.webhookUrl}
                    onChange={(e) =>
                      setAgents((prev) =>
                        prev.map((a) =>
                          a.id === agent.id ? { ...a, webhookUrl: e.target.value } : a
                        )
                      )
                    }
                    placeholder="https://your-n8n-instance/webhook/marketmate"
                    className="w-full min-h-10 px-3 rounded-[10px] bg-light-background border border-light-outline text-xs disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleRunAgentNow(agent)}
                  className="flex-1 min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {isRunning ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>{isUnlocked ? "Run AI Agent Now" : "Unlock to Run"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExportAgent(agent)}
                  className="min-h-11 px-3.5 rounded-full bg-sky text-on-sky border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>n8n JSON</span>
                </button>

                {agents.length > 1 && isUnlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      setAgents((prev) => prev.filter((a) => a.id !== agent.id))
                    }
                    aria-label={`Delete ${agent.name}`}
                    className="w-11 h-11 rounded-full bg-chilli-soft text-on-chilli-soft border-2 border-light-outline flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Autonomous Execution Logs */}
      <section className="bg-light-surface rounded-[28px] border-2 border-light-outline shadow-[0_6px_0_rgba(27,31,75,0.12)] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">
              Autonomous Agent Run History
            </h2>
            <p className="text-xs font-semibold text-light-on-surface-secondary">
              Messages generated by Gemini AI and dispatched to your n8n WhatsApp workflow
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-marigold" />
        </div>

        {logs.length === 0 ? (
          <p className="text-sm text-light-on-surface-secondary p-4 rounded-[18px] bg-light-background border border-light-outline-soft">
            No runs yet. Click <strong>Run AI Agent Now</strong> above to watch Gemini generate a WhatsApp message and dispatch it to n8n.
          </p>
        ) : (
          <div className="space-y-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-[18px] bg-light-background border border-light-outline space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-leaf inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{log.agentName}</span>
                  </span>
                  <span className="text-light-on-surface-secondary">
                    {log.timestamp} · {log.mode === "live_webhook" ? "Live n8n" : "Dry-run"}
                  </span>
                </div>
                <p className="text-sm leading-relaxed">{log.generatedMessage}</p>
                <p className="text-xs font-semibold text-light-on-surface-secondary">
                  {log.deliveryStatus}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create Agent Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create n8n WhatsApp AI Agent"
        >
          <form
            onSubmit={handleCreateAgent}
            className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">New n8n AI Agent</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Agent Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Evening Snack Flash Agent"
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">AI Prompt / Goal</label>
                <textarea
                  rows={2}
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value)}
                  className="w-full p-3 rounded-[12px] bg-light-background border-2 border-light-outline text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Audience</label>
                  <select
                    value={newAudience}
                    onChange={(e) =>
                      setNewAudience(e.target.value as N8nAgentConfig["audience"])
                    }
                    className="w-full min-h-10 px-2 rounded-[10px] bg-light-background border-2 border-light-outline text-xs font-semibold"
                  >
                    <option value="All Consented">All Opted-in</option>
                    <option value="Regulars">Regulars</option>
                    <option value="VIP">VIP</option>
                    <option value="Nearby">Nearby</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Schedule</label>
                  <select
                    value={newCadence}
                    onChange={(e) =>
                      setNewCadence(e.target.value as N8nAgentConfig["cadence"])
                    }
                    className="w-full min-h-10 px-2 rounded-[10px] bg-light-background border-2 border-light-outline text-xs font-semibold"
                  >
                    <option value="Daily">Daily</option>
                    <option value="Weekdays">Weekdays</option>
                    <option value="Weekends">Weekends</option>
                    <option value="Mon-Wed-Fri">Mon-Wed-Fri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Time</label>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full min-h-10 px-2 rounded-[10px] bg-light-background border-2 border-light-outline text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  n8n Webhook URL (optional)
                </label>
                <input
                  type="url"
                  value={newWebhook}
                  onChange={(e) => setNewWebhook(e.target.value)}
                  placeholder="https://n8n.yourdomain.com/webhook/..."
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Webhook Secret Header (optional)
                </label>
                <input
                  type="text"
                  value={newSecret}
                  onChange={(e) => setNewSecret(e.target.value)}
                  placeholder="Sent as X-MarketMate-Secret"
                  className="w-full min-h-10 px-3 rounded-[12px] bg-light-background border-2 border-light-outline text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-sm cursor-pointer"
            >
              Save AI Agent
            </button>
          </form>
        </div>
      )}

      {/* Export n8n Workflow Modal */}
      {exportAgent && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/50 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Export n8n Workflow JSON"
        >
          <div className="max-w-lg w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                Importable n8n Workflow
              </h2>
              <button
                type="button"
                onClick={() => setExportAgent(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-light-on-surface-secondary leading-relaxed">
              Import this JSON into n8n (<strong>Workflows → Import from File</strong>). It includes a Schedule Trigger ({exportAgent.cadence} at {exportAgent.scheduleTime}), MarketMate Webhook Trigger, Gemini AI Copywriter node, and WhatsApp Business Cloud sender.
            </p>

            <pre className="max-h-56 overflow-auto p-3 rounded-[16px] bg-light-background border border-light-outline text-[11px] leading-snug">
              {buildN8nWorkflowJson({
                agent: exportAgent,
                shop,
                products,
                language,
              })}
            </pre>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const jsonText = buildN8nWorkflowJson({
                    agent: exportAgent,
                    shop,
                    products,
                    language,
                  });
                  try {
                    await navigator.clipboard.writeText(jsonText);
                  } catch {
                    // ignore
                  }
                  showToast("n8n workflow JSON copied!");
                }}
                className="min-h-11 px-4 rounded-full bg-light-background border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy JSON</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadWorkflow(exportAgent)}
                className="flex-1 min-h-11 px-4 rounded-full bg-leaf text-on-leaf border-2 border-light-outline shadow-[0_3px_0_#1B1F4B] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download .json</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
