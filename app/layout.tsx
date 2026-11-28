import "./globals.css";
import Link from "next/link";
export const metadata = { title: "PaySync — Universal Payment SMS Verification", description: "Verify bKash, Nagad, Rocket and any payment by SMS. Payment links, webhooks, KYC-gated API keys, Dart + Kotlin SDKs." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
              <span className="w-9 h-9 rounded-xl bg-[#E2136E] text-white flex items-center justify-center text-lg">P</span>
              PaySync
              <span className="hidden sm:inline-block text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">SECURE</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a href="/#how" className="hover:text-slate-900">How it works</a>
              <a href="/#features" className="hover:text-slate-900">Features</a>
              <a href="/#links" className="hover:text-slate-900">Payment links</a>
              <Link href="/sdk" className="hover:text-slate-900">SDKs</Link>
              <Link href="/docs" className="hover:text-slate-900">Docs</Link>
            </nav>
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/login" className="text-slate-700 hover:text-slate-900 font-semibold px-3 py-2">Log in</Link>
              <Link href="/signup" className="bg-[#E2136E] text-white px-4 py-2 rounded-xl font-semibold hover:bg-[#C0105C]">Sign up free</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="bg-[#1E3A5F] text-slate-300 mt-20">
          <div className="max-w-6xl mx-auto px-4 py-12 grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <p className="flex items-center gap-2 font-bold text-xl text-white"><span className="w-8 h-8 rounded-lg bg-[#E2136E] text-white flex items-center justify-center">P</span>PaySync</p>
              <p className="text-sm mt-3 max-w-sm">Universal payment verification by SMS. No merchant account, no official payment API — any user can sign up, any payment method can be added.</p>
              <p className="text-xs mt-4 text-slate-400">bKash · Nagad · Rocket — plus any method an admin adds.</p>
            </div>
            <div>
              <p className="font-bold text-white text-sm">Product</p>
              <ul className="text-sm mt-3 space-y-2">
                <li><Link href="/signup" className="hover:text-white">Create account</Link></li>
                <li><Link href="/dashboard" className="hover:text-white">Dashboard</Link></li>
                <li><a href="/#links" className="hover:text-white">Payment links</a></li>
                <li><a href="/#features" className="hover:text-white">Features</a></li>
              </ul>
            </div>
            <div>
              <p className="font-bold text-white text-sm">Developers</p>
              <ul className="text-sm mt-3 space-y-2">
                <li><Link href="/docs" className="hover:text-white">API docs</Link></li>
                <li><Link href="/docs/security" className="hover:text-white">Security</Link></li>
                <li><Link href="/sdk" className="hover:text-white">Dart + Kotlin SDKs</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10">
            <div className="max-w-6xl mx-auto px-4 py-4 text-xs text-slate-400 flex flex-wrap gap-4 justify-between">
              <span>© 2026 PaySync — universal payment-SMS verification.</span>
              <span>KYC approval required before API use. Verification is strong evidence, not bank-grade proof.</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
