/** Clerk appearance aligned with the cream onboarding screens. */
export const brandkinClerkAppearance = {
  variables: {
    colorPrimary: "#d4f25a",
    colorPrimaryForeground: "#243018",
    colorBackground: "#f7f6f3",
    colorInputBackground: "#ffffff",
    colorInputText: "#2c2924",
    colorText: "#2c2924",
    colorTextSecondary: "#6d675e",
    colorNeutral: "#2c2924",
    fontFamily: "var(--font-sans), ui-sans-serif, system-ui, sans-serif",
    borderRadius: "9999px",
  },
  elements: {
    rootBox: "w-full max-w-md",
    cardBox: "shadow-none w-full",
    card: "bg-transparent shadow-none px-0",
    headerTitle: "text-3xl font-medium tracking-tight",
    headerSubtitle: "text-sm text-foreground/70",
    socialButtonsBlockButton: "rounded-full border border-foreground/15 bg-white",
    formFieldInput: "rounded-full bg-white",
    formButtonPrimary: "rounded-full bg-brand text-brand-foreground hover:bg-brand",
    footerActionLink: "text-foreground underline",
    badge: "hidden",
    footer: "bg-transparent",
  },
};
