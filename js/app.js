import { createDataset, datasetStats, DATASET_NAMES, makeCustomPoint } from "./datasets.js";
import { trainLinearRegression } from "./linearRegression.js";
import { trainKnn } from "./knn.js";
import { trainDecisionTree } from "./decisionTree.js";
import { classificationMetrics, regressionMetrics, trainTestSplit } from "./evaluation.js";
import { readExperiments, writeExperiment, removeExperiment, getRunCount, incrementRunCount } from "./storage.js";
import { ALGORITHM_CARDS, EXPLANATIONS } from "./explanations.js";
import { colorForClass, drawPlot, pointFromCanvas, zoomRange } from "./canvas.js";

const DEFAULT_RANGE = Object.freeze({ minX: 0, maxX: 1, minY: 0, maxY: 1 });
const ALGORITHM_LABELS = { knn: "K-Nearest Neighbors", tree: "Decision Tree", linear: "Linear Regression" };
const CLASS_NAMES = ["Class 1", "Class 2", "Class 3"];
const state = {
  points: createDataset("clusters", 100),
  datasetType: "clusters",
  algorithm: "knn",
  params: { knn: 5, tree: 4 },
  testSplit: 0.2,
  selectedClass: 0,
  model: null,
  metrics: null,
  neighborPoints: [],
  range: { ...DEFAULT_RANGE },
  runCount: getRunCount(),
  experiments: [],
  nextPointId: 0
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const canvas = $("#plot-canvas");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = `toast${isError ? " error" : ""}`;
  toast.textContent = message;
  $("#toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 3500);
}

function setView(name) {
  const view = document.getElementById(`view-${name}`) ? name : "dashboard";
  $$(".view").forEach((section) => section.classList.toggle("active", section.id === `view-${view}`));
  $$(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === view));
  $("#breadcrumb-current").textContent = view === "saved" ? "Saved experiments" : view[0].toUpperCase() + view.slice(1);
  if (location.hash !== `#${view}`) history.replaceState(null, "", `#${view}`);
  if (view === "playground") renderAll();
}

function compatibleDatasetFor(algorithm) {
  if (algorithm === "linear" && state.datasetType !== "regression" && state.datasetType !== "custom") {
    setDataset("regression");
  } else if (algorithm !== "linear" && state.datasetType === "regression") {
    setDataset("clusters");
  }
}

function setDataset(type, count = Number($("#point-count").value) || 100) {
  try {
    if (type !== "custom") state.points = createDataset(type, count);
    state.datasetType = type;
    state.model = null;
    state.metrics = null;
    state.neighborPoints = [];
    state.range = { ...DEFAULT_RANGE };
    $("#dataset-select").value = type;
    $("#point-count").value = String(count);
    renderAll();
  } catch (error) {
    showToast(error.message, true);
  }
}

function renderParameters() {
  const container = $("#parameter-controls");
  if (state.algorithm === "knn") {
    const max = Math.max(1, Math.min(19, state.points.length - 1));
    state.params.knn = Math.min(state.params.knn, max);
    container.innerHTML = `<div class="parameter"><label for="knn-k">NEIGHBORS · K</label><input id="knn-k" type="range" min="1" max="${max}" value="${state.params.knn}"><output id="knn-output">${state.params.knn}</output></div>`;
  } else if (state.algorithm === "tree") {
    container.innerHTML = `<div class="parameter"><label for="tree-depth">MAX DEPTH</label><input id="tree-depth" type="range" min="1" max="8" value="${state.params.tree}"><output id="tree-output">${state.params.tree}</output></div>`;
  } else {
    container.innerHTML = `<div class="parameter"><label>FIT METHOD</label><output>Least squares</output></div><div class="parameter"><label>FEATURES</label><output>1 numeric</output></div>`;
  }
  const knnInput = $("#knn-k");
  if (knnInput) knnInput.addEventListener("input", () => {
    state.params.knn = Number(knnInput.value);
    $("#knn-output").value = knnInput.value;
    $("#knn-output").textContent = knnInput.value;
    invalidateModel();
  });
  if (knnInput) knnInput.addEventListener("change", () => {
    if (state.points.length >= 2) trainModel();
  });
  const depthInput = $("#tree-depth");
  if (depthInput) depthInput.addEventListener("input", () => {
    state.params.tree = Number(depthInput.value);
    $("#tree-output").value = depthInput.value;
    $("#tree-output").textContent = depthInput.value;
    invalidateModel();
  });
  if (depthInput) depthInput.addEventListener("change", () => {
    if (state.points.length >= 2) trainModel();
  });
}

