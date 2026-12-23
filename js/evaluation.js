function shuffled(points) {
  const copy = [...points];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function trainTestSplit(points, testFraction = 0.2, classification = true) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new RangeError("At least two points are needed for a train/test split.");
  }
  if (!Number.isFinite(testFraction) || testFraction <= 0 || testFraction >= 1) {
    throw new RangeError("Test split must be greater than 0% and less than 100%.");
  }
  if (!classification) {
    const ordered = shuffled(points);
    const testCount = Math.min(points.length - 1, Math.max(1, Math.round(points.length * testFraction)));
    return { train: ordered.slice(testCount), test: ordered.slice(0, testCount) };
  }
  const groups = new Map();
  for (const point of points) {
    if (!groups.has(point.label)) groups.set(point.label, []);
    groups.get(point.label).push(point);
  }
  const train = [];
  const test = [];
  for (const group of groups.values()) {
    const rows = shuffled(group);
    const testCount = rows.length > 1
      ? Math.min(rows.length - 1, Math.max(1, Math.round(rows.length * testFraction)))
      : 0;
    test.push(...rows.slice(0, testCount));
    train.push(...rows.slice(testCount));
  }
  if (test.length === 0) {
    const rows = shuffled(train);
    test.push(rows.pop());
    train.splice(0, train.length, ...rows);
  }
  return { train: shuffled(train), test: shuffled(test) };
}

export function classificationMetrics(actual, predicted, labels) {
  if (actual.length !== predicted.length || actual.length === 0) {
    throw new RangeError("Classification metrics need equal, non-empty actual and predicted values.");
  }
  const matrix = labels.map(() => labels.map(() => 0));
  let correct = 0;
  actual.forEach((value, index) => {
    const actualIndex = labels.indexOf(value);
    const predictedIndex = labels.indexOf(predicted[index]);
    if (actualIndex === -1 || predictedIndex === -1) return;
    matrix[actualIndex][predictedIndex] += 1;
    if (value === predicted[index]) correct += 1;
  });
  return { accuracy: correct / actual.length, correct, incorrect: actual.length - correct, total: actual.length, labels, matrix };
}

export function regressionMetrics(actual, predicted) {
  if (actual.length !== predicted.length || actual.length === 0) {
    throw new RangeError("Regression metrics need equal, non-empty actual and predicted values.");
  }
  const mean = actual.reduce((sum, value) => sum + value, 0) / actual.length;
  let squaredError = 0;
  let absoluteError = 0;
  let totalVariance = 0;
  actual.forEach((value, index) => {
    const error = value - predicted[index];
    squaredError += error * error;
    absoluteError += Math.abs(error);
    totalVariance += (value - mean) ** 2;
  });
  const mse = squaredError / actual.length;
  return {
    mse,
    mae: absoluteError / actual.length,
    rSquared: totalVariance === 0 ? null : 1 - squaredError / totalVariance,
    total: actual.length
  };
}
