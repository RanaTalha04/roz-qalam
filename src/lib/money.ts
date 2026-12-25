/** Money is stored as whole paisa (1 rupee = 100 paisa). */
export function rupeesToPaisa(rupees: number): number {
  return Math.round(rupees * 100);
}

export function formatPaisa(paisa: number): string {
  const rupees = paisa / 100;
  const hasFraction = paisa % 100 !== 0;
  return (
    'Rs ' +
    rupees.toLocaleString('en-PK', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
