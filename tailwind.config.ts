import type { Config } from "tailwindcss";

/**
 * Paleta principal solicitada en el prompt:
 * Blanco, Beige, Dorado, Amarillo, Azul marino, Gris, Negro.
 * Se usa además el verde/rojo estándar de Tailwind únicamente para los
 * estados que el propio prompt describe con esos colores (asistencia
 * "SÍ/NO" y multas "Pagado/Pendiente"). Al usar theme.extend, la paleta
 * estándar de Tailwind sigue disponible junto a estos colores propios.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        blanco: "#FFFFFF",
        beige: "#F1E9D8",
        dorado: "#C9A227",
        amarillo: "#F4C20D",
        marino: "#16233F",
        gris: "#7C818C",
        negro: "#1A1A1A",
      },
      // Fuente del sistema (San Francisco en iPhone); Inter como respaldo.
      // "brand" conserva la tipografía condensada solo para el nombre del club.
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "var(--font-body)",
          "sans-serif",
        ],
        display: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "var(--font-body)",
          "sans-serif",
        ],
        brand: ["var(--font-display)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 8px 24px rgba(22,35,63,0.08), 0 1px 3px rgba(22,35,63,0.06)",
        soft: "0 4px 14px rgba(22,35,63,0.06)",
        float: "0 10px 30px rgba(22,35,63,0.18)",
      },
      borderRadius: {
        "4xl": "1.75rem",
      },
    },
  },
  plugins: [],
};

export default config;
