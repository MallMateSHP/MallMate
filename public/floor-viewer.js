import {containsPoint, directoryArrow, floorDisplayPlaces, layoutFloorPlan} from "./floor-plan.js";
import {facilityKind, facilitySigns} from "./facilities.js";
import {logoBacking, storeLogo} from "./store-logos.js";
import {floorColors, mapColors, routeColors, shopGroup} from "./map-palette.js";

export function setupDirectoryMap(canvas, {
  floor, network, route, preview, stepIndex, start, destination, selected, highlight, onSelect, schematicLabel,
  initialMode, onMode, loadingLabel, failureLabel, previewLabel, directionOnly, transferUnavailable,
}) {
  const stage = canvas.closest(".map-stage");
  const viewport = stage.closest(".map-scroll");
  const viewer = viewport.closest(".floor-viewer");
  const tooltip = stage.querySelector(".map-tooltip");
  const threeHost = viewer.querySelector(".map-3d");
  const status = viewer.querySelector(".map-status");
  const routeStatus = viewer.querySelector(".map-route-status");
  const help = viewer.querySelector(".map-orbit-help");
  let three = null;
  let mode = "2d";
  let modeRequest = 0;
  const known = floorDisplayPlaces(floor);
  const displayed = new Map(known.map(place => [place.id, place]));
  const walkways = (network?.edges ?? []).filter(edge => edge.kind === "walk" && network.nodes[edge.from].floor === floor.id)
    .map(edge => ({start: network.nodes[edge.from], end: network.nodes[edge.to]}));
  const transfers = new Map();
  for (const edge of network?.edges ?? []) {
    if (edge.kind === "walk") continue;
    for (const id of [edge.from, edge.to]) {
      const node = network.nodes[id];
      if (node.floor === floor.id) transfers.set(node, edge.kind);
    }
  }
  const steps = route?.steps ?? [];
  const current = steps[stepIndex];
  const pathsOnFloor = steps => steps.filter(step => step.kind === "walk" && step.start.floor === floor.id);
  let paths = pathsOnFloor(steps);
  const startNode = steps[0]?.start ?? route?.arrival;
  const endNode = route?.arrival;
  const onFloor = node => node?.floor === floor.id && Number.isFinite(node.x) && Number.isFinite(node.y);
  const origin = route ? startNode : displayed.get(start?.id);
  const target = route ? (route.remaining ? null : endNode) : displayed.get(destination?.id);
  const canShowBearing = !route && onFloor(origin) && onFloor(target) && origin.id !== target.id;
  const ratio = floor.ratio ?? 1;
  const geometry = floor.geometry;
  const outlines = geometry ? [geometry.outline, ...(geometry.outlines ?? [])] : [];
  let previewRoute, previewPending = Boolean(preview), activeViewer = true;
  if (preview) preview.then(result => {
    if (!activeViewer) return;
    previewPending = false;
    if (result.mapSource === "directory") {
      scheduleDraw();
      return;
    }
    previewRoute = result;
    paths = pathsOnFloor(result.steps);
    if (routeStatus && (paths.length || onFloor(result.arrival))) {
      routeStatus.textContent = previewLabel(result);
      routeStatus.hidden = false;
    }
    scheduleDraw();
  }).catch(() => {
    if (!activeViewer) return;
    previewPending = false;
    if (routeStatus && routeStatus.hidden && start.floor !== destination.floor) {
      routeStatus.textContent = transferUnavailable;
      routeStatus.hidden = false;
    }
    scheduleDraw();
  });
  const shape = floor.shape?.length ? floor.shape : null;
  const gridStep = shape ? 100 / shape.length : 0;
  const outline = shape ? shape.flatMap((row, y) => [...row].flatMap((value, x) => value === "1" ? [[x, y]] : [])) : [];
  const fitted = geometry ? [...outlines.flat().map(([x, y]) => ({x, y})), ...known] : outline.length ? outline.flatMap(([x, y]) => [
    {x: x * gridStep, y: y * gridStep}, {x: (x + 1) * gridStep, y: (y + 1) * gridStep},
  ]) : paths.length ? paths.flatMap(path => [path.start, path.end]) : known;
  const minX = Math.min(...fitted.map(node => node.x)), maxX = Math.max(...fitted.map(node => node.x));
  const minY = Math.min(...fitted.map(node => node.y)), maxY = Math.max(...fitted.map(node => node.y));
  const aspect = (maxX - minX) * ratio / Math.max(6, maxY - minY);
  const diagramRatio = Math.max(.75, Math.min(1.65, aspect));
  viewer.style.setProperty("--plan-ratio", diagramRatio);
  let zoom = route && paths.length && !route.inferred ? 1.75 : 1;
  let drag = null;
  let wasDragged = false;
  let hitAreas = [];
  let plannedCenters = new Map();
  const logos = new Map();
  let drawFrame = 0;
  function scheduleDraw() {
    if (drawFrame) return;
    drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      draw();
    });
  }
  function loadLogo(logo) {
    if (logos.has(logo.url)) return logos.get(logo.url);
    const image = new Image();
    image.onload = scheduleDraw;
    image.src = logo.url;
    logos.set(logo.url, image);
    return image;
  }

  function getPoint(node, width, height) {
    const center = plannedCenters.get(node.id);
    if (center) return center;
    const minSpan = paths.length ? 19 : 6;
    const margin = Math.min(39, Math.max(16, Math.min(width, height) * .075));
    const scale = Math.max(0, Math.min((width - 2 * margin) / Math.max(minSpan, (maxX - minX) * ratio),
      (height - 2 * margin) / Math.max(minSpan, maxY - minY)));
    return [
      width / 2 + (node.x - (minX + maxX) / 2) * ratio * scale,
      height / 2 + (node.y - (minY + maxY) / 2) * scale,
    ];
  }

  function draw() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 3072 / Math.max(width, height));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const ctx = canvas.getContext("2d");
    ctx.scale(density, density);
    const bearing = canShowBearing && !previewPending && !previewRoute;
    const guiding = bearing || paths.length > 0 || onFloor(current?.start);
    const plan = shape || walkways.length ? null : layoutFloorPlan(known, width, height);
    plannedCenters = new Map(plan?.blocks.map(block => [block.place.id, [block.x, block.y]]));
    const point = node => getPoint(node, width, height);
    hitAreas = [];
    const model = three && mode === "3d" ? {tiles: [], walls: [], lanes: [], shops: [],
      tracks: [], arrows: [], markers: []} : null;

    ctx.fillStyle = floorColors.surround;
    ctx.fillRect(0, 0, width, height);
    const frame = plan?.frame ?? {left: 12, top: 13, w: width - 24, h: height - 26};
    ctx.fillStyle = floorColors.surface;
    ctx.strokeStyle = floorColors.outline;
    ctx.lineWidth = 3;
    const ringPoints = ring => ring.map(([x, y]) => point({x, y}));
    const footprint = outlines.map(ringPoints);
    const voids = geometry?.voids.map(ringPoints) ?? [];
    function trace(ring) {
      ctx.moveTo(...ring[0]);
      for (const vertex of ring.slice(1)) ctx.lineTo(...vertex);
      ctx.closePath();
    }
    if (footprint.length) {
      ctx.beginPath();
      footprint.forEach(trace);
      ctx.fill();
      if (geometry.corridors) {
        const {size, runs} = geometry.corridors;
        const step = 100 / size;
        const tiles = runs.map(([x, y, length]) => {
          const [left, top] = point({x: x * step, y: y * step});
          const [right, bottom] = point({x: (x + length) * step, y: (y + 1) * step});
          return {left, top, w: right - left, h: bottom - top};
        });
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        for (const {left, top, w, h} of tiles) ctx.rect(left, top, w, h);
        ctx.fillStyle = routeColors.corridor;
        ctx.fill();
        ctx.restore();
        if (model) model.corridors = tiles;
      }
      ctx.fillStyle = floorColors.atrium;
      ctx.strokeStyle = floorColors.atriumEdge;
      ctx.lineWidth = 1.5;
      for (const ring of voids) {
        ctx.beginPath();
        trace(ring);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      footprint.forEach(trace);
      ctx.strokeStyle = floorColors.outline;
      ctx.lineWidth = 3;
      ctx.stroke();
      if (model) {
        model.footprint = {outlines: footprint, voids};
        for (const ring of footprint) {
          ring.forEach((vertex, i) => model.walls.push([vertex, ring[(i + 1) % ring.length]]));
        }
      }
    } else if (shape) {
      ctx.beginPath();
      for (const [x, y] of outline) {
        const [left, top] = point({x: x * gridStep, y: y * gridStep});
        const [right, bottom] = point({x: (x + 1) * gridStep, y: (y + 1) * gridStep});
        ctx.rect(left, top, right - left, bottom - top);
        model?.tiles.push({left, top, w: right - left, h: bottom - top});
      }
      ctx.fill();
      ctx.beginPath();
      for (const [x, y] of outline) {
        const [l, t] = point({x: x * gridStep, y: y * gridStep});
        const [r, b] = point({x: (x + 1) * gridStep, y: (y + 1) * gridStep});
        if (shape[y - 1]?.[x] !== "1") boundary([l, t], [r, t]);
        if (shape[y + 1]?.[x] !== "1") boundary([l, b], [r, b]);
        if (shape[y][x - 1] !== "1") boundary([l, t], [l, b]);
        if (shape[y][x + 1] !== "1") boundary([r, t], [r, b]);
      }
      ctx.stroke();
    } else {
      ctx.fillRect(frame.left, frame.top, frame.w, frame.h);
      ctx.strokeRect(frame.left, frame.top, frame.w, frame.h);
      if (model) {
        const {left, top, w, h} = frame;
        const corners = [[left, top], [left + w, top], [left + w, top + h], [left, top + h]];
        model.tiles.push(frame);
        corners.forEach((corner, i) => model.walls.push([corner, corners[(i + 1) % corners.length]]));
      }
    }
    function boundary(a, b) {
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      model?.walls.push([a, b]);
    }
    if (plan) {
      const {aisle, crossAisles} = plan;
      ctx.fillStyle = routeColors.corridor;
      ctx.fillRect(width / 2 - aisle / 2, frame.top + 2, aisle, frame.h - 4);
      model?.lanes.push({start: [width / 2, frame.top], end: [width / 2, frame.top + frame.h], width: aisle});
      for (const center of crossAisles) {
        ctx.fillRect(frame.left + 2, center - aisle / 2, frame.w - 4, aisle);
        model?.lanes.push({start: [frame.left, center], end: [frame.left + frame.w, center], width: aisle});
      }
    }

    function dot(node, size, fill, label, primary = false) {
      const [x, y] = point(node);
      if (label) model?.markers.push({point: [x, y], color: fill, label, primary});
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      if (label) {
        ctx.font = "700 11px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(label, x, y + .5);
      }
    }

    function line(from, to, width, color, points = [from, to]) {
      ctx.beginPath();
      ctx.moveTo(...point(from));
      for (const node of points.slice(1)) ctx.lineTo(...point(node));
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    function drawArrow([sx, sy], [ex, ey], fraction, color, size = 1, raised = false) {
      if (Math.hypot(ex - sx, ey - sy) < 1) return;
      model?.arrows.push({from: [sx, sy], to: [ex, ey], fraction, color, raised});
      ctx.save();
      ctx.translate(sx + (ex - sx) * fraction, sy + (ey - sy) * fraction);
      ctx.rotate(Math.atan2(ey - sy, ex - sx));
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, -8);
      ctx.closePath();
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }

    function routeArrows(points, color, preferCorridor = false, raised = false) {
      const segments = points.slice(1).map((to, i) => {
        const from = points[i];
        return {from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1])};
      });
      const corridor = preferCorridor ? segments.slice(1, -1) : segments;
      const long = corridor.filter(segment => segment.length >= 45);
      if (long.length) {
        for (const {from, to, length} of long) {
          const count = Math.max(1, Math.floor(length / 95));
          for (let i = 0; i < count; i++) drawArrow(from, to, (i + .5) / count, color, .9, raised);
        }
        return;
      }
      const candidates = corridor.some(segment => segment.length >= 12) ? corridor : segments;
      const longest = candidates.reduce((best, segment) => !best || segment.length > best.length ? segment : best, null);
      if (longest) drawArrow(longest.from, longest.to, .5, color, .78,
        raised || (preferCorridor && candidates === segments));
    }

    const rooms = plan || geometry ? [] : known.map(place => {
      const [x, y] = point(place);
      const span = place.slotSize ?? gridStep;
      const [gridW, gridH] = point({x: place.x + span, y: place.y + span});
      return {place, x, y, w: shape ? Math.max(7, (gridW - x) * .84) : place.facility ? 43 : 94,
        h: shape ? Math.max(7, (gridH - y) * .8) : place.facility ? 36 : 60};
    }).filter(room => room.x >= 16 && room.x <= width - 16 && room.y >= 16 && room.y <= height - 16);
    const planBlocks = geometry?.rooms.map(room => {
      const [x, y, sizeX, sizeY] = room.label;
      const center = point({x, y});
      const [right, bottom] = point({x: x + sizeX, y: y + sizeY});
      const w = right - center[0], h = bottom - center[1];
      return {place: displayed.get(room.place), ring: ringPoints(room.outline), x: center[0], y: center[1],
        w, h, left: center[0] - w / 2, top: center[1] - h / 2};
    });
    if (geometry) {
      const roomPlaces = new Set(geometry.rooms.map(room => room.place));
      for (const place of known.filter(place => !roomPlaces.has(place.id))) {
        const [x, y] = point(place);
        const size = Math.max(14, Math.min(26, width / 32));
        const w = place.facility ? size : size * 1.35;
        planBlocks.push({place, x, y, left: x - w / 2, top: y - size / 2, w, h: size});
      }
    }
    const blocks = planBlocks ?? plan?.blocks ?? rooms.map(room => {
      let halfWidth = Math.min(room.w / 2, room.x - 14, width - room.x - 14);
      let halfHeight = Math.min(room.h / 2, room.y - 14, height - room.y - 14);
      for (const other of rooms) {
        const dx = Math.abs(room.x - other.x), dy = Math.abs(room.y - other.y);
        // Places with the same published coordinate share the same schematic block.
        if (dx < 1 && dy < 1) continue;
        // Use the better-separated axis to leave room between neighboring blocks.
        if (dx / (room.w + other.w) >= dy / (room.h + other.h)) {
          halfWidth = Math.min(halfWidth, (dx - 6) * room.w / (room.w + other.w));
        } else {
          halfHeight = Math.min(halfHeight, (dy - 6) * room.h / (room.h + other.h));
        }
      }
      const w = Math.max(6, 2 * halfWidth), h = Math.max(6, 2 * halfHeight);
      return {...room, w, h, left: room.x - w / 2, top: room.y - h / 2};
    });
    const ordered = blocks.sort((a, b) => {
      const priority = place => !place ? -1 : Number(place.facility) + 2 * Number(
        [selected, start?.id, destination?.id].includes(place.id));
      return priority(a.place) - priority(b.place);
    });
    for (const block of ordered) {
      const {place, left, top, x, y, w, h, facesDown, ring} = block;
      if (!place) {
        ctx.fillStyle = "#e4ebe7";
        ctx.strokeStyle = "#a4b9b0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        trace(ring);
        ctx.fill();
        ctx.stroke();
        model?.shops.push({ring, color: "#acc1b7", roof: "#e4ebe7"});
        continue;
      }
      const isStart = place.id === start?.id, isEnd = place.id === destination?.id;
      const active = isStart || isEnd || place.id === selected;
      const kind = place.facility ? facilityKind(place) : null;
      const sign = kind ? facilitySigns[kind] ?? ["•", "", "", "#576375"] : null;
      const logo = storeLogo(place);
      const matched = highlight && kind === highlight;
      const showLabel = !guiding || active || Boolean(matched) || place.facility;
      const image = logo && showLabel && (mode === "3d" || (w >= 13 && h >= 11)) ? loadLogo(logo) : null;
      const palette = isEnd ? mapColors.end : active ? mapColors.start : matched ? mapColors.highlight :
        !showLabel ? mapColors.subdued : mapColors[shopGroup(place)];
      const edge = place.schematic && !active && !matched && showLabel ? mapColors.schematic.edge : palette.edge;
      ctx.fillStyle = palette.fill;
      if (model) {
        model.shops.push({place, x, y, w, h, ring, chosen: active, color: edge,
          roof: palette.fill, showLabel, image, crop: logo?.crop});
      }
      ctx.strokeStyle = edge;
      ctx.lineWidth = active ? 2 : 1.5;
      if (ring) {
        ctx.beginPath();
        trace(ring);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(left, top, w, h);
        if (place.schematic) ctx.setLineDash([3, 2]);
        ctx.strokeRect(left, top, w, h);
        ctx.setLineDash([]);
      }
      if (plan && w > 14) {
        const front = facesDown ? top + h : top;
        const opening = Math.min(w * .24, 11);
        ctx.fillStyle = routeColors.corridor;
        ctx.fillRect(x - opening, front - 1.5, opening * 2, 3);
      }
      if (sign && w >= 12 && h >= 12) {
        ctx.fillStyle = sign[3];
        const markerW = Math.min(w - 4, 24);
        const markerH = Math.min(h - 4, 16);
        ctx.fillRect(x - markerW / 2, y - markerH / 2, markerW, markerH);
        ctx.font = `750 ${Math.min(12, markerH - 1)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(sign[0], x, y, markerW - 2);
      } else if (showLabel && image?.naturalWidth && w >= 13 && h >= 11) {
        const [left, top, logoW, logoH] = logo.crop ?? [0, 0, image.naturalWidth, image.naturalHeight];
        const scale = Math.min((w - 4) / logoW, (h - 4) / logoH);
        ctx.fillStyle = logoBacking(image, logo.crop);
        ctx.strokeStyle = floorColors.logoEdge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, Math.min(3, h / 4));
        ctx.fill();
        ctx.stroke();
        ctx.drawImage(image, left, top, logoW, logoH,
          x - logoW * scale / 2, y - logoH * scale / 2, logoW * scale, logoH * scale);
      } else if (showLabel && !sign && w >= 23 && h >= 14) {
        ctx.font = "650 10px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = place.facility ? "#285d79" : "#234a33";
        const words = place.name.split(/\s+/);
        let name = words.shift();
        while (words.length && ctx.measureText(`${name} ${words[0]}`).width <= w - 8) name += ` ${words.shift()}`;
        const lines = h >= 29 && words.length ? [name, words.join(" ")] : [place.name];
        lines.forEach((line, i) => {
          while (line.length > 1 && ctx.measureText(`${line}…`).width > w - 8) line = line.slice(0, -1);
          const fullLine = lines[i];
          ctx.fillText(fullLine === line ? line : `${line}…`, x, y + 11 * (i - (lines.length - 1) / 2), w - 6);
        });
      }
    }
    hitAreas = ordered.filter(block => block.place).reverse();
    for (const edge of walkways) line(edge.start, edge.end, 21, "#8fa59a");
    for (const edge of walkways) {
      line(edge.start, edge.end, 18, routeColors.corridor);
      model?.lanes.push({start: point(edge.start), end: point(edge.end), width: 18});
    }
    for (const [node, kind] of transfers) {
      const [symbol, , , color] = facilitySigns[kind];
      dot(node, highlight === kind ? 11 : 8, color, symbol);
    }
    if (bearing) {
      const a = point(origin), b = point(target);
      const [left, top] = point({x: 0, y: 0}), [right, bottom] = point({x: 100, y: 100});
      const inside = footprint.length ? (x, y) => footprint.some(ring => containsPoint(ring, x, y)) &&
        !voids.some(ring => containsPoint(ring, x, y))
        : (x, y) => !shape || shape[Math.floor((y - top) / (bottom - top) * shape.length)]?.[
        Math.floor((x - left) / (right - left) * shape.length)] === "1";
      const corridor = directoryArrow([...a, origin.id], [...b, target.id], ordered, width, height, inside, !!geometry);
      const raised = !corridor.length;
      const points = raised ? [a, b] : corridor;
      model?.tracks.push({points, color: routeColors.preview, active: true, dashed: true, raised});
      if (geometry && routeStatus?.hidden) {
        routeStatus.textContent = directionOnly;
        routeStatus.hidden = false;
      }
      ctx.beginPath();
      ctx.moveTo(...a);
      for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      ctx.lineWidth = 7;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = routeColors.preview;
      ctx.stroke();
      ctx.setLineDash([]);
      routeArrows(points, routeColors.preview, false, raised);
    }
    for (const path of paths) line(path.start, path.end, 13, "#fff", path.points);
    for (const path of paths) {
      const active = path === current || (current && current.kind !== "walk") || Boolean(previewRoute);
      const dashed = Boolean(previewRoute) || route?.coordinateSource === "geographic";
      const color = dashed ? routeColors.preview : active ? routeColors.active : routeColors.continuation;
      const points = (path.points ?? [path.start, path.end]).map(point);
      const samePoint = (a, b) => a?.floor === b.floor && a.x === b.x && a.y === b.y;
      model?.tracks.push({points, active, dashed, color,
        startRaised: geometry && !start?.facility && samePoint(origin, path.start),
        endRaised: geometry && !destination?.facility && samePoint(target, path.end)});
      if (dashed) ctx.setLineDash([8, 5]);
      line(path.start, path.end, active ? 7 : 5, color, path.points);
      ctx.setLineDash([]);
      routeArrows(points, color, Boolean(geometry));
      dot(path.end, 3.5, color);
    }

    for (const step of previewRoute?.steps ?? steps) {
      if (step.kind === "walk") continue;
      const landing = onFloor(step.start) ? step.start : step.end;
      const sign = facilitySigns[step.kind];
      if (onFloor(landing) && sign) dot(landing, step === current ? 13 : 10, sign[3], sign[0], true);
    }
    const activeRoute = route ?? previewRoute;
    if (activeRoute?.remaining?.kind && onFloor(activeRoute.arrival)) {
      const [symbol, , , color] = facilitySigns[activeRoute.remaining.kind];
      dot(activeRoute.arrival, 12, color, symbol, true);
    }
    if (onFloor(current?.start) && current.kind === "walk") {
      const [x, y] = point(current.start);
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#12392d";
      ctx.stroke();
    }
    if (onFloor(origin)) dot(origin, 11, mapColors.start.edge, "A", true);
    if (onFloor(target)) dot(target, 11, mapColors.end.edge, "B", true);

    if (model) three.setModel(model);
  }

  function setZoom(value, centerX, centerY) {
    const oldWidth = stage.offsetWidth || 1, oldHeight = stage.offsetHeight || 1;
    const x = centerX ?? (viewport.scrollLeft + viewport.clientWidth / 2) / oldWidth;
    const y = centerY ?? (viewport.scrollTop + viewport.clientHeight / 2) / oldHeight;
    zoom = Math.min(5, Math.max(1, value));
    stage.style.width = `${100 * zoom}%`;
    viewport.scrollLeft = x * stage.offsetWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * stage.offsetHeight - viewport.clientHeight / 2;
    viewer.querySelector('[data-zoom="out"]').disabled = zoom === 1;
    viewer.querySelector('[data-zoom="in"]').disabled = zoom === 5;
    tooltip.hidden = true;
  }

  function nearest(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const block = hitAreas.find(box => box.ring ? containsPoint(box.ring, x, y) :
      x >= box.left && x <= box.left + box.w && y >= box.top && y <= box.top + box.h);
    if (block) return block.place;
    if (geometry) return null;
    let result = null;
    let distance = 15;
    for (const place of known) {
      const [px, py] = getPoint(place, rect.width, rect.height);
      const offset = Math.hypot(x - px, y - py);
      if (offset < distance) {
        distance = offset;
        result = place;
      }
    }
    return result;
  }

  viewer.querySelector(".map-tools").addEventListener("click", event => {
    const command = event.target.closest("[data-zoom]")?.dataset.zoom;
    if (!command) return;
    if (mode === "3d") three?.zoom(command);
    else setZoom(command === "fit" ? 1 : zoom * (command === "in" ? 1.5 : 1 / 1.5));
  });
  function applyMode(next) {
    mode = next;
    onMode(next);
    const active = next === "3d";
    viewer.classList.toggle("is-3d", active);
    threeHost.hidden = !active;
    help.hidden = !active;
    viewport.inert = active;
    viewer.querySelectorAll("[data-map-mode]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.mapMode === next)));
    if (active) {
      for (const button of viewer.querySelectorAll("[data-zoom]")) button.disabled = false;
    } else {
      viewer.querySelector('[data-zoom="out"]').disabled = zoom === 1;
      viewer.querySelector('[data-zoom="in"]').disabled = zoom === 5;
    }
  }
  async function requestMode(next) {
    const request = ++modeRequest;
    status.hidden = true;
    if (next === "2d") {
      applyMode(next);
      scheduleDraw();
      return;
    }
    try {
      if (!three) {
        status.textContent = loadingLabel;
        status.hidden = false;
        const {createThreeFloor} = await import("./floor-three.js");
        if (request !== modeRequest) return;
        three = createThreeFloor(threeHost, {onSelect, schematicLabel});
      }
      status.hidden = true;
      applyMode(next);
      draw();
    } catch {
      three?.dispose();
      three = null;
      applyMode("2d");
      status.textContent = failureLabel;
      status.hidden = false;
    }
  }
  viewer.querySelector(".map-view-switch").addEventListener("click", event => {
    const next = event.target.closest("[data-map-mode]")?.dataset.mapMode;
    if (next) requestMode(next);
  });
  canvas.addEventListener("pointerdown", event => {
    wasDragged = false;
    if (event.pointerType === "mouse" && event.button === 0 && zoom > 1) {
      drag = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop};
    }
  });
  canvas.addEventListener("pointermove", event => {
    if (drag && (event.buttons & 1)) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (wasDragged || Math.hypot(dx, dy) > 5) {
        viewport.scrollLeft = drag.left - dx;
        viewport.scrollTop = drag.top - dy;
        wasDragged = true;
        tooltip.hidden = true;
        canvas.style.cursor = "grabbing";
        return;
      }
    }
    const place = nearest(event);
    tooltip.hidden = !place || event.pointerType === "touch" || paths.length > 0;
    canvas.style.cursor = place && onSelect ? "pointer" : zoom > 1 ? "grab" : "";
    if (!tooltip.hidden) {
      tooltip.textContent = [place.name, place.unit, place.schematic ? schematicLabel : ""].filter(Boolean).join(" · ");
      const rect = canvas.getBoundingClientRect();
      const [x, y] = getPoint(place, rect.width, rect.height);
      tooltip.style.left = `${Math.min(85, Math.max(15, 100 * x / rect.width))}%`;
      tooltip.style.top = `${Math.max(10, 100 * y / rect.height)}%`;
    }
  });
  canvas.addEventListener("pointerup", () => { drag = null; });
  canvas.addEventListener("pointerleave", () => { drag = null; tooltip.hidden = true; });
  if (onSelect) canvas.addEventListener("click", event => {
    if (wasDragged) return;
    const place = nearest(event);
    if (place) onSelect(place);
  });
  const observer = new ResizeObserver(scheduleDraw);
  observer.observe(canvas);

  const focus = current?.kind === "walk" ? current.end : current?.start ?? endNode ?? destination ?? start;
  const center = current?.start?.floor === floor.id && focus?.floor === floor.id
    ? {x: (current.start.x + focus.x) / 2, y: (current.start.y + focus.y) / 2} : focus;
  const [centerX, centerY] = onFloor(center) ? getPoint(center, stage.offsetWidth, stage.offsetHeight)
    : [stage.offsetWidth / 2, stage.offsetHeight / 2];
  setZoom(zoom, centerX / stage.offsetWidth, centerY / stage.offsetHeight);
  if (initialMode === "3d") requestMode(initialMode);
  return () => {
    activeViewer = false;
    modeRequest++;
    three?.dispose();
    observer.disconnect();
    cancelAnimationFrame(drawFrame);
    for (const image of logos.values()) image.onload = null;
  };
}
