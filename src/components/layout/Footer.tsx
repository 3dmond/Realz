import { Link } from "react-router-dom";
import { Shield } from "lucide-react";

export default function Footer() {
  return (
    <footer
      className="border-t border-white/[0.08] px-4 py-3 sm:px-8 text-purple-100"
      style={{ background: "var(--color-footer)" }}
    >
      <div className="mx-auto flex max-w-[1600px] flex-row items-center justify-between text-xs">
        <Link to="/" className="realz-logo text-lg sm:text-xl text-purple-100 shrink-0">
          Rea<span className="lz text-primary font-black">lz</span>
        </Link>

        <div className="text-[10px] sm:text-xs tracking-[0.18em] text-purple-300 uppercase font-medium text-center px-2">
          <span>© 2026 Realz Stickers. All rights reserved.</span>
        </div>

        <Link
          to="/admin"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Admin Portal"
          title="Admin Portal"
          className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-full border border-purple-700 text-purple-200 transition hover:border-primary hover:text-primary hover:bg-primary/10 cursor-pointer shrink-0"
        >
          <Shield className="h-4 w-4" />
        </Link>
      </div>
    </footer>
  );
}
