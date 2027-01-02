/** Shown above the sign-in form, picked by ?error= in the address. */
export const SIGN_IN_ERRORS: Record<string, string> = {
  expired: "That sign-in link has expired or was already used. Ask for a new email and open only the newest one.",
  browser: "That link opened in a different browser from the one that asked for it, so we could not sign you in. Ask for a new email here, then open it in this same browser.",
  link: "That sign-in link did not work. Ask for a new email.",
  google: "Google sign-in is not available right now. Use your email instead.",
};
