export function floorDisplayPlaces(floor) {
  const positioned = floor.places.filter(place => Number.isFinite(place.x) && Number.isFinite(place.y));
  if (floor.geometry) return positioned;
  const unplaced = floor.places.filter(place => !place.access &&
    (!Number.isFinite(place.x) || !Number.isFinite(place.y)));
  if (!unplaced.length) return positioned;
  const order = new Intl.Collator(undefined, {numeric: true, sensitivity: "base"});
  unplaced.sort((a, b) => order.compare(a.unit || a.name, b.unit || b.name)
    || order.compare(a.name, b.name) || a.id.localeCompare(b.id));
  const mask = floor.shape?.some(row => row.includes("1")) ? floor.shape : null;
  // Fit directory placeholders inside the supplied footprint. These positions
  // belong to the viewer only and are never sent to the routing API.
  let slots = [];
  for (let columns = 8; slots.length < unplaced.length; columns += 4) {
    const step = 100 / columns;
    const candidates = [];
    for (let row = 0; row < columns; row++) {
      for (let col = 0; col < columns; col++) {
        if (row % 3 === 1 || col === Math.floor(columns / 2)) continue;
        const x = (col + .5) * step, y = (row + .5) * step;
        if (mask?.length && mask[Math.floor(y * mask.length / 100)][Math.floor(x * mask.length / 100)] !== "1") {
          continue;
        }
        if (positioned.some(place => Math.abs(place.x - x) < step * .7 && Math.abs(place.y - y) < step * .7)) {
          continue;
        }
        candidates.push({x, y, slotSize: Math.min(10, step * .7)});
      }
    }
    slots = candidates;
  }
  return [...positioned, ...unplaced.map((place, index) => ({
    ...place, ...slots[Math.floor((index + .5) * slots.length / unplaced.length)], schematic: true,
  }))];
}

// Draw a visual connection for directory-only placements. The pixel route
// stays inside the schematic and avoids the blocks shown in that view.
export function containsPoint(ring, x, y) {
  let inside = false;
  let [ax, ay] = ring.at(-1);
  for (const [bx, by] of ring) {
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
    ax = bx;
    ay = by;
  }
  return inside;
}

export function directoryArrow(start, end, blocks, width, height, inside, exact = false) {
  const stride = Math.max(5, Math.max(width, height) / 85);
  const columns = Math.ceil(width / stride), rows = Math.ceil(height / stride);
  const slot = ([x, y]) => Math.floor(y / stride) * columns + Math.floor(x / stride);
  const center = index => [(index % columns + .5) * stride, (Math.floor(index / columns) + .5) * stride];
  const first = slot(start), last = slot(end);
  const previous = new Map([[first, null]]);
  const queue = [first];
  const obstacles = blocks.filter(block => !block.place || (block.place.id !== start[2] && block.place.id !== end[2]));
  for (let i = 0; i < queue.length && !previous.has(last); i++) {
    const cell = queue[i];
    const x = cell % columns, y = Math.floor(cell / columns);
    const next = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [col, row] of next) {
      const target = row * columns + col;
      if (col < 0 || col >= columns || row < 0 || row >= rows || previous.has(target)) continue;
      const [px, py] = center(target);
      if (target !== last && (!inside(px, py) || obstacles.some(box => box.ring
        ? containsPoint(box.ring, px, py)
        : px >= box.left - 2 && px <= box.left + box.w + 2 && py >= box.top - 2 && py <= box.top + box.h + 2))) continue;
      previous.set(target, cell);
      queue.push(target);
    }
  }
  if (!previous.has(last)) return exact ? [] : [start, end];
  if (first === last) return [start, end];
  const path = [];
  for (let cell = last; cell !== null; cell = previous.get(cell)) path.push(cell);
  path.reverse();
  return [start, ...path.filter((cell, i) => i === 0 || i === path.length - 1
    || cell - path[i - 1] !== path[i + 1] - cell).map(center), end];
}

// The directory gives points. Build a schematic with rows ordered top to bottom
// in floor-local coordinates and frontage ordered left to right along each aisle.
export function layoutFloorPlan(places, width, height) {
  const ordered = [...places].sort((a, b) => a.y - b.y || a.x - b.x);
  const columns = Math.max(2, Math.ceil(Math.sqrt(ordered.length * 1.4) / 2) * 2);
  const rows = Math.ceil(ordered.length / columns);
  const frame = {left: width * .05, top: height * .09, w: width * .9, h: height * .82};
  const rowAisles = Math.ceil(rows / 2);
  const aisle = Math.min(frame.w * .13, frame.h / (rowAisles + 1 + rows * .8), 50);
  const edge = aisle / 2;
  const unitH = (frame.h - aisle - rowAisles * aisle) / rows;
  const unitW = (frame.w - 2 * aisle) / columns;
  const middle = columns / 2;
  const crossAisles = [];
  const blocks = [];
  const minimumX = Math.min(...places.map(place => place.x));
  const spanX = Math.max(1, Math.max(...places.map(place => place.x)) - minimumX);

  for (let row = 0; row < rows; row++) {
    const top = frame.top + edge + row * unitH + Math.floor((row + 1) / 2) * aisle;
    const shops = ordered.slice(row * columns, (row + 1) * columns).sort((a, b) => a.x - b.x);
    let nextColumn = 0;
    shops.forEach((place, index) => {
      const preferred = Math.round((place.x - minimumX) / spanX * (columns - 1));
      const column = Math.max(nextColumn, Math.min(preferred, columns - shops.length + index));
      nextColumn = column + 1;
      const left = frame.left + edge + column * unitW + (column >= middle ? aisle : 0);
      blocks.push({place, left, top, w: unitW, h: unitH,
        x: left + unitW / 2, y: top + unitH / 2, facesDown: row % 2 === 0});
    });
    if (row % 2 === 0) crossAisles.push(top + unitH + aisle / 2);
  }
  return {frame, aisle, crossAisles, blocks};
}
