import { Mail01Icon, SquareLock01Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

/**
 * Clerk paints with its own stylesheet after Tailwind, so utility class names
 * on `elements` never win. These are style objects Clerk merges into that
 * stylesheet, plus `options.elevation: "flush"` which removes the card chrome.
 */
function icon(glyph: IconSvgElement) {
  const body = glyph.map(([tag, attrs]) => {
    const pairs = Object.entries(attrs)
      .filter(([key]) => key !== "key")
      .map(([key, value]) => {
        const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        const painted = value === "currentColor" ? "#8a8a8a" : value;
        return `${name}="${painted}"`;
      })
      .join(" ");
    return `<${tag} ${pairs}/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const mailIcon = icon(Mail01Icon);
const lockIcon = icon(SquareLock01Icon);

const field = {
  height: "44px !important",
  minHeight: "44px !important",
  borderRadius: "10px",
  backgroundColor: "#ffffff",
  boxShadow: "inset 0 0 0 1px #ededed, 0 1px 2px rgba(15, 15, 15, 0.04)",
  fontSize: "14px",
  color: "#0f0f0f",
  "::placeholder": { color: "#999999" },
};

const adorned = {
  ...field,
  paddingLeft: "40px",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "14px center",
  backgroundSize: "16px 16px",
};

export const brandkinClerkAppearance = {
  options: {
    elevation: "flush" as const,
    unsafe_disableDevelopmentModeWarnings: true,
    socialButtonsVariant: "blockButton" as const,
    socialButtonsPlacement: "top" as const,
    logoPlacement: "none" as const,
  },
  variables: {
    colorPrimary: "#4e3ee0",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "transparent",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f0f0f",
    colorText: "#0f0f0f",
    colorTextSecondary: "#6e6e6e",
    colorNeutral: "#0f0f0f",
    fontFamily: "var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "8px",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: {
      width: "100%",
      maxWidth: "none",
      boxShadow: "none",
      borderWidth: 0,
      borderStyle: "none",
      background: "transparent",
      backgroundColor: "transparent",
      borderRadius: 0,
      overflow: "visible",
    },
    card: {
      width: "100%",
      boxShadow: "none",
      borderWidth: 0,
      background: "transparent",
      backgroundColor: "transparent",
      borderRadius: 0,
      padding: 0,
      textAlign: "left" as const,
    },
    header: {
      textAlign: "left" as const,
      alignItems: "stretch",
      padding: 0,
      gap: "0px",
    },
    headerTitle: {
      fontSize: "32px",
      lineHeight: "38px",
      fontWeight: 500,
      letterSpacing: "-0.02em",
      textAlign: "left" as const,
      color: "#0f0f0f",
    },
    headerSubtitle: { display: "none !important" },
    main: { padding: 0, textAlign: "left" as const, gap: "0px" },
    socialButtons: { marginTop: "28px" },
    socialButtonsBlockButton: {
      position: "relative" as const,
      height: "46px",
      borderRadius: "9999px",
      backgroundColor: "#ffffff",
      boxShadow: "inset 0 0 0 1px #ededed, 0 1px 3px rgba(15, 15, 15, 0.05)",
      color: "#0f0f0f",
      transition: "background-color 160ms ease, box-shadow 160ms ease",
      "&:hover": {
        backgroundColor: "#f5f5f5",
        boxShadow: "inset 0 0 0 1px #d4d4d4, 0 1px 2px rgba(10, 10, 10, 0.06)",
      },
    },
    /* Clerk hangs "Last used" over the button's top edge with a see-through fill. Seat it inside the button, on the right. */
    lastAuthenticationStrategyBadge: {
      position: "absolute" as const,
      top: "50%",
      right: "14px",
      bottom: "auto",
      left: "auto",
      transform: "translateY(-50%)",
      margin: 0,
      height: "24px",
      padding: "0 10px",
      display: "inline-flex",
      alignItems: "center",
      borderRadius: "9999px",
      border: "none",
      boxShadow: "none",
      backgroundColor: "#f2f2f2",
      color: "#6e6e6e",
      fontSize: "12px",
      fontWeight: 500,
      lineHeight: "16px",
      pointerEvents: "none" as const,
    },
    socialButtonsBlockButtonText: {
      fontSize: "14px",
      fontWeight: 500,
      color: "#0f0f0f",
    },
    dividerRow: { marginTop: "20px", marginBottom: "20px" },
    dividerLine: { background: "#ebebeb", height: "1px" },
    dividerText: { fontSize: "12px", color: "#999999", fontWeight: 400 },
    formFieldLabel: {
      fontSize: "13px",
      fontWeight: 500,
      color: "#0f0f0f",
    },
    /* Clerk spaces the form rows with a large gap; keep the fields close and the button a step below. */
    form: { gap: "14px" },
    formFieldRow: { marginBottom: 0 },
    formFieldInput: field,
    formFieldInput__emailAddress: { ...adorned, backgroundImage: mailIcon },
    formFieldInput__identifier: { ...adorned, backgroundImage: mailIcon },
    formFieldInput__password: { ...adorned, backgroundImage: lockIcon },
    formButtonPrimary: {
      height: "46px",
      borderRadius: "9999px",
      backgroundColor: "#4e3ee0",
      background: "#4e3ee0",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: 500,
      boxShadow: "none",
      border: "none",
      marginTop: "8px",
      transition: "background-color 160ms ease",
      "&:hover": {
        backgroundColor: "#3824bc",
        background: "#3824bc",
      },
    },
    buttonArrowIcon: { display: "none !important" },
    footer: {
      background: "transparent",
      backgroundColor: "transparent",
      boxShadow: "none",
      border: "none",
      padding: 0,
      marginTop: "16px",
    },
    footerAction: { margin: "0 auto", justifyContent: "center" },
    footerActionText: { color: "#6e6e6e", fontSize: "14px", fontWeight: 400 },
    footerActionLink: {
      color: "#0f0f0f",
      fontSize: "14px",
      fontWeight: 500,
      textDecoration: "underline",
      textUnderlineOffset: "3px",
      transition: "color 160ms ease",
      "&:hover": {
        color: "#0f0f0f",
        backgroundColor: "#f5f5f5",
        borderRadius: "4px",
        boxShadow: "0 0 0 4px #f5f5f5",
      },
    },
    footerItem: { display: "none !important" },
    footerPages: { display: "none !important" },
    badge: { display: "none !important" },
    branding: { display: "none !important" },
    otpCodeFieldInput: {
      height: "44px !important",
      minHeight: "44px !important",
      borderRadius: "10px",
      backgroundColor: "#ffffff",
      boxShadow: "inset 0 0 0 1px #ededed, 0 1px 2px rgba(15, 15, 15, 0.04)",
      fontSize: "16px",
      color: "#0f0f0f",
    },
    identityPreview: {
      borderRadius: "10px",
      border: "1px solid #ededed",
      backgroundColor: "#ffffff",
      boxShadow: "none",
    },
    identityPreviewText: { color: "#0f0f0f", fontSize: "14px" },
    formResendCodeLink: { color: "#4e3ee0", fontWeight: 500 },
    alert: { borderRadius: "10px", textAlign: "left" as const },
  },
};

/** Copy on the real Clerk fields. The component owns the inputs; these only rename them. */
export const brandkinClerkLocalization = {
  signIn: {
    start: {
      title: "Sign in to Adkin",
    },
  },
  formFieldLabel__emailAddress: "Email",
  formFieldLabel__password: "Password",
  formFieldInputPlaceholder__emailAddress: "you@company.com",
  formFieldInputPlaceholder__password: "Password",
  formFieldInputPlaceholder__signUpPassword: "Password",
};
