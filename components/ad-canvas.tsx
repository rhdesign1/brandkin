"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBrandFonts } from "@/lib/brand-fonts";
import { fallbackFamily } from "@/lib/generate/font-stack";
import { Ad } from "@/lib/render/ad";
import type { AdSpec } from "@/lib/render/design";
import { fitAd } from "@/lib/render/fit";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** An ad at its real size, scaled to the width it is given: every size on the page shows what the exported file will. */
export function AdCanvas({ spec, width, height, onFit }: { spec: AdSpec; width: number; height: number; /** Called after every fitting: whether all its text has room. */ onFit?: (fits: boolean) => void }) {
  const told = useRef(onFit);
  told.current = onFit;
  const host = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const fonts = [spec.brand.display, spec.brand.text].filter((font) => font !== null);
  useBrandFonts([...fonts, ...fonts.map((font) => ({ family: fallbackFamily(font.family), weight: 400, cssUrl: null }))]);

  useBeforePaint(() => {
    const node = host.current;
    if (!node) return;
    const measure = () => setShown(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Text is fitted at the real size, again once the brand's fonts are in. The fitting is done whether or not anyone asked
  // how it went: called inside `told.current?.(…)` it was skipped for every preview that passed no onFit.
  const fit = () => {
    if (!sheet.current) return;
    const fits = !fitAd(sheet.current);
    told.current?.(fits);
  };
  useBeforePaint(fit);
  useEffect(() => {
    const refit = () => fit();
    void document.fonts.ready.then(refit);
    document.fonts.addEventListener("loadingdone", refit);
    return () => document.fonts.removeEventListener("loadingdone", refit);
  }, []);

  return (
    <span ref={host} className="absolute inset-0 block overflow-hidden text-left">
      <span ref={sheet} className="absolute top-0 left-0 block origin-top-left" style={{ width, height, transform: `scale(${shown / width})`, visibility: shown ? undefined : "hidden" }}>
        <Ad spec={spec} width={width} height={height} />
      </span>
    </span>
  );
}
