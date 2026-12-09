"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Icon button that opens its panel on hover and pins it on click. The panel stays in the column's hover area. */
export function FilterPop({
  label,
  on = false,
  panelClassName = "",
  panel,
  children,
}: {
  label: string;
  on?: boolean;
  panelClassName?: string;
  panel: ReactNode;
  children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hover || pinned;

  useEffect(() => {
    if (!pinned) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPinned(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinned]);

  return (
    <div className="relative shrink-0" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        title={label}
        data-on={on || pinned}
        onClick={() => setPinned((value) => !value)}
        className="grid size-[34px] cursor-pointer place-items-center rounded-lg text-[#525252] hover:bg-[#efefef] data-[on=true]:bg-[#efefef] data-[on=true]:text-[#0a0a0a]"
      >
        {children}
      </button>
      {open ? (
        <div className="absolute top-0 left-full z-40 pl-2.5">
          <div className={`max-h-[70vh] w-72 overflow-auto rounded-xl bg-white shadow-[0_8px_28px_#0a0a0a14,0_0_0_1px_#e5e5e5] ${panelClassName || "p-2"}`}>
            {panel}
          </div>
        </div>
      ) : null}
    </div>
  );
}
