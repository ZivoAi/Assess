export const requestLogRedaction = {
  paths: [
    'req.headers.authorization', 'req.headers["x-service-key"]',
    'req.headers.cookie', 'res.headers["set-cookie"]',
    'req.body', 'res.body', 'req.query', 'req.url',
    'req.remoteAddress', 'req.remotePort',
    'err.message', 'err.stack',
  ],
  censor: '[REDACTED]',
};
