"use client";

import { useEffect, useState } from "react";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  monthlyQuota: 10,
  isActive: true,
};

export default function ProvidersAdminPage() {
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadProviders() {
    const response = await fetch("/api/admin/providers");
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load providers.");
    }
    setProviders(result.providers);
  }

  useEffect(() => {
    async function loadInitialProviders() {
      try {
        const response = await fetch("/api/admin/providers");
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load providers.");
        }
        setProviders(result.providers);
      } catch (loadError) {
        setError(loadError.message);
      }
    }

    loadInitialProviders();
  }, []);

  async function createProvider(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to create provider.");
      }
      setForm(emptyForm);
      setMessage("Provider created successfully.");
      await loadProviders();
    } catch (createError) {
      setError(createError.message);
    }
  }

  async function updateProvider(providerId, changes) {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/providers/${providerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update provider.");
      }
      setMessage("Provider updated successfully.");
      await loadProviders();
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 md:px-10">
      <h1 className="text-3xl font-bold">Provider management</h1>
      <p className="mt-2 text-slate-600">
        Create accounts and manage provider status and monthly quotas.
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-5 rounded-lg bg-green-50 p-4 text-green-700">
          {message}
        </p>
      )}

      <form
        onSubmit={createProvider}
        className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-6"
      >
        <label className="text-sm font-medium">
          Name
          <input
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Email
          <input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Password
          <input
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
            minLength={12}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Phone
          <input
            type="tel"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Monthly quota
          <input
            type="number"
            min="1"
            max="1000"
            value={form.monthlyQuota}
            onChange={(event) =>
              setForm({ ...form, monthlyQuota: Number(event.target.value) })
            }
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <button
          type="submit"
          className="mt-6 rounded-lg bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800"
        >
          Create provider
        </button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-5 py-3">Provider</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Services</th>
              <th className="px-5 py-3">Quota</th>
              <th className="px-5 py-3">Leads</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {providers.map((provider) => (
              <tr key={provider.id}>
                <td className="px-5 py-4">
                  <p className="font-semibold">{provider.name}</p>
                  <p className="mt-1 text-slate-500">{provider.email}</p>
                </td>
                <td className="px-5 py-4">{provider.role}</td>
                <td className="px-5 py-4">
                  {provider.services.join(", ") || "None"}
                </td>
                <td className="px-5 py-4">
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    defaultValue={provider.monthlyQuota}
                    onBlur={(event) =>
                      updateProvider(provider.id, {
                        monthlyQuota: Number(event.target.value),
                      })
                    }
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                  />
                </td>
                <td className="px-5 py-4">{provider.totalLeads}</td>
                <td className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() =>
                      updateProvider(provider.id, {
                        isActive: !provider.isActive,
                      })
                    }
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      provider.isActive
                        ? "bg-green-100 text-green-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {provider.isActive ? "Active" : "Inactive"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
