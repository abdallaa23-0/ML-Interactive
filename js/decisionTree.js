function gini(points, labels) {
  if (points.length === 0) return 0;
  let impurity = 1;
  for (const label of labels) {
    const proportion = points.filter((point) => point.label === label).length / points.length;
    impurity -= proportion * proportion;
  }
  return impurity;
}

function majorityLabel(points, labels) {
  return labels.reduce((best, label) => {
    const count = points.filter((point) => point.label === label).length;
    return count > best.count ? { label, count } : best;
  }, { label: labels[0], count: -1 }).label;
}

export function trainDecisionTree(points, maxDepth = 4) {
  if (!Array.isArray(points) || points.length === 0) {
    throw new RangeError("A decision tree needs at least one training point.");
  }
  if (!Number.isInteger(maxDepth) || maxDepth < 1 || maxDepth > 8) {
    throw new RangeError("Maximum tree depth must be between 1 and 8.");
  }
  const labels = [...new Set(points.map((point) => point.label))].sort((a, b) => a - b);
  function buildNode(rows, depth) {
    const prediction = majorityLabel(rows, labels);
    const node = { prediction, samples: rows.length, impurity: gini(rows, labels) };
    if (depth >= maxDepth || node.impurity === 0 || rows.length < 2) return node;

    let best = null;
    for (const feature of ["x", "y"]) {
      const values = [...new Set(rows.map((point) => point[feature]))].sort((a, b) => a - b);
      for (let index = 0; index < values.length - 1; index += 1) {
        const threshold = (values[index] + values[index + 1]) / 2;
        const left = rows.filter((point) => point[feature] <= threshold);
        const right = rows.filter((point) => point[feature] > threshold);
        if (left.length === 0 || right.length === 0) continue;
        const weightedImpurity = (left.length * gini(left, labels) + right.length * gini(right, labels)) / rows.length;
        if (!best || weightedImpurity < best.impurity) best = { feature, threshold, left, right, impurity: weightedImpurity };
      }
    }
    if (!best || node.impurity - best.impurity < 1e-10) return node;
    return {
      ...node,
      feature: best.feature,
      threshold: best.threshold,
      left: buildNode(best.left, depth + 1),
      right: buildNode(best.right, depth + 1)
    };
  }
  const root = buildNode(points, 0);
  function predict(point) {
    let node = root;
    while (node.left && node.right) node = point[node.feature] <= node.threshold ? node.left : node.right;
    return node.prediction;
  }
  return { predict, tree: root, labels, maxDepth };
}
