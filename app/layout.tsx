import "./globals.css";
import Link from "next/link";
export const metadata = { title: "PaySync — Universal Payment SMS Verification", description: "Verify bKash, Nagad, Rocket and any payment by SMS. Any user can sign up; admin adds methods and formats." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="bg-white border-b sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 font-bold text-xl"><span className="w-8 h-8 rounded-lg bg-[#E2136E] text-white flex items-center justify-center">P</span>PaySync</Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/docs" className="text-slate-600 hover:text-slate-900">Docs / API</Link>
              <Link href="/login" className="text-slate-600 hover:text-slate-900">Login</Link>
              <Link href="/signup" className="bg-[#E2136E] text-white px-4 py-2 rounded-lg font-semibold">Sign up free</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="border-t bg-white mt-16"><div className="max-w-6xl mx-auto px-4 py-8 text-sm text-slate-500 flex flex-wrap gap-4 justify-between"><span>PaySync — universal payment-SMS verification. bKash, Nagad, Rocket &amp; more.</span><span><Link href="/docs" className="underline">API Docs</Link> · KYC approval required before API use.</span></div></footer>
      </body>
    </html>
  );
}
