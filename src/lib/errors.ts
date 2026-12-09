// User-facing error messages, keyed by a stable error code.
// The browser only ever sees these strings, never raw server errors.

export const ERROR_MESSAGES = {
  INVALID_INPUT: "Please check the information you entered and try again.",
  INVALID_URL: "Please enter a valid website address, like example.com.",
  UNSUPPORTED_SCHEME: "Only http:// and https:// website addresses are supported.",
  URL_TOO_LONG: "That address is too long. Please use a shorter URL.",
  CREDENTIALS_IN_URL: "Website addresses with a username or password can't be audited.",
  PORT_NOT_ALLOWED: "Only standard web ports (80 and 443) are supported.",
  PRIVATE_ADDRESS: "That address points to a private or internal network and can't be audited.",
  NOT_FOUND_DNS: "We couldn't find this website. Check the address and try again.",
  RATE_LIMITED: "You've run several audits in a short time. Please wait a few minutes and try again.",
  QUOTA: "Our audit service is busy right now (usage limit reached). Please try again later.",
  UNREACHABLE: "Google PageSpeed couldn't load this website. Make sure it's public and online, then try again.",
  TIMEOUT: "The audit took too long to finish. Large sites sometimes time out — please try again.",
  UPSTREAM_ERROR: "The audit service returned an unexpected error. Please try again in a moment.",
  AI_UNAVAILABLE: "AI recommendations are temporarily unavailable. Your measured results above are unaffected.",
  AUDIT_NOT_FOUND: "We couldn't find that audit.",
  NOT_FOUND: "Not found.",
  UNAUTHORIZED: "Please sign in to continue.",
  FORBIDDEN: "You don't have permission to do that.",
  INVALID_LOGIN: "Invalid email or password.",
  LOGIN_RATE_LIMITED: "Too many failed sign-in attempts. Please wait 15 minutes and try again.",
  BAD_ORIGIN: "Request blocked for security reasons. Please reload the page and try again.",
  SERVER_ERROR: "Something went wrong on our side. Please try again.",
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

export function errorMessage(code: ErrorCode): string {
  return ERROR_MESSAGES[code];
}