function renderExplanation() {
  const info = EXPLANATIONS[state.algorithm];
  $("#explanation-title").textContent = info.title;
  $("#explanation-body").innerHTML = `
    <div class="explanation-section"><h3>What it does</h3><p>${info.what}</p></div>
    <div class="explanation-section"><h3>How it works</h3><p>${info.how}</p></div>
    <div class="explanation-section"><h3>When it helps</h3><p>${info.useful}</p></div>
    <div class="explanation-section"><h3>Strengths & trade-offs</h3><ul>${info.pros.map((item) => `<li>${item}</li>`).join("")}${info.cons.map((item) => `<li>${item}</li>`).join("")}</ul></div>
    <div class="explanation-section"><h3>Parameter to know</h3><p class="parameter-note">${info.parameters}</p></div>`;
  renderParameters();
}

function renderClassPicker() {
  const isRegression = state.algorithm === "linear";
  $("#class-picker").hidden = isRegression;
  $("#canvas-hint").textContent = state.points.length >= 300
    ? "Point limit reached · scroll to zoom"
    : "Click the plot to add a point · scroll to zoom";
  $$(".class-choice").forEach((button) => button.classList.toggle("selected", Number(button.dataset.class) === state.selectedClass));
}

function renderOverview() {
  const stats = datasetStats(state.points);
  const typeName = DATASET_NAMES[state.datasetType] || "Custom points";
  $("#data-summary").textContent = `${stats.count} points · ${stats.classes} ${stats.classes === 1 ? "class" : "classes"}`;
  $("#stat-runs").textContent = String(state.runCount);
  $("#stat-algorithm").textContent = ALGORITHM_LABELS[state.algorithm];
  $("#stat-mode").textContent = EXPLANATIONS[state.algorithm].category;
  $("#stat-dataset").textContent = typeName === "Two overlapping clusters" ? "Two clusters" : typeName;
  $("#stat-points").textContent = `${state.points.length} data points`;
  $("#saved-count").textContent = String(state.experiments.length);
  $("#plot-empty").classList.toggle("visible", state.points.length === 0);

  const counts = stats.labels.map((label) => state.points.filter((point) => point.label === label).length);
  const total = Math.max(1, state.points.length);
  const bars = stats.labels.map((label) => `<span style="width:${(state.points.filter((point) => point.label === label).length / total) * 100}%;background:${colorForClass(label)}"></span>`).join("");
  const classRows = stats.labels.length
    ? stats.labels.map((label) => `<div class="overview-row"><span><i class="legend-dot" style="display:inline-block;margin-right:6px;background:${colorForClass(label)}"></i>${CLASS_NAMES[label] || `Class ${label + 1}`}</span><strong>${counts[stats.labels.indexOf(label)]}</strong></div>`).join("")
    : `<div class="overview-row"><span>Classes</span><strong>None yet</strong></div>`;
  $("#dataset-overview").innerHTML = `<div class="overview-rows"><div class="overview-row"><span>Dataset type</span><strong>${escapeHtml(typeName)}</strong></div><div class="overview-row"><span>Data points</span><strong>${stats.count}</strong></div><div class="overview-row"><span>Classes</span><strong>${stats.classes}</strong></div><div class="class-bar">${bars}</div>${classRows}</div>`;
  $("#plot-legend").innerHTML = state.algorithm === "linear"
    ? `<span class="legend-item"><i class="legend-dot" style="background:${colorForClass(0)}"></i>Observed samples</span><span class="legend-item"><i class="legend-dot" style="background:var(--teal)"></i>Least-squares fit</span>`
    : stats.labels.map((label) => `<span class="legend-item"><i class="legend-dot" style="background:${colorForClass(label)}"></i>${escapeHtml(CLASS_NAMES[label] || `Class ${label + 1}`)}</span>`).join("");
}

