"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentKey = `${pathname}?${searchParams.toString()}`;
  const currentKeyRef = useRef(currentKey);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [navState, setNavState] = useState<{ fromKey: string; progress: number } | null>(null);

  useEffect(() => {
    currentKeyRef.current = currentKey;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, [currentKey]);

  // Intercept click on internal links to provide instant feedback
  useEffect(() => {
    const clearTimers = () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };

    const handleAnchorClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;

      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank" ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      // Check if it's internal navigation to a different path
      const currentUrl = new URL(window.location.href);
      const targetUrl = new URL(anchor.href, window.location.href);

      if (
        currentUrl.origin === targetUrl.origin &&
        (currentUrl.pathname !== targetUrl.pathname ||
          currentUrl.search !== targetUrl.search)
      ) {
        clearTimers();
        const originKey = currentKeyRef.current;
        setNavState({ fromKey: originKey, progress: 25 });

        const t1 = setTimeout(() => setNavState({ fromKey: originKey, progress: 65 }), 100);
        const t2 = setTimeout(() => setNavState({ fromKey: originKey, progress: 85 }), 350);
        timersRef.current = [t1, t2];
      }
    };

    document.addEventListener("click", handleAnchorClick, true);
    return () => {
      clearTimers();
      document.removeEventListener("click", handleAnchorClick, true);
    };
  }, []);

  if (!navState || navState.fromKey !== currentKey) return null;
  const progress = navState.progress;

  return (
    <div
      className="pointer-events-none fixed top-0 left-0 right-0 z-[99999] h-1 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="h-full bg-gradient-to-r from-[#22c55e] via-[#c8ef70] to-[#0f6849] transition-all duration-300 ease-out shadow-[0_0_12px_rgba(200,239,112,0.8)]"
        style={{
          width: `${progress}%`,
          opacity: 1,
        }}
      />
    </div>
  );
}
