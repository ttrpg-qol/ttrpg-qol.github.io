export const HEX_RADIUS = 45;
export const HEX_HALF_HEIGHT = 39;
export const HEX_COLUMN_STEP = 67.5;

export const hexId = (col, row) => String(col).padStart(2, '0') + String(row).padStart(2, '0');

export function hexCenter(col, row) {
  return [45 + (col - 1) * HEX_COLUMN_STEP, 40 + (row - 1) * 78 + (col % 2 === 0 ? 39 : 0)];
}

export function hexPoints(x, y) {
  return [[x-45,y],[x-22.5,y-39],[x+22.5,y-39],[x+45,y],[x+22.5,y+39],[x-22.5,y+39]];
}

export function hexMapSize(columns, rows) {
  return [90 + (columns - 1) * HEX_COLUMN_STEP, 80 + (rows - 1) * 78 + (columns > 1 ? 39 : 0)];
}

// Neighbors are ordered by the corresponding polygon edge (vertex i to i+1).
export function hexNeighbors(col, row) {
  const offset = col % 2 === 0 ? 0 : -1;
  return [[col-1,row+offset],[col,row-1],[col+1,row+offset],
    [col+1,row+offset+1],[col,row+1],[col-1,row+offset+1]];
}
