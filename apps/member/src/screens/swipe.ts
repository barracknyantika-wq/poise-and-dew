/**
 * A horizontal swipe on the Calendar: 1 to the later page (finger moved left), -1 to the earlier
 * page, 0 when the move was too small. The month grid and the week strip use the same threshold.
 */
export function swipeDirection(offsetX: number, velocityX = 0): -1 | 0 | 1 {
  if (offsetX < -60 || velocityX < -500) return 1;
  if (offsetX > 60 || velocityX > 500) return -1;
  return 0;
}
