import test from "node:test";
import assert from "node:assert/strict";
import { createDataset, datasetStats } from "../js/datasets.js";
import { trainLinearRegression } from "../js/linearRegression.js";
import { euclideanDistance, trainKnn } from "../js/knn.js";
import { trainDecisionTree } from "../js/decisionTree.js";
import { classificationMetrics, regressionMetrics, trainTestSplit } from "../js/evaluation.js";
import { readExperiments, writeExperiment, removeExperiment, getRunCount, incrementRunCount } from "../js/storage.js";

test("least-squares regression recovers a known line", () => {
  const model = trainLinearRegression([
    { x: 0, target: 2 },
    { x: 1, target: 5 },
    { x: 2, target: 8 },
    { x: 3, target: 11 }
  ]);
  assert.equal(model.slope, 3);
  assert.equal(model.intercept, 2);
  assert.equal(model.predict(4), 14);
});

test("regression handles a constant input feature without division by zero", () => {
  const model = trainLinearRegression([{ x: 0.5, target: 2 }, { x: 0.5, target: 4 }]);
  assert.equal(model.slope, 0);
  assert.equal(model.predict(0.5), 3);
});

test("distance and KNN classify a simple neighborhood", () => {
  assert.equal(euclideanDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  const model = trainKnn([
    { x: 0, y: 0, label: 0 },
    { x: 0.1, y: 0, label: 0 },
    { x: 1, y: 1, label: 1 }
  ], 2);
  assert.equal(model.predict({ x: 0.04, y: 0 }), 0);
  assert.equal(model.nearest({ x: 0, y: 0 }).length, 2);
});

test("KNN rejects invalid neighbor counts", () => {
  assert.throws(() => trainKnn([{ x: 0, y: 0, label: 0 }], 2), RangeError);
});

test("Gini decision tree learns a perfect one-dimensional split", () => {
  const points = [
    { x: 0.1, y: 0.2, label: 0 },
    { x: 0.2, y: 0.8, label: 0 },
    { x: 0.35, y: 0.4, label: 0 },
    { x: 0.7, y: 0.2, label: 1 },
    { x: 0.8, y: 0.8, label: 1 },
    { x: 0.9, y: 0.4, label: 1 }
  ];
  const model = trainDecisionTree(points, 2);
  assert.equal(model.predict({ x: 0.15, y: 0.5 }), 0);
  assert.equal(model.predict({ x: 0.85, y: 0.5 }), 1);
  assert.equal(model.tree.feature, "x");
});

test("decision tree validates depth and empty training data", () => {
  assert.throws(() => trainDecisionTree([], 3), RangeError);
  assert.throws(() => trainDecisionTree([{ x: 0, y: 0, label: 0 }], 0), RangeError);
});

test("classification metrics count correct and incorrect predictions", () => {
  const metrics = classificationMetrics([0, 0, 1, 1], [0, 1, 1, 1], [0, 1]);
  assert.equal(metrics.accuracy, 0.75);
  assert.equal(metrics.correct, 3);
  assert.equal(metrics.incorrect, 1);
  assert.deepEqual(metrics.matrix, [[1, 1], [0, 2]]);
});

test("regression metrics calculate errors and handle constant targets", () => {
  const metrics = regressionMetrics([1, 2, 3], [1, 2, 2]);
  assert.equal(metrics.mse, 1 / 3);
  assert.equal(metrics.mae, 1 / 3);
  assert.equal(metrics.rSquared, 0.5);
  assert.equal(regressionMetrics([4, 4], [3, 5]).rSquared, null);
});

test("train/test split keeps a training example from every class", () => {
  const points = [
    { x: 0.1, y: 0.1, label: 0 },
    { x: 0.2, y: 0.2, label: 0 },
    { x: 0.8, y: 0.8, label: 1 }
  ];
  const split = trainTestSplit(points, 0.3);
  assert.ok(split.train.some((point) => point.label === 0));
  assert.ok(split.train.some((point) => point.label === 1));
  assert.ok(split.test.length > 0);
  assert.equal(split.train.length + split.test.length, points.length);
});

test("dataset generation returns bounded, labeled samples and useful stats", () => {
  for (const type of ["linear", "clusters", "circles", "random", "regression"]) {
    const points = createDataset(type, 35);
    assert.equal(points.length, 35);
    assert.ok(points.every((point) => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1));
    if (type === "regression") assert.ok(points.every((point) => Number.isFinite(point.target)));
  }
  assert.equal(datasetStats(createDataset("linear", 10)).classes, 2);
  assert.throws(() => createDataset("clusters", 301), RangeError);
});

test("saved experiments survive a reload and can be removed", () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value))
  };
  try {
    const experiment = {
      id: "test-1", name: "Round trip", datasetType: "clusters", points: [{ x: 0.5, y: 0.5, label: 0 }],
      algorithm: "knn", params: { knn: 3 }, createdAt: new Date().toISOString()
    };
    writeExperiment(experiment);
    assert.equal(readExperiments().experiments[0].name, "Round trip");
    incrementRunCount();
    assert.equal(getRunCount(), 1);
    removeExperiment("test-1");
    assert.equal(readExperiments().experiments.length, 0);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("corrupted saved experiment JSON is handled without throwing", () => {
  const original = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => "{broken" };
  try {
    assert.equal(readExperiments().experiments.length, 0);
    assert.match(readExperiments().warning, /could not be read/i);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("saved experiment reader skips malformed point records", () => {
  const original = globalThis.localStorage;
  const malformed = {
    id: "broken-points", name: "Broken", datasetType: "clusters", algorithm: "knn",
    points: [null]
  };
  globalThis.localStorage = { getItem: () => JSON.stringify([malformed]) };
  try {
    const result = readExperiments();
    assert.equal(result.experiments.length, 0);
    assert.match(result.warning, /damaged/i);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
