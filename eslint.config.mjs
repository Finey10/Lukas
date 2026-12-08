import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: ["public/ort/**"],
  },
  ...nextVitals,
  ...nextTs,
];

export default eslintConfig;
