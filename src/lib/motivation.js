export const motivationOptions = [
  { value: '1', label: "1 - Won't Sell - 1031 exchange only" },
  { value: '2', label: '2 - Price Firm Cash Only' },
  { value: '3', label: '3 - Price Firm Cash or Paper' },
  { value: '4', label: '4 - Price Flexible Cash & Paper' },
  { value: '5', label: '5 - Paper for Equity' },
  { value: '6', label: '6 - Will take F&C Land for Equity' },
  { value: '7', label: '7 - Anything of equal & verifiable value' },
  { value: '8', label: '8 - Anything of Value for Equity' },
  { value: '9', label: '9 - Will Walk from Equity' },
  { value: '10', label: '10 - Will pay to walk from Equity' },
];

export function motivationLabel(value) {
  return motivationOptions.find((option) => Number(option.value) === Number(value))?.label || '—';
}
