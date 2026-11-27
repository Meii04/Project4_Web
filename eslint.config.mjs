import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Dự án lấy dữ liệu phía client (giống app mobile) bằng useEffect + setState,
      // và đọc localStorage sau khi mount để tránh lệch hydration.
      "react-hooks/set-state-in-effect": "off",
      // Payload JSON từ backend chưa có schema -> cho phép any có chủ đích.
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
