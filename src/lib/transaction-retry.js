export async function withSerializationRetry(operation, maxAttempts = 12) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (error?.code !== "P2034" || attempt === maxAttempts - 1) {
        throw error;
      }

      const backoff = Math.min(25 * 2 ** attempt, 500);
      const jitter = Math.floor(Math.random() * 50);
      await new Promise((resolve) => setTimeout(resolve, backoff + jitter));
    }
  }

  throw new Error("Transaction retry attempts were exhausted.");
}
