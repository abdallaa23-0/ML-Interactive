export function trainLinearRegression(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new RangeError("Linear regression needs at least two training points.");
  }
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.target, 0) / points.length;
  const varianceX = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
  const covariance = points.reduce((sum, point) => sum + (point.x - meanX) * (point.target - meanY), 0);
  const slope = varianceX === 0 ? 0 : covariance / varianceX;
  return { slope, intercept: meanY - slope * meanX, predict: (x) => slope * x + meanY - slope * meanX };
}
