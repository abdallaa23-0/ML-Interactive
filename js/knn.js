export function euclideanDistance(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function trainKnn(points, k = 5) {
  if (!Array.isArray(points) || points.length === 0) {
    throw new RangeError("KNN needs at least one training point.");
  }
  if (!Number.isInteger(k) || k < 1 || k > points.length) {
    throw new RangeError(`K must be between 1 and ${points.length}.`);
  }
  const trainingPoints = points.map((point, index) => ({ ...point, trainingIndex: index }));
  function nearest(query, requestedK = k) {
    if (!Number.isInteger(requestedK) || requestedK < 1 || requestedK > trainingPoints.length) {
      throw new RangeError(`K must be between 1 and ${trainingPoints.length}.`);
    }
    return trainingPoints
      .map((point) => ({ point, distance: euclideanDistance(point, query) }))
      .sort((a, b) => a.distance - b.distance || a.point.trainingIndex - b.point.trainingIndex)
      .slice(0, requestedK);
  }
  function predict(query) {
    const votes = new Map();
    for (const { point, distance } of nearest(query)) {
      const current = votes.get(point.label) || { count: 0, distance: 0 };
      current.count += 1;
      current.distance += distance;
      votes.set(point.label, current);
    }
    return [...votes.entries()].sort((a, b) =>
      b[1].count - a[1].count || a[1].distance - b[1].distance || a[0] - b[0]
    )[0][0];
  }
  return { predict, nearest, points: trainingPoints, k };
}
