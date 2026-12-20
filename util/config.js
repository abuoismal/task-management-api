// Central runtime configuration.
//
// Demo mode runs with an in-memory data store and needs no database or
// secrets, so anyone can clone this repo and try the API immediately.
// It is enabled automatically when MONGO_URL is not set, or explicitly
// with DEMO_MODE=true. Set MONGO_URL (and a real JWT_SECRET) to use
// MongoDB instead. The fallback JWT secret below is a public demo
// placeholder only — never rely on it outside local demo use.

const isDemoMode = () =>
  process.env.DEMO_MODE === 'true' || !process.env.MONGO_URL;

const getJwtSecret = () =>
  process.env.JWT_SECRET || 'demo-only-jwt-secret-change-me';

module.exports = { isDemoMode, getJwtSecret };
