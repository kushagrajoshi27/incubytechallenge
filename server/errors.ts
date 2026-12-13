import type { ErrorRequestHandler } from 'express'
import { z } from 'zod'

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message })
  } else if (err instanceof z.ZodError) {
    const issue = err.issues[0]!
    const field = issue.path.join('.') || 'Request'
    res.status(400).json({ error: field + ': ' + issue.message })
  } else if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    res.status(err.status).json({ error: 'Expected a JSON request of at most 16 KB.' })
  } else {
    if (process.env.NODE_ENV !== 'test') console.error(err)
    res.status(500).json({ error: 'Could not complete the request. Please try again.' })
  }
}
