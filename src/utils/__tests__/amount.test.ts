import { parseAmount } from '../amount';

describe('parseAmount', () => {
  it.each([
    ['1,000', 1000],
    ['1,250.50', 1250.5],
    ['1.250,50', 1250.5],
    ['12,50', 12.5],
    ['12.5', 12.5],
    ['12.', 12],
    ['.5', 0.5],
    ['0.05', 0.05],
    [' 1 250 ', 1250],
    ['1,234,567.89', 1234567.89],
    ['1.234.567', 1234567],
    ['1000', 1000],
  ])('reads %s', (text, expected) => {
    expect(parseAmount(text)).toEqual({ value: expected });
  });

  it.each(['', '12abc', '-5', '1.000', '1.234', '12.345', '1,00,0', '1,2,3', '1,2.3', '1.2.3', '.', '1,000,50'])(
    'rejects %p',
    text => {
      expect(parseAmount(text).error).toBeDefined();
    }
  );

  it('has no decimals for yen', () => {
    expect(parseAmount('1,000', 0)).toEqual({ value: 1000 });
    expect(parseAmount('12.5', 0).error).toBeDefined();
  });
});
