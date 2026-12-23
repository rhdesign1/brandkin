
/**
 * Clerk paints with its own stylesheet after Tailwind, so utility class names
 * on `elements` never win. These are style objects Clerk merges into that
 * stylesheet, plus `options.elevation: "flush"` which removes the card chrome.
 */
const field = {
  height: "var(--spacing-ws-18) !important",
  minHeight: "var(--spacing-ws-18) !important",
  borderRadius: "var(--radius-ws-control-lg)",
  backgroundColor: "var(--ws-static-fill-container)",
  boxShadow: "inset 0 0 0 1px var(--ws-static-stroke-base), 0 1px 2px rgba(15, 15, 15, 0.04)",
  fontSize: "var(--text-ws-375)",
  color: "var(--ws-static-text-strong)",
  "::placeholder": { color: "var(--ws-static-text-faint)" },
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
    colorPrimary: "var(--ws-dynamic-fill-primary-default)",
    colorPrimaryForeground: "var(--ws-dynamic-text-on-primary-default)",
    colorBackground: "transparent",
    colorInputBackground: "var(--ws-static-fill-container)",
    colorInputText: "var(--ws-static-text-strong)",
    colorText: "var(--ws-static-text-strong)",
    colorTextSecondary: "var(--ws-static-text-subtle)",
    colorNeutral: "var(--ws-static-text-strong)",
    fontFamily: "var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "var(--radius-ws-control-lg)",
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
      fontSize: "var(--text-ws-700)",
      lineHeight: "var(--leading-ws-850)",
      fontWeight: "var(--ws-font-weight-medium)",
      textAlign: "left" as const,
      color: "var(--ws-static-text-strong)",
    },
    headerSubtitle: { display: "none !important" },
    main: { padding: 0, textAlign: "left" as const, gap: "0px" },
    /* The card already puts 32px under the title (Figma 01–03). */
    socialButtons: { marginTop: 0 },
    socialButtonsBlockButton: {
      position: "relative" as const,
      height: "var(--spacing-ws-18)",
      borderRadius: "var(--radius-ws-control-full)",
      backgroundColor: "var(--ws-static-fill-container)",
      boxShadow: "inset 0 0 0 1px var(--ws-static-stroke-base), 0 1px 3px rgba(15, 15, 15, 0.05)",
      color: "var(--ws-static-text-strong)",
      transition: "background-color 160ms ease, box-shadow 160ms ease",
      "&:hover": {
        backgroundColor: "var(--ws-dynamic-fill-secondary-default)",
        boxShadow: "inset 0 0 0 1px var(--ws-static-stroke-strong), 0 1px 2px rgba(10, 10, 10, 0.06)",
      },
    },
    /* Clerk hangs "Last used" over the button's top edge with a see-through fill. Seat it inside the button, on the right. */
    lastAuthenticationStrategyBadge: {
      position: "absolute" as const,
      top: "50%",
      right: "var(--spacing-ws-8)",
      bottom: "auto",
      left: "auto",
      transform: "translateY(-50%)",
      margin: 0,
      height: "var(--spacing-ws-12)",
      padding: "0 var(--spacing-ws-6)",
      display: "inline-flex",
      alignItems: "center",
      borderRadius: "var(--radius-ws-control-full)",
      border: "none",
      boxShadow: "none",
      backgroundColor: "var(--ws-dynamic-fill-secondary-default)",
      color: "var(--ws-static-text-subtle)",
      fontSize: "var(--text-ws-300)",
      fontWeight: "var(--ws-font-weight-medium)",
      lineHeight: "var(--leading-ws-400)",
      pointerEvents: "none" as const,
    },
    socialButtonsBlockButtonText: {
      fontSize: "var(--text-ws-375)",
      fontWeight: "var(--ws-font-weight-medium)",
      color: "var(--ws-static-text-strong)",
    },
    dividerRow: { marginTop: "var(--spacing-ws-12)", marginBottom: "var(--spacing-ws-12)" },
    dividerLine: { background: "var(--ws-static-stroke-subtle)", height: "1px" },
    dividerText: { fontSize: "var(--text-ws-300)", lineHeight: "var(--leading-ws-400)", color: "var(--ws-static-text-faint)", fontWeight: "var(--ws-font-weight-medium)", textTransform: "uppercase" as const },
    formFieldLabelRow: { marginBottom: 0 },
    formFieldLabel: {
      fontSize: "var(--text-ws-350)",
      lineHeight: "var(--leading-ws-500)",
      fontWeight: "var(--ws-font-weight-medium)",
      color: "var(--ws-static-text-strong)",
    },
    /* Clerk spaces the form rows with a large gap; keep the fields close and the button a step below. */
    form: { gap: "var(--spacing-ws-9)" },
    formFieldRow: { marginBottom: 0 },
    formFieldInput: field,
    formFieldInput__emailAddress: field,
    formFieldInput__identifier: field,
    formFieldInput__password: field,
    formButtonPrimary: {
      height: "var(--spacing-ws-18)",
      borderRadius: "var(--radius-ws-control-full)",
      backgroundColor: "var(--ws-dynamic-fill-primary-default)",
      background: "var(--ws-dynamic-fill-primary-default)",
      backgroundImage: "none",
      color: "var(--ws-static-fill-container)",
      fontSize: "var(--text-ws-375)",
      fontWeight: "var(--ws-font-weight-medium)",
      boxShadow: "none",
      border: "none",
      marginTop: "var(--spacing-ws-5)",
      transition: "background-color 160ms ease",
      "&:hover": {
        backgroundColor: "var(--ws-dynamic-fill-primary-hover)",
        background: "var(--ws-dynamic-fill-primary-hover)",
      },
    },
    buttonArrowIcon: { display: "none !important" },
    footer: {
      background: "transparent",
      backgroundColor: "transparent",
      boxShadow: "none",
      border: "none",
      padding: 0,
      marginTop: "var(--spacing-ws-9)",
    },
    footerAction: { margin: "0 auto", justifyContent: "center" },
    /* The top bar already links sign in and sign up, so the card's own switch line goes. */
    footerAction__signIn: { display: "none !important" },
    footerAction__signUp: { display: "none !important" },
    footerActionText: { color: "var(--ws-static-text-subtle)", fontSize: "var(--text-ws-350)", fontWeight: "var(--ws-font-weight-normal)" },
    footerActionLink: {
      color: "var(--ws-static-text-strong)",
      fontSize: "var(--text-ws-350)",
      fontWeight: "var(--ws-font-weight-medium)",
      textDecoration: "underline",
      textUnderlineOffset: "3px",
      transition: "color 160ms ease",
      "&:hover": {
        color: "var(--ws-static-text-strong)",
        backgroundColor: "var(--ws-dynamic-fill-secondary-default)",
        borderRadius: "4px",
        boxShadow: "0 0 0 4px var(--ws-dynamic-fill-secondary-default)",
      },
    },
    footerItem: { display: "none !important" },
    footerPages: { display: "none !important" },
    badge: { display: "none !important" },
    branding: { display: "none !important" },
    otpCodeFieldInputs: { gap: "var(--spacing-ws-5)" },
    otpCodeFieldInput: {
      height: "var(--spacing-ws-19) !important",
      minHeight: "var(--spacing-ws-19) !important",
      borderRadius: "var(--radius-ws-control-lg)",
      backgroundColor: "var(--ws-static-fill-container)",
      boxShadow: "inset 0 0 0 1px var(--ws-static-stroke-base)",
      fontSize: "var(--text-ws-550)",
      lineHeight: "var(--leading-ws-700)",
      color: "var(--ws-static-text-strong)",
      "&:focus": { boxShadow: "inset 0 0 0 1.5px var(--ws-static-stroke-strong)" },
    },
    /* Figma 03: the address is part of the sentence under the title, not a boxed chip. Layout in globals.css. */
    identityPreview: {
      border: "none",
      borderRadius: 0,
      padding: 0,
      backgroundColor: "transparent",
      boxShadow: "none",
    },
    identityPreviewText: { color: "var(--ws-static-text-strong)", fontSize: "var(--text-ws-350)", lineHeight: "var(--leading-ws-500)", fontWeight: "var(--ws-font-weight-medium)" },
    formResendCodeLink: { color: "var(--ws-static-text-subtle)", fontSize: "var(--text-ws-325)", lineHeight: "var(--leading-ws-450)", fontWeight: "var(--ws-font-weight-normal)" },
    alert: { borderRadius: "var(--radius-ws-control-lg)", textAlign: "left" as const },
  },
};

