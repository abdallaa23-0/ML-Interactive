export const EXPLANATIONS = {
  knn: {
    title: "K-Nearest Neighbors",
    category: "Classification",
    what: "KNN classifies a new point by looking at the labels of the closest examples it has already seen.",
    how: "It measures straight-line (Euclidean) distance to every training point, keeps the K closest, then picks the most common label among them.",
    useful: "A simple first choice for small datasets where nearby examples tend to share a class.",
    pros: ["Easy to understand; no complex training step.", "Can form curved decision boundaries."],
    cons: ["Prediction gets slower as the training set grows.", "Sensitive to noisy points and the choice of K."],
    parameters: "K controls the neighborhood size. A small K follows local detail; a larger K creates smoother regions. K is capped by the number of training samples."
  },
  tree: {
    title: "Decision Tree",
    category: "Classification",
    what: "A decision tree learns a sequence of yes/no questions that divide examples into groups.",
    how: "At each node it tries axis-aligned splits on x or y and chooses the split that most reduces Gini impurity. It repeats until the depth limit or a pure group is reached.",
    useful: "When you want human-readable rules or a model that can capture non-linear patterns.",
    pros: ["Predictions can be explained as simple rules.", "Works without scaling numeric features."],
    cons: ["Greedy splits may miss a better tree.", "Deep trees can overfit; this version does not prune."],
    parameters: "Maximum depth limits the number of questions along a path. Shallow trees are easier to inspect; deeper trees can draw more detailed boundaries."
  },
  linear: {
    title: "Linear Regression",
    category: "Regression",
    what: "Linear regression fits a straight line that predicts a numeric value from one input feature.",
    how: "This implementation uses the closed-form least-squares solution: it chooses the slope and intercept that minimize the sum of squared vertical errors.",
    useful: "A transparent baseline when a roughly straight-line relationship is plausible.",
    pros: ["Fast to fit and easy to interpret.", "Gives a useful numeric baseline."],
    cons: ["Only models a straight-line relationship.", "Outliers can strongly change the fitted line."],
    parameters: "The line is computed directly from the training points, so there is no learning-rate or iteration setting to tune. Evaluation reports MSE, MAE, and R-squared."
  }
};

export const ALGORITHM_CARDS = [
  { id: "knn", number: "01", mark: "◉", tone: "teal", title: "K-Nearest Neighbors", description: "A point is classified by the labels of its nearest training examples.", tag: "CLASSIFICATION", fact: "No explicit fit step · Euclidean distance · Majority vote" },
  { id: "tree", number: "02", mark: "⑂", tone: "violet", title: "Decision Tree", description: "A chain of feature-based questions divides the data into class regions.", tag: "CLASSIFICATION", fact: "Greedy Gini splits · Axis-aligned rules · Depth limited" },
  { id: "linear", number: "03", mark: "⌁", tone: "amber", title: "Linear Regression", description: "A least-squares line estimates a continuous target from one feature.", tag: "REGRESSION", fact: "Closed-form least squares · One input feature · Squared-error objective" }
];
