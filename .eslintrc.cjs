module.exports = {
  root: true,
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
  },
  env: {
    node: true,
    jest: true,
  },
  extends: ['eslint:recommended'],
  ignorePatterns: ['dist', 'node_modules'],
};