/** Copy on the real Clerk fields. The component owns the inputs; these only rename them. */
export const brandkinClerkLocalization = {
  signIn: {
    start: {
      title: "Sign in to Adkin",
    },
  },
  signUp: {
    start: {
      title: "Create your account",
    },
    emailCode: {
      title: "Check your email",
      subtitle: "We sent a 6-digit code to",
      formSubtitle: "Verification code",
      resendButton: "Didn't get it? Resend code",
    },
  },
  formFieldLabel__emailAddress: "Work email",
  formFieldLabel__emailAddress_username: "Work email",
  formFieldLabel__password: "Password",
  formFieldInputPlaceholder__emailAddress: "you@company.com",
  formFieldInputPlaceholder__password: "Password",
  formFieldInputPlaceholder__signUpPassword: "At least 8 characters",
};

/*
 * Sign-in only, for now: buttons with a little depth, a soft top light and a shadow under them,
 * to see whether it suits Adkin before anything else changes.
 */
const plasticDark = {
  backgroundColor: "#1b1b1d",
  background: "linear-gradient(180deg, #3a3a3d 0%, #1b1b1d 52%, #111113 100%)",
  backgroundImage: "linear-gradient(180deg, #3a3a3d 0%, #1b1b1d 52%, #111113 100%)",
  boxShadow: "0 0 0 1px #0b0b0c, inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.4), 0 1px 2px rgba(0, 0, 0, 0.18), 0 4px 10px -2px rgba(0, 0, 0, 0.22)",
  transition: "box-shadow 160ms ease, transform 120ms ease, filter 160ms ease",
  "&:hover": {
    background: "linear-gradient(180deg, #46464a 0%, #232326 52%, #151517 100%)",
    backgroundImage: "linear-gradient(180deg, #46464a 0%, #232326 52%, #151517 100%)",
    backgroundColor: "#232326",
  },
  "&:active": {
    transform: "translateY(0.5px)",
    boxShadow: "0 0 0 1px #0b0b0c, inset 0 1px 2px rgba(0, 0, 0, 0.45), 0 1px 1px rgba(0, 0, 0, 0.12)",
  },
};

