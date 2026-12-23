const EXPERIMENTS_KEY = "modellab.experiments.v1";
const RUNS_KEY = "modellab.runs.v1";

function validExperiment(item) {
  return item && typeof item.id === "string" && typeof item.name === "string"
    && typeof item.datasetType === "string" && typeof item.algorithm === "string"
    && Array.isArray(item.points) && item.points.length > 0
    && item.points.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y)
      && Number.isInteger(point.label) && point.label >= 0 && point.label <= 2);
}

export function readExperiments() {
  try {
    const raw = localStorage.getItem(EXPERIMENTS_KEY);
    if (raw === null) return { experiments: [], warning: null };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { experiments: [], warning: "Saved experiment data was not a list and was ignored." };
    const experiments = parsed.filter(validExperiment);
    return {
      experiments,
      warning: experiments.length === parsed.length ? null : "Some damaged saved experiments were skipped."
    };
  } catch (error) {
    return { experiments: [], warning: `Saved experiments could not be read: ${error.message}` };
  }
}

export function writeExperiment(experiment) {
  const { experiments } = readExperiments();
  const next = [experiment, ...experiments.filter((item) => item.id !== experiment.id)];
  localStorage.setItem(EXPERIMENTS_KEY, JSON.stringify(next));
  return next;
}

export function removeExperiment(id) {
  const { experiments } = readExperiments();
  const next = experiments.filter((item) => item.id !== id);
  localStorage.setItem(EXPERIMENTS_KEY, JSON.stringify(next));
  return next;
}

export function getRunCount() {
  try {
    const value = Number(localStorage.getItem(RUNS_KEY));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function incrementRunCount() {
  const next = getRunCount() + 1;
  localStorage.setItem(RUNS_KEY, String(next));
  return next;
}
