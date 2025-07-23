import type { Configuration } from 'webpack';
import webpack from 'webpack';

import { rules } from './webpack.rules';
import { plugins } from './webpack.plugins';

rules.push({
  test: /\.css$/,
  use: [
    { loader: 'style-loader' }, 
    { loader: 'css-loader' }, 
    { loader: 'postcss-loader' }
  ],
});

export const rendererConfig: Configuration = {
  target: 'electron-renderer',
  mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
  module: {
    rules,
  },
  plugins: [
    ...plugins,
    // Provide polyfills for Node.js globals and modules
    new webpack.ProvidePlugin({
      Buffer: ['buffer', 'Buffer'],
      process: 'process/browser',
    }),
    // Define globals that might be missing
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
      'global': 'globalThis',
    }),
  ],
  resolve: {
    extensions: ['.js', '.ts', '.jsx', '.tsx', '.css'],
    fallback: {
      // Node polyfills for webpack 5 - but don't override electron's native modules
      "path": require.resolve("path-browserify"),
      "os": require.resolve("os-browserify/browser"),
      "crypto": require.resolve("crypto-browserify"),
      "buffer": require.resolve("buffer"),
      "stream": require.resolve("stream-browserify"),
      "events": require.resolve("events"),
      "util": require.resolve("util"),
      "assert": require.resolve("assert"),
      "process": require.resolve("process/browser"),
      // Don't polyfill these - let electron provide them
      "fs": false,
      "net": false,
      "tls": false,
      "child_process": false,
      "module": false,
    }
  },
  // For electron-renderer, configure Node.js environment based on mode
  node: {
    __dirname: process.env.NODE_ENV === 'development',
    __filename: process.env.NODE_ENV === 'development',
  },
  // Use 'this' for electron-renderer compatibility
  output: {
    globalObject: 'this',
  },
  // Optimize for development
  optimization: {
    minimize: false,
  },
};