function renderCanvas() {
  drawPlot(canvas, {
    points: state.points,
    model: state.model,
    algorithm: state.algorithm,
    range: state.range,
    neighborPoints: state.neighborPoints
  });
}

function renderMetrics() {
  const container = $("#metrics-content");
  if (!state.metrics) {
    container.innerHTML = `<div class="empty-metrics"><span>▤</span><p>Train a model to see how it performs on data it hasn't seen before.</p></div>`;
    return;
  }
  const metricCards = state.algorithm === "linear"
    ? [
      ["MEAN SQUARED ERROR", state.metrics.mse.toFixed(4), "Average squared prediction error"],
      ["MEAN ABSOLUTE ERROR", state.metrics.mae.toFixed(4), "Average absolute prediction error"],
      ["R-SQUARED", state.metrics.rSquared === null ? "N/A" : state.metrics.rSquared.toFixed(3), state.metrics.rSquared === null ? "Undefined for constant targets" : "Variance explained"]
    ]
    : [
      ["ACCURACY", `${(state.metrics.accuracy * 100).toFixed(1)}%`, `${state.metrics.correct} correct of ${state.metrics.total}`],
      ["CORRECT", String(state.metrics.correct), "Held-out predictions"],
      ["INCORRECT", String(state.metrics.incorrect), `${state.metrics.total} test examples`]
    ];
  const cards = metricCards.map(([label, value, note]) => `<div class="metric-card"><span>${label}</span><strong>${value}</strong><em>${note}</em></div>`).join("");
  let confusion = "";
  if (state.algorithm !== "linear") {
    const labels = state.metrics.labels;
    const headings = labels.map((label) => `<th>${escapeHtml(CLASS_NAMES[label] || `C${label + 1}`)}</th>`).join("");
    const rows = state.metrics.matrix.map((row, rowIndex) => `<tr><th>${escapeHtml(CLASS_NAMES[labels[rowIndex]] || `C${labels[rowIndex] + 1}`)}</th>${row.map((value, columnIndex) => `<td class="${rowIndex === columnIndex ? "diagonal" : ""}">${value}</td>`).join("")}</tr>`).join("");
    confusion = `<div class="confusion-wrap"><h3>CONFUSION MATRIX <span class="metric-note">rows = actual · columns = predicted</span></h3><table class="confusion-table"><thead><tr><th>ACTUAL ↓</th>${headings}</tr></thead><tbody>${rows}</tbody></table><p class="metric-explainer">The diagonal shows correct classifications; off-diagonal cells show which classes were mixed up.</p></div>`;
  }
  container.innerHTML = `<div class="metric-cards">${cards}</div>${confusion}<p class="metric-explainer">Trained on ${state.metrics.trainCount} examples and evaluated on ${state.metrics.total} examples that were held out before training.</p>`;
}

function renderRecent() {
  const list = $("#recent-list");
  const recent = state.experiments.slice(0, 4);
  if (!recent.length) {
    list.innerHTML = `<div class="empty-list">No saved experiments yet. Train a model and save a setup to see it here.</div>`;
    return;
  }
  list.innerHTML = recent.map((experiment) => `<div class="recent-row"><span class="recent-name"><i class="recent-mark"></i>${escapeHtml(experiment.name)}</span><span class="recent-meta">${escapeHtml(ALGORITHM_LABELS[experiment.algorithm] || experiment.algorithm)}</span><span class="recent-time">${new Date(experiment.createdAt).toLocaleDateString()}</span><span class="recent-score">${formatScore(experiment.metrics, experiment.algorithm)}</span></div>`).join("");
}

function formatScore(metrics, algorithm) {
  if (!metrics) return "Saved";
  if (algorithm === "linear") {
    const mse = Number(metrics.mse);
    return Number.isFinite(mse) ? `MSE ${mse.toFixed(3)}` : "Saved";
  }
  const accuracy = Number(metrics.accuracy);
  return Number.isFinite(accuracy) ? `${(accuracy * 100).toFixed(0)}%` : "Saved";
}

