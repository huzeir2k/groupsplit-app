export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];

export function getMethodLabel(value: string): string {
  return PAYMENT_METHODS.find(m => m.value === value)?.label ?? 'Other';
}
