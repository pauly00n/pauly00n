// lint rules: next's defaults for react and typescript.

import nextCoreWebVitals from "eslint-config-next/core-web-vitals"
import nextTypescript from "eslint-config-next/typescript"

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "design-sketches/**"] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  // components here set state inside effects on purpose (to read browser-only values after mount)
  { rules: { "react-hooks/set-state-in-effect": "off" } },
]

export default eslintConfig
