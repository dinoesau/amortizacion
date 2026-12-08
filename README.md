# Amortización

Simulador de tabla de amortización (tasa fija, sistema francés). HTML + CSS + JS puro, sin dependencias.

## Setup

```bash
cd amortizacion
python3 -m http.server 8080
```

Abrir http://localhost:8080/

## Uso

1. Llena monto, plazo (Meses / Años), tasa anual y CAT sin IVA.
2. Clic en Calcular tabla.
3. El cálculo interno siempre usa meses (`n = años × 12`).

Ejemplo: `54068`, `24` meses, `13.88%`, `14.9%` → mensualidad `$2,592.90`.

## Archivos

- `index.html`
- `styles.css`
- `app.js`

## Deploy

Deploy automático con Cloudflare Pages en cada push a `main` (pestaña Pages > Upload assets / Import from Git, sin build command).

> Nota: los PRs generan preview deploys automaticos en Cloudflare Pages.
