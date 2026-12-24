export function requireServerEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required.`);
  }
  return value;
}

export function validateServerEnv() {
  requireServerEnv("DATABASE_URL");
  requireServerEnv("SESSION_SECRET");

  const bootstrapPassword = process.env.PROVIDER_BOOTSTRAP_PASSWORD;
  if (bootstrapPassword && bootstrapPassword.length < 12) {
    throw new Error(
      "PROVIDER_BOOTSTRAP_PASSWORD must contain at least 12 characters."
    );
  }
}
