const COLORS = ["#39d6bb", "#ff7894", "#ffbd62"];
const REGION_COLORS = ["rgba(57,214,187,.12)", "rgba(255,120,148,.12)", "rgba(255,189,98,.12)"];

function plotBounds(width, height) {
  return { left: 43, top: 14, right: width - 14, bottom: height - 31 };
}

function visiblePoint(x, y, range) {
  return {
    x: (x - range.minX) / (range.maxX - range.minX),
    y: (y - range.minY) / (range.maxY - range.minY)
  };
}

export function pointFromCanvas(canvas, clientX, clientY, range) {
  const rect = canvas.getBoundingClientRect();
  const bounds = plotBounds(rect.width, rect.height);
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  return {
    x: range.minX + ((px - bounds.left) / (bounds.right - bounds.left)) * (range.maxX - range.minX),
    y: range.maxY - ((py - bounds.top) / (bounds.bottom - bounds.top)) * (range.maxY - range.minY)
  };
}

export function zoomRange(range, factor, anchorX = 0.5, anchorY = 0.5) {
  const width = (range.maxX - range.minX) * factor;
  const height = (range.maxY - range.minY) * factor;
  const x = range.minX + anchorX * (range.maxX - range.minX);
  const y = range.minY + anchorY * (range.maxY - range.minY);
  const boundedWidth = Math.max(0.18, Math.min(1.8, width));
  const boundedHeight = Math.max(0.18, Math.min(1.8, height));
  return {
    minX: x - anchorX * boundedWidth,
    maxX: x + (1 - anchorX) * boundedWidth,
    minY: y - anchorY * boundedHeight,
    maxY: y + (1 - anchorY) * boundedHeight
  };
}

export function drawPlot(canvas, { points, model, algorithm, range, neighborPoints = [] }) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  context.fillStyle = "#0e151d";
  context.fillRect(0, 0, rect.width, rect.height);

  const bounds = plotBounds(rect.width, rect.height);
  const plotWidth = bounds.right - bounds.left;
  const plotHeight = bounds.bottom - bounds.top;
  const toScreen = (x, y) => {
    const mapped = visiblePoint(x, y, range);
    return { x: bounds.left + mapped.x * plotWidth, y: bounds.bottom - mapped.y * plotHeight };
  };

  if (model && algorithm !== "linear") {
    const columns = 34;
    const rows = 26;
    const cellWidth = plotWidth / columns;
    const cellHeight = plotHeight / rows;
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const x = range.minX + ((column + 0.5) / columns) * (range.maxX - range.minX);
        const y = range.maxY - ((row + 0.5) / rows) * (range.maxY - range.minY);
        const prediction = model.predict({ x, y });
        context.fillStyle = REGION_COLORS[prediction] || "rgba(156,131,255,.12)";
        context.fillRect(bounds.left + column * cellWidth, bounds.top + row * cellHeight, cellWidth + 0.6, cellHeight + 0.6);
      }
    }
  }

  context.strokeStyle = "#273440";
  context.lineWidth = 1;
  context.font = "9px 'DM Mono', monospace";
  context.fillStyle = "#728090";
  context.textAlign = "right";
  for (let tick = 0; tick <= 4; tick += 1) {
    const x = bounds.left + (plotWidth * tick) / 4;
    const y = bounds.top + (plotHeight * tick) / 4;
    context.beginPath(); context.moveTo(x, bounds.top); context.lineTo(x, bounds.bottom); context.stroke();
    context.beginPath(); context.moveTo(bounds.left, y); context.lineTo(bounds.right, y); context.stroke();
    context.textAlign = "center";
    context.fillText((range.minX + ((range.maxX - range.minX) * tick) / 4).toFixed(1), x, rect.height - 11);
    context.textAlign = "right";
    context.fillText((range.maxY - ((range.maxY - range.minY) * tick) / 4).toFixed(1), bounds.left - 7, y + 3);
  }
  context.strokeStyle = "#344252";
  context.strokeRect(bounds.left, bounds.top, plotWidth, plotHeight);

  if (model && algorithm === "linear") {
    const start = toScreen(range.minX, model.predict(range.minX));
    const end = toScreen(range.maxX, model.predict(range.maxX));
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
    context.strokeStyle = "#39d6bb";
    context.lineWidth = 2;
    context.shadowColor = "#39d6bb66";
    context.shadowBlur = 9;
    context.stroke();
    context.shadowBlur = 0;
  }

  for (const point of points) {
    const position = toScreen(point.x, point.y);
    if (position.x < bounds.left - 5 || position.x > bounds.right + 5 || position.y < bounds.top - 5 || position.y > bounds.bottom + 5) continue;
    const color = COLORS[point.label] || "#9c83ff";
    const isNeighbor = neighborPoints.some((neighbor) => neighbor.x === point.x && neighbor.y === point.y && neighbor.label === point.label);
    if (isNeighbor) {
      context.beginPath();
      context.arc(position.x, position.y, 8, 0, Math.PI * 2);
      context.strokeStyle = "#f4f6fb";
      context.lineWidth = 1.4;
      context.stroke();
    }
    context.beginPath();
    context.arc(position.x, position.y, isNeighbor ? 4.7 : 3.6, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
    context.strokeStyle = "#0e151d";
    context.lineWidth = 1.2;
    context.stroke();
  }
}

export function colorForClass(label) {
  return COLORS[label] || "#9c83ff";
}
