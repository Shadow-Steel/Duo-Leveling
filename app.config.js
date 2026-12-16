// Adds the web address prefix when building the web version for GitHub Pages
// (served from https://<user>.github.io/<repo>/). Everything else lives in app.json.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...(config.experiments || {}),
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
