export function modelServiceUrl(path: string) {
  const configuredBase = process.env.COAL_MODEL_API_URL ?? 'http://127.0.0.1:8000'
  const base = new URL(configuredBase)

  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('COAL_MODEL_API_URL must be an HTTP(S) origin without embedded credentials.')
  }

  return new URL(path, base.origin)
}
