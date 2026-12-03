import { Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Header from "./Header";
import Footer from "./Footer";

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // The checkout fits the viewport exactly: header + page + footer, no page scroll.
  const isCheckout = pathname === "/selections";

  return (
    <div
      className={
        isCheckout
          ? "flex h-[100svh] flex-col overflow-hidden bg-background text-foreground"
          : "flex min-h-screen flex-col bg-background text-foreground"
      }
    >
      <Header />
      <main className={isCheckout ? "flex min-h-0 flex-1" : "flex-1"}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
