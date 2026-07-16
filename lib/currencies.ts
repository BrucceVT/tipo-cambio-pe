export interface Currency {
  code: string;
  name: string;
  flag: string;
  /** decimales típicos al mostrar montos en esta moneda */
  decimals: number;
}

export const CURRENCIES: Currency[] = [
  { code: "PEN", name: "Sol peruano", flag: "🇵🇪", decimals: 2 },
  { code: "USD", name: "Dólar estadounidense", flag: "🇺🇸", decimals: 2 },
  { code: "EUR", name: "Euro", flag: "🇪🇺", decimals: 2 },
  { code: "GBP", name: "Libra esterlina", flag: "🇬🇧", decimals: 2 },
  { code: "JPY", name: "Yen japonés", flag: "🇯🇵", decimals: 0 },
  { code: "CNY", name: "Yuan chino", flag: "🇨🇳", decimals: 2 },
  { code: "CHF", name: "Franco suizo", flag: "🇨🇭", decimals: 2 },
  { code: "CAD", name: "Dólar canadiense", flag: "🇨🇦", decimals: 2 },
  { code: "AUD", name: "Dólar australiano", flag: "🇦🇺", decimals: 2 },
  { code: "BRL", name: "Real brasileño", flag: "🇧🇷", decimals: 2 },
  { code: "MXN", name: "Peso mexicano", flag: "🇲🇽", decimals: 2 },
  { code: "CLP", name: "Peso chileno", flag: "🇨🇱", decimals: 0 },
  { code: "COP", name: "Peso colombiano", flag: "🇨🇴", decimals: 0 },
  { code: "ARS", name: "Peso argentino", flag: "🇦🇷", decimals: 2 },
  { code: "BOB", name: "Boliviano", flag: "🇧🇴", decimals: 2 },
  { code: "KRW", name: "Won surcoreano", flag: "🇰🇷", decimals: 0 },
  { code: "INR", name: "Rupia india", flag: "🇮🇳", decimals: 2 },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

export function getCurrency(code: string): Currency | undefined {
  return CURRENCIES.find((c) => c.code === code);
}

export function isSupportedCurrency(code: string): boolean {
  return CURRENCIES.some((c) => c.code === code);
}
