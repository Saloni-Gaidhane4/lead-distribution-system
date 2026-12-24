"use client";

import { useEffect, useState } from "react";

export default function CustomersAdminPage() {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timeout = setTimeout(() => setQuery(queryInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [queryInput]);

  useEffect(() => {
    async function loadCustomers() {
      setError("");
      const params = new URLSearchParams({
        page: String(pagination.page),
      });
      if (query) params.set("q", query);

      try {
        const response = await fetch(`/api/admin/customers?${params}`);
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load customers.");
        }
        setCustomers(result.customers);
        setPagination(result.pagination);
      } catch (loadError) {
        setError(loadError.message);
      }
    }

    loadCustomers();
  }, [pagination.page, query]);

  function changeQuery(event) {
    setQueryInput(event.target.value);
    setPagination((current) => ({ ...current, page: 1 }));
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 md:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Customer management</h1>
          <p className="mt-2 text-slate-600">
            Search customers and review their submitted lead count.
          </p>
        </div>
        <input
          type="search"
          value={queryInput}
          onChange={changeQuery}
          placeholder="Name, mobile, or email..."
          className="w-full max-w-sm rounded-lg border border-slate-300 px-4 py-2 md:w-80"
        />
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Mobile</th>
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Leads</th>
              <th className="px-5 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((customer) => (
              <tr key={customer.id}>
                <td className="px-5 py-4 font-semibold">{customer.name}</td>
                <td className="px-5 py-4">{customer.mobile}</td>
                <td className="px-5 py-4">{customer.email}</td>
                <td className="px-5 py-4">{customer.leadCount}</td>
                <td className="px-5 py-4">
                  {new Date(customer.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No customers match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {pagination.total} customer{pagination.total === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() =>
              setPagination((current) => ({
                ...current,
                page: Math.max(1, current.page - 1),
              }))
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() =>
              setPagination((current) => ({
                ...current,
                page: Math.min(current.totalPages, current.page + 1),
              }))
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
