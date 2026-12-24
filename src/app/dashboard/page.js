"use client";

import { useEffect, useState } from "react";

const serviceFilters = [
  ["", "All services"],
  ["HOME_SHIFTING", "Home Shifting"],
  ["OFFICE_RELOCATION", "Office Relocation"],
  ["VEHICLE_TRANSPORTATION", "Vehicle Transportation"],
];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [service, setService] = useState("");
  const [page, setPage] = useState(1);

  async function updateAssignmentStatus(assignmentId, status) {
    try {
      const response = await fetch(
        `/api/dashboard/assignments/${assignmentId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update lead status.");
      }

      setData((current) =>
        current
          ? {
              ...current,
              assignments: current.assignments.map((assignment) =>
                assignment.id === assignmentId
                  ? { ...assignment, status: result.assignment.status }
                  : assignment
              ),
            }
          : current
      );
    } catch (statusError) {
      setError(statusError.message);
    }
  }

  useEffect(() => {
    const timeout = setTimeout(() => {
      setQuery(queryInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timeout);
  }, [queryInput]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let requestInFlight = false;

    async function refreshDashboard() {
      if (requestInFlight) return;
      requestInFlight = true;

      const params = new URLSearchParams({ page: String(page) });
      if (query) params.set("q", query);
      if (service) params.set("service", service);

      try {
        const response = await fetch(`/api/dashboard?${params}`, {
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load dashboard data.");
        }
        if (active) {
          setData(result);
          setError("");
        }
      } catch (fetchError) {
        if (active && fetchError.name !== "AbortError") {
          setError(fetchError.message);
        }
      } finally {
        requestInFlight = false;
      }
    }

    refreshDashboard();
    const interval = setInterval(refreshDashboard, 15_000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [page, query, service]);

  function changeService(event) {
    setService(event.target.value);
    setPage(1);
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 md:px-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-semibold uppercase tracking-widest text-blue-700">
              Prowider
            </p>
            <h1 className="mt-2 text-3xl font-bold md:text-4xl">
              Provider Dashboard
            </h1>
            <p className="mt-2 text-slate-600">
              Provider capacity and received enquiries, refreshed every 15
              seconds.
            </p>
          </div>
          {data?.refreshedAt && (
            <p className="text-sm text-slate-500">
              Updated {new Date(data.refreshedAt).toLocaleTimeString()}
            </p>
          )}
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            {error}
          </p>
        )}

        <section aria-labelledby="providers-heading">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="providers-heading" className="text-2xl font-bold">
              Providers
            </h2>
            <span className="text-sm text-slate-500">
              {data ? `${data.providers.length} providers` : "Loading..."}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data?.providers.map((provider) => (
              <article
                key={provider.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{provider.name}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      provider.isActive
                        ? "bg-green-100 text-green-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {provider.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {provider.services.length ? (
                    provider.services.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-800"
                      >
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">
                      No services assigned
                    </span>
                  )}
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                  <div>
                    <dt className="text-xs text-slate-500">Monthly quota</dt>
                    <dd className="mt-1 font-bold">{provider.monthlyQuota}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Total leads</dt>
                    <dd className="mt-1 font-bold">{provider.totalLeads}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Remaining</dt>
                    <dd className="mt-1 font-bold text-blue-700">
                      {provider.remainingQuota}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="leads-heading"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 p-5">
            <div>
              <h2 id="leads-heading" className="text-2xl font-bold">
                Received Leads
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Each row represents a lead received by a provider.
              </p>
            </div>
            <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
              <label className="text-sm font-medium">
                Search
                <input
                  type="search"
                  value={queryInput}
                  onChange={(event) => setQueryInput(event.target.value)}
                  placeholder="Customer, mobile, city..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-600"
                />
              </label>
              <label className="text-sm font-medium">
                Service
                <select
                  value={service}
                  onChange={changeService}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal outline-none focus:border-blue-600"
                >
                  {serviceFilters.map(([value, label]) => (
                    <option key={value || "all"} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Provider</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">City</th>
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.assignments.map((assignment) => (
                  <tr key={assignment.id} className="align-top">
                    <td className="px-5 py-4 font-medium">
                      {assignment.providerName}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{assignment.lead.name}</p>
                      <p className="mt-1 text-slate-500">
                        {assignment.lead.mobile}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p>{assignment.lead.city}</p>
                      <p className="mt-1 text-slate-500">
                        To: {assignment.lead.destination}
                      </p>
                    </td>
                    <td className="px-5 py-4">{assignment.lead.service}</td>
                    <td className="max-w-xs whitespace-pre-wrap px-5 py-4">
                      {assignment.lead.description || "No description provided"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {new Date(assignment.lead.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex min-w-32 flex-col gap-2">
                        <span
                          className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                            assignment.status === "COMPLETED"
                              ? "bg-green-100 text-green-800"
                              : assignment.status === "ACCEPTED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {assignment.status}
                        </span>
                        {assignment.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAssignmentStatus(assignment.id, "ACCEPTED")
                            }
                            className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
                          >
                            Accept lead
                          </button>
                        )}
                        {assignment.status === "ACCEPTED" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAssignmentStatus(assignment.id, "COMPLETED")
                            }
                            className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
                          >
                            Mark complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {data && data.assignments.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      No received leads match these filters.
                    </td>
                  </tr>
                )}
                {!data && !error && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      Loading leads...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4">
            <p className="text-sm text-slate-500">
              {data
                ? `${data.pagination.total} received lead${data.pagination.total === 1 ? "" : "s"}`
                : ""}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={!data || data.pagination.page <= 1}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {data?.pagination.page ?? 1} of{" "}
                {data?.pagination.totalPages ?? 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((current) =>
                    Math.min(data?.pagination.totalPages ?? current, current + 1)
                  )
                }
                disabled={
                  !data || data.pagination.page >= data.pagination.totalPages
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
