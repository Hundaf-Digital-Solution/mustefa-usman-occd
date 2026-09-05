module.exports = {
  root: true,
  extends: ["@occd/eslint-config/node"],
  parserOptions: {
    tsconfigRootDir: __dirname,
    project: ["./tsconfig.json"],
  },
};
