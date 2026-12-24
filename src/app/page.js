
"use client";

import { useState } from "react";

export default function Home() {
  const [formData, setFormData] = useState({
    name: "",
    mobile: "",
    email: "",
    service: "",
    pickup: "",
    destination: "",
    description: "",
  });

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setMessageType("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        const reference = result.leadId
          ? ` Enquiry reference: ${result.leadId}.`
          : "";
        setMessage(`${result.message || "Unable to submit your enquiry."}${reference}`);
        setMessageType("error");
        return;
      }

      setMessage(result.message);
      setMessageType("success");
      setFormData({
        name: "",
        mobile: "",
        email: "",
        service: "",
        pickup: "",
        destination: "",
        description: "",
      });
    } catch {
      setMessage("Unable to reach the server. Please try again.");
      setMessageType("error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navbar */}
      <nav className="flex items-center justify-between bg-white px-6 py-5 shadow-sm md:px-16">
        <h1 className="text-2xl font-bold text-blue-700">
          Book My Packers<span className="text-orange-500">.</span>
        </h1>

        <div className="hidden gap-8 font-medium md:flex">
          <a href="#home" className="hover:text-blue-600">Home</a>
          <a href="#services" className="hover:text-blue-600">Services</a>
          <a href="#enquiry" className="hover:text-blue-600">Get a Quote</a>
        </div>

        <a
          href="#enquiry"
          className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
        >
          Get Started
        </a>
      </nav>

      {/* Hero Section */}
      <section
        id="home"
        className="grid items-center gap-12 px-6 py-20 md:grid-cols-2 md:px-16 md:py-28"
      >
        <div>
          <p className="mb-4 font-semibold uppercase tracking-widest text-orange-500">
            Moving made simple
          </p>

          <h2 className="text-4xl font-extrabold leading-tight md:text-6xl">
            Your Move, <span className="text-blue-700">Our Responsibility.</span>
          </h2>

          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
            Find the right packers and movers for your relocation.
            Submit your enquiry and let our system connect you with
            suitable service providers.
          </p>

          <a
            href="#enquiry"
            className="mt-8 inline-block rounded-lg bg-orange-500 px-7 py-4 font-bold text-white hover:bg-orange-600"
          >
            Request a Free Quote →
          </a>
        </div>

        <div className="rounded-3xl bg-blue-100 p-10 text-center">
          <div className="text-8xl">🚚</div>
          <h3 className="mt-6 text-2xl font-bold text-blue-900">
            Moving made easy!
          </h3>
          <p className="mt-3 text-blue-800">
            Reliable connections for your moving needs.
          </p>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="bg-white px-6 py-20 md:px-16">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold">Our Services</h2>
          <p className="mt-3 text-slate-500">
            Choose the service you need.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: "🏠",
              title: "Home Shifting",
              description: "Move your household belongings safely.",
            },
            {
              icon: "🏢",
              title: "Office Relocation",
              description: "Plan your office move with suitable providers.",
            },
            {
              icon: "🚗",
              title: "Vehicle Transportation",
              description: "Arrange transportation for your vehicle.",
            },
          ].map((service) => (
            <div
              key={service.title}
              className="rounded-2xl border border-slate-200 p-8 text-center transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="text-5xl">{service.icon}</div>
              <h3 className="mt-5 text-xl font-bold">{service.title}</h3>
              <p className="mt-3 text-slate-600">{service.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Enquiry Form */}
      <section id="enquiry" className="px-6 py-20 md:px-16">
        <div className="mx-auto max-w-3xl rounded-3xl bg-white p-8 shadow-lg md:p-12">
          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold">Get Your Free Quote</h2>
            <p className="mt-3 text-slate-500">
              Fill in your details to submit a moving enquiry.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block font-medium">Full Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                required
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block font-medium">Mobile Number</label>
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="Enter mobile number"
                  required
                  pattern="[0-9]{10}"
                  title="Enter a 10-digit mobile number"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="mb-2 block font-medium">Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter email address"
                  required
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="description" className="mb-2 block font-medium">
                Move Details
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe what you need moved"
                required
                rows={4}
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="mb-2 block font-medium">Select Service</label>
              <select
                name="service"
                value={formData.service}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-600"
              >
                <option value="">Choose a service</option>
                <option value="Home Shifting">Home Shifting</option>
                <option value="Office Relocation">Office Relocation</option>
                <option value="Vehicle Transportation">Vehicle Transportation</option>
              </select>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block font-medium">Pickup Location</label>
                <input
                  type="text"
                  name="pickup"
                  value={formData.pickup}
                  onChange={handleChange}
                  placeholder="Enter pickup city"
                  required
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="mb-2 block font-medium">Destination</label>
                <input
                  type="text"
                  name="destination"
                  value={formData.destination}
                  onChange={handleChange}
                  placeholder="Enter destination city"
                  required
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-blue-700 py-4 font-bold text-white transition hover:bg-blue-800"
            >
              {isSubmitting ? "Submitting..." : "Submit Enquiry"}
            </button>

            {message && (
              <p
                role={messageType === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`rounded-lg p-4 text-center ${
                  messageType === "error"
                    ? "bg-red-50 text-red-700"
                    : "bg-green-50 text-green-700"
                }`}
              >
                {message}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 px-6 py-8 text-center text-white">
        <h2 className="text-xl font-bold">Book My Packers.</h2>
        <p className="mt-2 text-sm text-slate-400">
          Making every move easier.
        </p>
        <p className="mt-5 text-sm text-slate-500">
          © 2026 Book My Packers. All rights reserved.
        </p>
      </footer>
    </main>
  );
}