function renderSaved() {
  const container = $("#saved-list");
  if (!state.experiments.length) {
    container.innerHTML = `<div class="saved-empty"><span>▤</span><strong>Your saved experiments will show up here</strong><p>Save a dataset and model setup to keep it in this browser.</p><button class="button button-primary" data-go="playground">Start an experiment</button></div>`;
  } else {
    container.innerHTML = state.experiments.map((experiment) => {
      const meta = `${ALGORITHM_LABELS[experiment.algorithm] || experiment.algorithm} · ${DATASET_NAMES[experiment.datasetType] || "Custom points"} · ${experiment.points.length} points`;
      return `<article class="saved-card" data-id="${escapeHtml(experiment.id)}"><span class="saved-symbol">◌</span><div class="saved-info"><strong>${escapeHtml(experiment.name)}</strong><small>${escapeHtml(meta)} · ${new Date(experiment.createdAt).toLocaleString()}</small></div><span class="saved-score">${escapeHtml(formatScore(experiment.metrics, experiment.algorithm))}</span><div class="saved-actions"><button data-action="load">Load</button><button class="delete-button" data-action="delete">Delete</button></div></article>`;
    }).join("");
  }
  renderRecent();
  $("#saved-count").textContent = String(state.experiments.length);
}

function renderCatalog() {
  $("#algorithm-catalog").innerHTML = ALGORITHM_CARDS.map((card) => {
    const info = EXPLANATIONS[card.id];
    return `<article class="panel algorithm-card"><div class="algorithm-top"><span class="quick-icon ${card.tone}-bg">${card.mark}</span><span class="algorithm-number">${card.number} / 03</span></div><h2>${card.title}</h2><span class="algorithm-tag">${card.tag}</span><p>${card.description}</p><div class="algorithm-facts"><strong>Under the hood</strong><br>${card.fact}<br><strong>Trade-off</strong><br>${info.cons[0]}</div><button class="text-button" data-use-algorithm="${card.id}">Try in playground <span>→</span></button></article>`;
  }).join("");
}

function renderAll() {
  renderExplanation();
  renderClassPicker();
  renderOverview();
  renderMetrics();
  renderSaved();
  renderCanvas();
  const isTrained = Boolean(state.model && state.metrics);
  $("#model-status").classList.toggle("trained", isTrained);
  $("#model-status").innerHTML = isTrained ? "<i></i>Trained" : "<i></i>Not trained";
  $$(".step-item").forEach((step) => step.classList.toggle("complete", isTrained));
  if (!isTrained) {
    $("#training-log").innerHTML = `<div class="log-heading">TRAINING JOURNAL <span>● LIVE</span></div><p>Run a model to see each step explained here.</p>`;
  }
}

function invalidateModel() {
  state.model = null;
  state.metrics = null;
  state.neighborPoints = [];
  renderMetrics();
  renderCanvas();
  $("#model-status").classList.remove("trained");
  $("#model-status").innerHTML = "<i></i>Not trained";
  $$(".step-item").forEach((step) => step.classList.remove("complete"));
  $("#training-log").innerHTML = `<div class="log-heading">TRAINING JOURNAL <span>● LIVE</span></div><p>Run a model to see each step explained here.</p>`;
}

function logTraining(lines) {
  $("#training-log").innerHTML = `<div class="log-heading">TRAINING JOURNAL <span>● COMPLETE</span></div><div class="log-list">${lines.map((line, index) => `<div class="log-line"><i>0${index + 1}</i><span>${line}</span></div>`).join("")}</div>`;
}