const plasticLight = {
  backgroundColor: "#ffffff",
  background: "linear-gradient(180deg, #ffffff 0%, #fbfbfb 60%, #f4f4f5 100%)",
  boxShadow: "0 0 0 1px rgba(15, 15, 15, 0.1), inset 0 1px 0 #ffffff, inset 0 -1px 0 rgba(15, 15, 15, 0.04), 0 1px 2px rgba(15, 15, 15, 0.06), 0 3px 8px -2px rgba(15, 15, 15, 0.08)",
  transition: "box-shadow 160ms ease, transform 120ms ease",
  "&:hover": {
    background: "linear-gradient(180deg, #ffffff 0%, #f7f7f8 60%, #efeff0 100%)",
    backgroundColor: "#f7f7f8",
    boxShadow: "0 0 0 1px rgba(15, 15, 15, 0.14), inset 0 1px 0 #ffffff, 0 1px 2px rgba(15, 15, 15, 0.08), 0 4px 10px -2px rgba(15, 15, 15, 0.1)",
  },
  "&:active": {
    transform: "translateY(0.5px)",
    boxShadow: "0 0 0 1px rgba(15, 15, 15, 0.14), inset 0 1px 2px rgba(15, 15, 15, 0.08)",
  },
};

export const signInClerkAppearance = {
  ...brandkinClerkAppearance,
  elements: {
    ...brandkinClerkAppearance.elements,
    socialButtonsBlockButton: { ...brandkinClerkAppearance.elements.socialButtonsBlockButton, ...plasticLight },
    formButtonPrimary: { ...brandkinClerkAppearance.elements.formButtonPrimary, ...plasticDark, border: "none" },
  },
};
