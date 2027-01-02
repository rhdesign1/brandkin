/**
 * Adkin product mark: an A that is also a pointer, standing on its own with no circle behind it (Figma 353:321, the
 * variant "A5.3 Shallow arch" Robin chose on 31 Dec 2026). One outlined path in a 24 px box. It takes the colour of the
 * text it stands beside. Customer company marks live in brand-mark.tsx.
 */
export const MARK_PATH =
  "M12 3.5C12.302 3.5 12.591 3.624 12.799 3.844C16.696 7.969 19.258 12.816 20.474 18.364C20.574 18.824 20.372 19.296 19.97 19.54C19.567 19.784 19.054 19.745 18.694 19.442C16.364 17.491 14.138 16.6 12 16.6C9.862 16.6 7.636 17.49 5.306 19.442C4.945 19.745 4.432 19.784 4.029 19.54C3.627 19.296 3.425 18.824 3.526 18.364C4.742 12.816 7.303 7.969 11.2 3.844L11.281 3.767C11.48 3.595 11.735 3.5 12 3.5Z";

/** The box the mark alone fills, for a place that draws it edge to edge. */
export const MARK_BOX = "3.5 3.5 17 16.2";

/** The mark in a 24 px box, as beside the name in the sidebar and on the sign-in screens. */
export function ProductMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" className={`size-6 shrink-0 ${className ?? ""}`}>
      <path d={MARK_PATH} />
    </svg>
  );
}