function trainModel() {
  try {
    const classification = state.algorithm !== "linear";
    const split = trainTestSplit(state.points, state.testSplit, classification);
    let model;
    if (state.algorithm === "knn") {
      state.params.knn = Math.min(state.params.knn, split.train.length);
      model = trainKnn(split.train, state.params.knn);
      const kInput = $("#knn-k");
      if (kInput) kInput.value = String(state.params.knn);
      if ($("#knn-output")) {
        $("#knn-output").value = String(state.params.knn);
        $("#knn-output").textContent = String(state.params.knn);
      }
    } else if (state.algorithm === "tree") {
      model = trainDecisionTree(split.train, state.params.tree);
    } else {
      model = trainLinearRegression(split.train);
    }

    if (classification) {
      const actual = split.test.map((point) => point.label);
      const predicted = split.test.map((point) => model.predict(point));
      const labels = datasetStats(state.points).labels;
      state.metrics = { ...classificationMetrics(actual, predicted, labels), trainCount: split.train.length };
      state.neighborPoints = state.algorithm === "knn" ? model.nearest(split.test[0]).map((entry) => entry.point) : [];
    } else {
      const actual = split.test.map((point) => Number.isFinite(point.target) ? point.target : point.y);
      const predicted = split.test.map((point) => model.predict(point.x));
      state.metrics = { ...regressionMetrics(actual, predicted), trainCount: split.train.length };
      state.neighborPoints = [];
    }

    state.model = model;
    const algorithm = EXPLANATIONS[state.algorithm];
    const lines = [
      `Held out ${split.test.length} of ${state.points.length} examples before fitting, so the test set stays unseen.`,
      state.algorithm === "knn"
        ? `Kept ${split.train.length} training examples. KNN stores them; each prediction votes among its ${model.k} closest points.`
        : state.algorithm === "tree"
          ? `Searched x/y thresholds for the largest Gini-impurity reduction, up to depth ${state.params.tree}.`
          : `Fit the least-squares slope (${model.slope.toFixed(3)}) and intercept (${model.intercept.toFixed(3)}) using the training examples.`,
      state.algorithm === "linear"
        ? `Test-set MSE is ${state.metrics.mse.toFixed(4)} and MAE is ${state.metrics.mae.toFixed(4)} across ${state.metrics.total} predictions.`
        : `${state.metrics.correct} of ${state.metrics.total} held-out predictions were correct (${(state.metrics.accuracy * 100).toFixed(1)}% accuracy).`
    ];
    if (algorithm.id === "tree" && model.tree.feature) {
      lines.push(`The root split is ${model.tree.feature} ≤ ${model.tree.threshold.toFixed(2)}; regions show the full tree's predictions.`);
    }
    logTraining(lines);
    $("#model-status").classList.add("trained");
    $("#model-status").innerHTML = "<i></i>Trained";
    $$(".step-item").forEach((step) => step.classList.add("complete"));
    renderOverview();
    renderMetrics();
    renderCanvas();
    try {
      state.runCount = incrementRunCount();
      $("#stat-runs").textContent = String(state.runCount);
    } catch (storageError) {
      showToast(`Model trained, but run count could not be saved: ${storageError.message}`, true);
    }
    showToast("Model trained and evaluated on held-out data.");
  } catch (error) {
    showToast(error.message, true);
  }
}

function loadExperiments() {
  const result = readExperiments();
  state.experiments = result.experiments;
  if (result.warning) showToast(result.warning, true);
}

function saveCurrentExperiment(name) {
  const experiment = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    datasetType: state.datasetType,
    points: state.points,
    algorithm: state.algorithm,
    params: state.params,
    testSplit: state.testSplit,
    metrics: state.metrics,
    createdAt: new Date().toISOString()
  };
  try {
    state.experiments = writeExperiment(experiment);
    renderSaved();
    $("#name-dialog").close();
    $("#experiment-name").value = "";
    showToast("Experiment saved in this browser.");
  } catch (error) {
    showToast(`Could not save this experiment: ${error.message}`, true);
  }
}

function loadExperiment(experiment) {
  if (!experiment || !Array.isArray(experiment.points)) {
    showToast("This saved experiment is invalid and could not be loaded.", true);
    return;
  }
  state.points = experiment.points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isInteger(point.label));
  state.datasetType = DATASET_NAMES[experiment.datasetType] ? experiment.datasetType : "custom";
  state.algorithm = Object.prototype.hasOwnProperty.call(ALGORITHM_LABELS, experiment.algorithm) ? experiment.algorithm : "knn";
  const params = experiment.params && typeof experiment.params === "object" ? experiment.params : {};
  const savedK = Number(params.knn);
  const savedDepth = Number(params.tree);
  state.params = {
    knn: Number.isInteger(savedK) && savedK >= 1 && savedK <= 19 ? savedK : 5,
    tree: Number.isInteger(savedDepth) && savedDepth >= 1 && savedDepth <= 8 ? savedDepth : 4
  };
  state.testSplit = Number.isFinite(experiment.testSplit) ? Math.min(0.4, Math.max(0.1, experiment.testSplit)) : 0.2;
  state.selectedClass = 0;
  state.model = null;
  state.metrics = null;
  state.neighborPoints = [];
  $("#algorithm-select").value = state.algorithm;
  $("#dataset-select").value = state.datasetType;
  $("#test-split").value = String(Math.round(state.testSplit * 100));
  $("#split-value").value = `${Math.round(state.testSplit * 100)}%`;
  $("#split-value").textContent = `${Math.round(state.testSplit * 100)}%`;
  setView("playground");
  renderAll();
  showToast(`Loaded “${experiment.name}”. Train the model to evaluate this setup.`);
}

