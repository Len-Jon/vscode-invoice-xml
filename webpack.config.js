//@ts-check
'use strict';

const path = require('path');
const webpack = require('webpack');

const dist = path.resolve(__dirname, 'dist');

/** 扩展宿主（Node.js）侧的打包配置 */
/** @type {import('webpack').Configuration} */
const extensionConfig = {
  name: 'extension',
  target: 'node',
  mode: 'none',
  entry: './src/extension.ts',
  output: {
    path: dist,
    filename: 'extension.js',
    libraryTarget: 'commonjs2'
  },
  externals: {
    // vscode 模块由 VS Code 运行时提供，不打包进去
    vscode: 'commonjs vscode'
  },
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader',
            options: { compilerOptions: { noEmit: false } }
          }
        ]
      }
    ]
  },
  devtool: 'nosources-source-map',
  infrastructureLogging: { level: 'log' }
};

/** Webview（浏览器）侧的打包配置：包含 html2canvas 与 jsPDF */
/** @type {import('webpack').Configuration} */
const webviewConfig = {
  name: 'webview',
  target: 'web',
  mode: 'none',
  entry: './src/webview/invoiceWebview.ts',
  output: {
    path: dist,
    filename: 'webview/invoiceWebview.js',
    // 不使用自动探测：Webview 的 document.currentScript 不可靠
    publicPath: ''
  },
  // 只产出一个自包含脚本，避免动态 chunk 在 CSP 下额外加载
  optimization: { splitChunks: false },
  plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader',
            options: { compilerOptions: { noEmit: false } }
          }
        ]
      }
    ]
  },
  devtool: 'nosources-source-map'
};

module.exports = [extensionConfig, webviewConfig];
