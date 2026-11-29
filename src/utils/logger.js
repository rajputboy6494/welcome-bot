function isDebugEnabled() {
  return String(process.env.DEBUG).toLowerCase() === 'true';
}

function formatLine(level, scope, message) {
  return `[${new Date().toISOString()}] [${level}] [${scope}] ${message}`;
}

function createLogger(scope = 'app') {
  return {
    info(message) {
      console.log(formatLine('INFO', scope, message));
    },
    warn(message) {
      console.warn(formatLine('WARN', scope, message));
    },
    error(message, err) {
      console.error(formatLine('ERROR', scope, message));
      if (err && err.stack) {
        console.error(err.stack);
      } else if (err) {
        console.error(String(err));
      }
    },
    debug(message) {
      if (isDebugEnabled()) {
        console.debug(formatLine('DEBUG', scope, message));
      }
    },
  };
}

module.exports = {
  createLogger,
};
