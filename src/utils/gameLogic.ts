export const calculateBonusPoints = (guess: number | null, actual: number): number => {
  if (guess === null) return 0;
  const diff = Math.abs(guess - actual);
  if (diff === 0) return 1000;
  if (diff <= 3) return 500;
  if (diff <= 10) return 100;
  return 0;
};

export const isOverflowing = (marbles: { position: { y: number } }[], rimY: number): boolean => {
  return marbles.some(m => m.position.y < rimY);
};
