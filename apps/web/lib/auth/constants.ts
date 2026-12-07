// Split out from session.ts so middleware.ts (which runs on Next's Edge
// runtime by default) can use these without pulling in session.ts's
// node:crypto import — Edge can't load node:crypto, and middleware.ts
// importing anything from a module that does fails the whole bundle, not
// just the unused part.
export const SESSION_COOKIE_NAME = "session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days
