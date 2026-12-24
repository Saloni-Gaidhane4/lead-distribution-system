"use client";

import { useEffect, useState } from "react";

export default function TestToolsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    const response = await fetch("/api/test-tools");
    const resultData = await response.json();
    if (!response.ok || !resultData.success) {
      throw new Error(resultData.message || "Unable to load test tools.");
    }
    setData(resultData);
  }

  useEffect(() => {
    async function loadInitialData() {
      try {
        const response = await fetch("/api/test-tools");
        const resultData = await response.json();
        if (!response.ok || !resultData.success) {
          throw new Error(resultData.message || "Unable to load test tools.");
        }
        setData(resultData);
      } catch (loadError) {
        setError(loadError.message);
      }
    }

    loadInitialData();
  }, []);

  async function runAction(action, count) {
    setBusy(action);
    setError("");
    setResult("");

    try {
      const response = await fetch("/api/test-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, count }),
      });
      const resultData = await response.json();
      if (!response.ok || !resultData.success) {
        throw new Error(resultData.message || "Test action failed.");
      }
      setResult(JSON.stringify(resultData, null, 2));
      await load();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 text-slate-900 md:px-10">
      <div className="mx-auto max-w-7xl">
        <header>
          <p className="font-semibold uppercase tracking-widest text-blue-700">
            Protected testing panel
          </p>
          <h1 className="mt-2 text-3xl font-bold">Prowider Test Tools</h1>
        </header>

        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 10, 20].map((count) => (
            <button
              key={count}
              type="button"
              disabled={busy !== ""}
              onClick={() => runAction("generate-leads", count)}
              className="rounded-xl bg-blue-700 px-4 py-3 font-bold text-white disabled:opacity-50"
            >
              {busy === "generate-leads" ? "Generating..." : `Generate ${count} lead${count === 1 ? "" : "s"}`}
            </button>
          ))}
          <button
            type="button"
            disabled={busy !== ""}
            onClick={() => runAction("retry-allocation")}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-bold"
          >
            Retry pending allocations
          </button>
          <button
            type="button"
            disabled={busy !== ""}
            onClick={() => runAction("retry-notification")}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-bold"
          >
            Retry failed notifications
          </button>
          {[
            ["payment-success", "Simulate successful payment"],
            ["payment-failed", "Simulate failed payment"],
            ["duplicate-webhook", "Trigger duplicate webhook"],
            ["invalid-signature", "Test invalid signature"],
          ].map(([action, label]) => (
            <button
              key={action}
              type="button"
              disabled={busy !== ""}
              onClick={() => runAction(action)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-bold"
            >
              {label}
            </button>
          ))}
        </section>

        {result && (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-950 p-5 text-green-300">
            <h2 className="mb-3 font-bold text-white">Last result</h2>
            <pre className="overflow-x-auto whitespace-pre-wrap text-sm">{result}</pre>
          </section>
        )}

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-bold">Provider quotas</h2>
            <div className="mt-4 space-y-3">
              {data?.providers.map((provider) => (
                <div
                  key={provider.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 p-3"
                >
                  <span className="font-medium">{provider.name}</span>
                  <span className="text-sm text-slate-600">
                    {provider.used}/{provider.monthlyQuota} used, {provider.remaining} remaining
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xl font-bold">Pending allocations</h2>
            <div className="mt-4 space-y-3">
              {data?.pendingLeads.map((lead) => (
                <div key={lead.id} className="rounded-lg bg-amber-50 p-3 text-sm">
                  <p className="font-semibold">{lead.customer.name}</p>
                  <p className="mt-1 text-slate-600">{lead.reason}</p>
                </div>
              ))}
              {data && data.pendingLeads.length === 0 && (
                <p className="text-sm text-slate-500">No pending allocations.</p>
              )}
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-bold">Failed notifications</h2>
          <div className="mt-4 space-y-3">
            {data?.failedNotifications.map((log) => (
              <div key={log.id} className="rounded-lg bg-red-50 p-3 text-sm">
                <p>{log.channel}: {log.recipient}</p>
                <p className="mt-1 text-red-700">{log.error}</p>
              </div>
            ))}
            {data && data.failedNotifications.length === 0 && (
              <p className="text-sm text-slate-500">No failed notifications.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
