export const DATASET_NAMES = {
  linear: "Linearly separable",
  clusters: "Two overlapping clusters",
  circles: "Concentric circles",
  random: "Random points",
  regression: "Regression line",
  custom: "Custom points"
};

const clamp = (value, min = 0.04, max = 0.96) => Math.min(max, Math.max(min, value));
const gaussian = () => {
  const first = Math.max(Number.EPSILON, Math.random());
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * Math.random());
};

export function createDataset(type, count = 100) {
  if (!Number.isInteger(count) || count < 10 || count > 300) {
    throw new RangeError("Choose between 10 and 300 points.");
  }
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const side = index % 2;
    let x;
    let y;
    let label = side;
    let target;
    switch (type) {
      case "linear":
        x = Math.random();
        y = side === 0 ? Math.random() * 0.42 : 0.58 + Math.random() * 0.42;
        label = side;
        break;
      case "clusters": {
        const centerX = side === 0 ? 0.34 : 0.66;
        const centerY = side === 0 ? 0.37 : 0.63;
        x = centerX + gaussian() * 0.15;
        y = centerY + gaussian() * 0.15;
        label = side;
        break;
      }
      case "circles": {
        const angle = Math.random() * Math.PI * 2;
        const radius = side === 0
          ? 0.14 + Math.random() * 0.10
          : 0.34 + Math.random() * 0.12;
        x = 0.5 + Math.cos(angle) * radius + gaussian() * 0.012;
        y = 0.5 + Math.sin(angle) * radius + gaussian() * 0.012;
        label = side;
        break;
      }
      case "random":
        x = Math.random();
        y = Math.random();
        label = Math.floor(Math.random() * 3);
        break;
      case "regression":
        x = 0.06 + Math.random() * 0.88;
        target = 0.12 + 0.72 * x + gaussian() * 0.075;
        y = target;
        label = 0;
        break;
      default:
        throw new RangeError(`Unknown dataset type: ${type}`);
    }
    points.push({ x: clamp(x), y: clamp(y), label, ...(target === undefined ? {} : { target: clamp(target) }) });
  }
  return points;
}

export function datasetStats(points) {
  const labels = [...new Set(points.map((point) => point.label))].sort((a, b) => a - b);
  return { count: points.length, classes: labels.length, labels };
}

export function makeCustomPoint(x, y, label) {
  if (![x, y].every(Number.isFinite) || !Number.isInteger(label) || label < 0 || label > 2) {
    throw new TypeError("A point needs finite coordinates and a class from 0 to 2.");
  }
  return { x: clamp(x), y: clamp(y), label };
}
