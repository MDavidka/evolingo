const { getDefaultConfig } = require('expo/metro-config');
const { withAgentSimulator } = require('agent-simulator/runtime/metro-plugin');
const { createArlenApiMiddleware } = require('./server/arlen-api');

const config = withAgentSimulator(getDefaultConfig(__dirname));
const arlenApiMiddleware = createArlenApiMiddleware();
const prevEnhanceMiddleware = config.server?.enhanceMiddleware;

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware, metroServer) => {
    const wrapped = prevEnhanceMiddleware
      ? prevEnhanceMiddleware(metroMiddleware, metroServer)
      : metroMiddleware;
    return (req, res, next) => {
      if (req.url && req.url.startsWith('/api/arlen')) {
        return arlenApiMiddleware(req, res, () => wrapped(req, res, next));
      }
      return wrapped(req, res, next);
    };
  },
};

module.exports = config;
