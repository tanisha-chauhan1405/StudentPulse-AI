export function notFound(req, res, _next) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  console.error('[API Error]', err.message);

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details.join('. '), errors: details });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid identifier format for ${err.path}.` });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'A record with that unique value already exists.' });
  }

  if (err.name === 'ZodError') {
    const details = err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`);
    return res.status(400).json({ message: details.join('; '), errors: details });
  }

  const status = err.statusCode || 500;
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
}
