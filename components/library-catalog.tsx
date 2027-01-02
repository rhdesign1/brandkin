"use client";

import { createContext, useContext } from "react";
import type { Ad } from "@/lib/types";

/**
 * The whole library as the browser holds it, once it has arrived: what the filters run on, and where an open ad finds
 * the other ads of its brand. Null until it is loaded, and on pages that page through the server instead.
 */
export const CatalogContext = createContext<Ad[] | null>(null);

export function useCatalog(): Ad[] | null {
  return useContext(CatalogContext);
}
