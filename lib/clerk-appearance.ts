/**
 * Clerk paints with its own stylesheet after Tailwind, so utility class names
 * on `elements` never win. These are style objects Clerk merges into that
 * stylesheet, plus `options.elevation: "flush"` which removes the card chrome.
 */
function icon(svg: string) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const mailIcon = icon(
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a8a8a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg>`,
);
const lockIcon = icon(
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a8a8a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>`,
);

const field = {
  height: "44px !important",
  minHeight: "44px !important",
  borderRadius: "10px",
  backgroundColor: "#ffffff",
  boxShadow: "inset 0 0 0 1px #e0e0e0, 0 1px 2px rgba(10, 10, 10, 0.04)",
  fontSize: "14px",
  color: "#0a0a0a",
  "::placeholder": { color: "#a3a3a3" },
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
    colorPrimary: "#0a0a0a",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "transparent",
    colorInputBackground: "#ffffff",
    colorInputText: "#0a0a0a",
    colorText: "#0a0a0a",
    colorTextSecondary: "#737373",
    colorNeutral: "#0a0a0a",
    fontFamily: "var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "10px",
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
      color: "#0a0a0a",
    },
    headerSubtitle: { display: "none !important" },
    main: { padding: 0, textAlign: "left" as const, gap: "0px" },
    socialButtons: { marginTop: "28px" },
    socialButtonsBlockButton: {
      height: "46px",
      borderRadius: "9999px",
      backgroundColor: "#ffffff",
      boxShadow: "inset 0 0 0 1px #e5e5e5, 0 1px 3px rgba(10, 10, 10, 0.05)",
      color: "#0a0a0a",
      transition: "background-color 160ms ease, box-shadow 160ms ease",
      "&:hover": {
        backgroundColor: "#f3f3f3",
        boxShadow: "inset 0 0 0 1px #d4d4d4, 0 1px 2px rgba(10, 10, 10, 0.06)",
      },
    },
    socialButtonsBlockButtonText: {
      fontSize: "14px",
      fontWeight: 500,
      color: "#0a0a0a",
    },
    dividerRow: { marginTop: "20px", marginBottom: "20px" },
    dividerLine: { background: "#ebebeb", height: "1px" },
    dividerText: { fontSize: "12px", color: "#a3a3a3", fontWeight: 400 },
    formFieldLabel: {
      fontSize: "13px",
      fontWeight: 500,
      color: "#0a0a0a",
    },
    formFieldRow: { marginBottom: "16px" },
    formFieldInput: field,
    formFieldInput__emailAddress: { ...adorned, backgroundImage: mailIcon },
    formFieldInput__identifier: { ...adorned, backgroundImage: mailIcon },
    formFieldInput__password: { ...adorned, backgroundImage: lockIcon },
    formButtonPrimary: {
      height: "46px",
      borderRadius: "9999px",
      backgroundColor: "#0a0a0a",
      background: "#0a0a0a",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: 500,
      boxShadow: "none",
      border: "none",
      marginTop: "8px",
      transition: "background-color 160ms ease",
      "&:hover": {
        backgroundColor: "#404040",
        background: "#404040",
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
    footerActionText: { color: "#737373", fontSize: "14px", fontWeight: 400 },
    footerActionLink: {
      color: "#0a0a0a",
      fontSize: "14px",
      fontWeight: 500,
      textDecoration: "underline",
      textUnderlineOffset: "3px",
      transition: "color 160ms ease",
      "&:hover": {
        color: "#0a0a0a",
        backgroundColor: "#efefef",
        borderRadius: "4px",
        boxShadow: "0 0 0 4px #efefef",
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
      boxShadow: "inset 0 0 0 1px #e0e0e0, 0 1px 2px rgba(10, 10, 10, 0.04)",
      fontSize: "16px",
      color: "#0a0a0a",
    },
    identityPreview: {
      borderRadius: "10px",
      border: "1px solid #e5e5e5",
      backgroundColor: "#ffffff",
      boxShadow: "none",
    },
    identityPreviewText: { color: "#0a0a0a", fontSize: "14px" },
    formResendCodeLink: { color: "#0a0a0a", fontWeight: 500 },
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
