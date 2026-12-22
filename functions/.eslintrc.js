module.exports = {
    root: true,
    env: {
        es2021: true,
        node: true,
    },
    extends: [
        "eslint:recommended",
        "plugin:import/errors",
        "plugin:import/warnings",
        "plugin:import/typescript",
        "google",
        "plugin:@typescript-eslint/recommended",
    ],
    parser: "@typescript-eslint/parser",
    parserOptions: {
        project: ["tsconfig.json", "tsconfig.dev.json"],
        tsconfigRootDir: __dirname,
        sourceType: "module",
    },
    ignorePatterns: ["/lib/**/*"],
    plugins: ["@typescript-eslint", "import"],
    rules: {
        // tsc resolves the imports, and it knows about package "exports"
        "import/no-unresolved": "off",
        "indent": ["error", 4],
        "max-len": ["error", {code: 110}],
        "quotes": ["error", "double"],
        // the types say what these would repeat
        "require-jsdoc": "off",
        "valid-jsdoc": "off",
    },
};