function attachEvents() {
  $$(".nav-link").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    setView(link.dataset.view);
  }));
  document.addEventListener("click", (event) => {
    const goButton = event.target.closest("[data-go]");
    if (goButton) setView(goButton.dataset.go);
  });
  window.addEventListener("hashchange", () => setView(location.hash.slice(1)));
  $("#help-button").addEventListener("click", () => setView("about"));

  $("#algorithm-select").addEventListener("change", (event) => {
    state.algorithm = event.target.value;
    state.model = null;
    state.metrics = null;
    state.neighborPoints = [];
    compatibleDatasetFor(state.algorithm);
    $("#model-status").classList.remove("trained");
    $("#model-status").innerHTML = "<i></i>Not trained";
    $$(".step-item").forEach((step) => step.classList.remove("complete"));
    renderAll();
  });
  $("#dataset-select").addEventListener("change", (event) => {
    const type = event.target.value;
    if (type === "regression" && state.algorithm !== "linear") {
      state.algorithm = "linear";
      $("#algorithm-select").value = "linear";
    } else if (type !== "regression" && state.algorithm === "linear") {
      state.algorithm = "knn";
      $("#algorithm-select").value = "knn";
    }
    setDataset(type, Number($("#point-count").value) || 100);
  });
  $("#generate-data").addEventListener("click", () => setDataset($("#dataset-select").value, Number($("#point-count").value)));
  $("#clear-data").addEventListener("click", () => {
    state.points = [];
    state.datasetType = "custom";
    state.model = null;
    state.metrics = null;
    state.neighborPoints = [];
    $("#dataset-select").value = "custom";
    renderAll();
  });
  $("#reset-zoom").addEventListener("click", () => {
    state.range = { ...DEFAULT_RANGE };
    renderCanvas();
  });
  $$(".class-choice").forEach((button) => button.addEventListener("click", () => {
    state.selectedClass = Number(button.dataset.class);
    renderClassPicker();
  }));
  $("#point-count").addEventListener("change", () => {
    const count = Number($("#point-count").value);
    if (!Number.isInteger(count) || count < 10 || count > 300) {
      showToast("Choose between 10 and 300 points.", true);
      $("#point-count").value = "100";
    }
  });
  $("#test-split").addEventListener("input", (event) => {
    state.testSplit = Number(event.target.value) / 100;
    $("#split-value").value = `${event.target.value}%`;
    $("#split-value").textContent = `${event.target.value}%`;
    renderParameters();
    invalidateModel();
  });
  $("#test-split").addEventListener("change", () => {
    if (state.points.length >= 2) trainModel();
  });
  $("#train-model").addEventListener("click", trainModel);

  canvas.addEventListener("click", (event) => {
    if (state.points.length >= 300) {
      showToast("The playground is limited to 300 points to keep it responsive.", true);
      return;
    }
    const point = pointFromCanvas(canvas, event.clientX, event.clientY, state.range);
    const normalizedX = Math.min(1, Math.max(0, point.x));
    const normalizedY = Math.min(1, Math.max(0, point.y));
    try {
      const newPoint = makeCustomPoint(normalizedX, normalizedY, state.selectedClass);
      if (state.algorithm === "linear") newPoint.target = normalizedY;
      state.points.push(newPoint);
      state.datasetType = "custom";
      $("#dataset-select").value = "custom";
      state.model = null;
      state.metrics = null;
      state.neighborPoints = [];
      renderAll();
    } catch (error) {
      showToast(error.message, true);
    }
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const point = pointFromCanvas(canvas, event.clientX, event.clientY, state.range);
    const xAnchor = (point.x - state.range.minX) / (state.range.maxX - state.range.minX);
    const yAnchor = (state.range.maxY - point.y) / (state.range.maxY - state.range.minY);
    state.range = zoomRange(state.range, event.deltaY < 0 ? 0.85 : 1.18, xAnchor, yAnchor);
    renderCanvas();
  }, { passive: false });
  canvas.addEventListener("mousemove", (event) => {
    const point = pointFromCanvas(canvas, event.clientX, event.clientY, state.range);
    const tooltip = $("#plot-tooltip");
    if (point.x < state.range.minX || point.x > state.range.maxX || point.y < state.range.minY || point.y > state.range.maxY) {
      tooltip.style.display = "none";
      return;
    }
    const nearest = state.points.reduce((best, sample) => {
      const distance = Math.hypot(sample.x - point.x, sample.y - point.y);
      return distance < best.distance ? { distance, sample } : best;
    }, { distance: 0.045, sample: null });
    if (!nearest.sample) {
      tooltip.style.display = "none";
      return;
    }
    tooltip.textContent = `${CLASS_NAMES[nearest.sample.label] || "Sample"} · x ${nearest.sample.x.toFixed(2)} · y ${nearest.sample.y.toFixed(2)}`;
    tooltip.style.display = "block";
    tooltip.style.left = `${Math.min(event.offsetX + 10, canvas.clientWidth - 160)}px`;
    tooltip.style.top = `${Math.max(4, event.offsetY - 26)}px`;
  });
  canvas.addEventListener("mouseleave", () => { $("#plot-tooltip").style.display = "none"; });
  window.addEventListener("resize", renderCanvas);

  $("#save-experiment").addEventListener("click", () => {
    if (state.points.length === 0) {
      showToast("Add or generate some data before saving an experiment.", true);
      return;
    }
    $("#name-dialog").showModal();
    $("#experiment-name").focus();
  });
  $("#close-dialog").addEventListener("click", () => $("#name-dialog").close());
  $("#cancel-save").addEventListener("click", () => $("#name-dialog").close());
  $("#save-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("#experiment-name").value.trim();
    if (name) saveCurrentExperiment(name);
  });

  $("#saved-list").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (!action) return;
    const card = action.closest("[data-id]");
    const experiment = state.experiments.find((item) => item.id === card.dataset.id);
    if (action.dataset.action === "load") loadExperiment(experiment);
    if (action.dataset.action === "delete") {
      try {
        state.experiments = removeExperiment(card.dataset.id);
        renderSaved();
        showToast("Saved experiment deleted.");
      } catch (error) {
        showToast(`Could not delete the experiment: ${error.message}`, true);
      }
    }
  });
  $("#algorithm-catalog").addEventListener("click", (event) => {
    const button = event.target.closest("[data-use-algorithm]");
    if (!button) return;
    state.algorithm = button.dataset.useAlgorithm;
    $("#algorithm-select").value = state.algorithm;
    state.model = null;
    state.metrics = null;
    compatibleDatasetFor(state.algorithm);
    setView("playground");
    renderAll();
  });
  $$("[data-quick]").forEach((button) => button.addEventListener("click", () => {
    const choice = button.dataset.quick;
    state.algorithm = choice === "tree" ? "tree" : choice === "regression" ? "linear" : "knn";
    $("#algorithm-select").value = state.algorithm;
    setDataset(choice === "regression" ? "regression" : choice === "tree" ? "circles" : "clusters");
    setView("playground");
  }));
}

function initialize() {
  loadExperiments();
  attachEvents();
  renderCatalog();
  $("#algorithm-select").value = state.algorithm;
  $("#dataset-select").value = state.datasetType;
  $("#test-split").value = String(state.testSplit * 100);
  $("#split-value").value = `${state.testSplit * 100}%`;
  $("#split-value").textContent = `${state.testSplit * 100}%`;
  renderAll();
  setView(location.hash.slice(1) || "dashboard");
}

initialize();
