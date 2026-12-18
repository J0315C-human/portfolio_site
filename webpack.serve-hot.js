const fs = require('fs');
const path = require('path');
const config = require('./webpack.config');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const WebpackCleanupPlugin = require('webpack-cleanup-plugin');

const sitePath = path.join(__dirname, 'public_html');

module.exports = {
  ...config,
  plugins: config.plugins.filter(
    plugin => !(plugin instanceof HtmlWebpackPlugin || plugin instanceof WebpackCleanupPlugin)
  ),
  devServer: {
    ...config.devServer,
    contentBase: sitePath,
    historyApiFallback: false,
    hot: false,
    liveReload: true,
    watchContentBase: true,
    injectClient: false,
    before(app) {
      // Include the reload client even on static pages without the animation bundle.
      app.get('*', (req, res, next) => {
        const requestPath = decodeURIComponent(req.path);
        const relativePath = requestPath.endsWith('/') ? `${requestPath}index.html` : requestPath;
        const filePath = path.resolve(sitePath, `.${relativePath}`);
        if (!filePath.startsWith(`${sitePath}${path.sep}`) || !filePath.endsWith('.html')) {
          return next();
        }

        fs.readFile(filePath, 'utf8', (error, html) => {
          if (error) return next();

          const client = '<script src="/webpack-dev-server.js"></script>';
          const bodyEnd = /<\/body\s*>/i;
          const page = bodyEnd.test(html) ? html.replace(bodyEnd, `${client}$&`) : html + client;
          res.type('html').send(page);
        });
      });
    }
  }
};
