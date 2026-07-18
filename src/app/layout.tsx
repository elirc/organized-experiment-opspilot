import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/app/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OpsPilot",
  description: "Subscription billing and employee onboarding operations workspace.",
};

const navigation = [
  { href: "/", label: "Overview" },
  { href: "/billing", label: "Billing" },
  { href: "/onboarding", label: "Onboarding" },
  { href: "/jobs", label: "Jobs" },
  { href: "/login", label: "Login" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full bg-[var(--color-page)] antialiased`}
    >
      <body className="min-h-full bg-[var(--color-page)] text-slate-900">
        <Providers>
          <div className="min-h-screen">
            <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
              <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] text-teal-700">
                    OpsPilot
                  </p>
                  <p className="text-sm text-slate-500">
                    Internal operations for revenue and people workflows
                  </p>
                </div>
                <nav className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                  {navigation.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-full px-3 py-2 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </header>
            <main className="mx-auto max-w-7xl px-6 py-10">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
