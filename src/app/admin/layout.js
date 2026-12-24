import Link from "next/link";

export default function AdminLayout({ children }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="border-b border-slate-200 bg-white px-6 py-4 md:px-10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Link href="/admin/providers" className="text-xl font-bold text-blue-700">
            Prowider Admin
          </Link>
          <div className="flex gap-5 text-sm font-semibold">
            <Link href="/admin/providers" className="hover:text-blue-700">
              Providers
            </Link>
            <Link href="/admin/customers" className="hover:text-blue-700">
              Customers
            </Link>
            <Link href="/dashboard" className="hover:text-blue-700">
              Provider dashboard
            </Link>
          </div>
        </div>
      </nav>
      {children}
    </main>
  );
}
