/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  env: {
    browser: true,
    commonjs: true,
    es6: true,
    node: true,
  },
  extends: ["eslint:recommended", "prettier"],
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    ecmaFeatures: {
      jsx: true,
    },
  },
  rules: {
    "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    "no-undef": "off",
    "no-empty": "warn",
  },
  ignorePatterns: [
    "node_modules/",
    "build/",
    "public/",
    "deploy-package/",
    "scratch/",
    "sections/",
    "extensions/",
    "app/data/sections.server.ts",
  ],
};
