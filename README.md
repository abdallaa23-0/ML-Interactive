# ModelLab — Interactive ML Playground

ModelLab is a small, browser-based workbench for exploring how machine-learning models learn from data. Create or edit 2D datasets, train real algorithms, inspect their decision regions, and evaluate them on held-out examples. Models run locally; no account, backend, API key, or external service is involved.

## Screenshots

The app is ready for screenshots of the dashboard, playground decision regions, and evaluation panel. Capture these from a local browser session before publishing the repository.

## Features

- Interactive 2D canvas: click to add points, select a class, scroll to zoom, and reset the view.
- Five built-in datasets plus custom points; generated dataset size is capped at 300 to keep redraws responsive.
- Three from-scratch models: least-squares linear regression, K-nearest neighbors, and a Gini-impurity decision tree.
- Colored decision regions, fitted regression line, and highlighted KNN neighbors from a held-out test example.
- Classification accuracy, correct/incorrect counts, confusion matrix, and regression MSE, MAE, and R-squared.
- Configurable test split, K value, and maximum decision-tree depth.
- Beginner-friendly algorithm explanations and a training journal describing each run.
- Save, load, and delete experiment setups in browser Local Storage.
- Responsive dark dashboard with algorithm guide, recent experiments, and project notes.

## Run locally

1. Open `index.html` in a modern browser. If your browser blocks JavaScript modules on `file://`, serve this folder with the VS Code **Live Server** extension and open its local URL instead.
2. No install or build step is required for the application.
3. Optional algorithm tests require Node.js: run `npm test` from this folder.

The app makes no network requests. Fonts use system defaults, and all application code and data remain local to the browser.

## Publish with GitHub Pages

The included GitHub Actions workflow deploys the static project when changes are pushed to `main`. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source if it is not already selected. After the first successful workflow run, the site is available at `https://<owner>.github.io/<repository>/`.

## Algorithms

### Linear Regression

Fits one numeric target using the closed-form least-squares slope and intercept. It uses the training partition only; the graph displays the resulting line. Evaluation reports mean squared error (MSE), mean absolute error (MAE), and R-squared (shown as unavailable when target variance is zero). The current model has one input feature and cannot represent a curved relationship.

### K-Nearest Neighbors

Stores its training samples, calculates Euclidean distance to each one, and predicts the most common label among the K closest samples. Ties are resolved consistently by summed neighbor distance and then class order. The region visualization queries the trained model on a grid; highlighted rings mark neighbors of one held-out test example. Prediction cost grows with dataset size, so the interactive point limit is 300.

### Decision Tree

At each node, the tree evaluates axis-aligned x and y thresholds and chooses the split with the largest greedy reduction in Gini impurity. It stops at the configured maximum depth, a pure node, or when no useful split remains. This is a deliberately small classification tree: it does not prune, support missing values, or guarantee a globally optimal tree. Its decision regions show the predictions of the learned tree.

## How evaluation and visualizations work

Every training run first creates a train/test split. Classification splitting is stratified where possible, and singleton classes stay in the training partition. A model is fitted only on the training partition; displayed metrics use actual predictions for the held-out samples. The test percentage can be changed from 10% to 40%.

The canvas maps normalized x/y coordinates to a responsive plot. For classification it samples the model on a 34 × 26 grid and shades each cell with the predicted class color. For regression it draws the fitted line over the samples. Canvas redraws scale for high-density displays and are limited to a small grid and dataset size to avoid long synchronous work.

Experiments store their dataset points, algorithm, parameters, split, and last-run metrics in Local Storage. Damaged entries are skipped; browser storage can be cleared or limited by the browser, so it is not a long-term backup.

## Project architecture

```text
index.html
css/
  style.css             responsive theme and layout
js/
  app.js                UI state, events, training orchestration
  canvas.js             plot drawing, coordinate mapping, zoom
  datasets.js           generators and dataset validation
  linearRegression.js   least-squares model
  knn.js                distance, neighbor search, voting
  decisionTree.js       Gini splits and prediction
  evaluation.js         train/test split and metrics
  explanations.js       learning content and algorithm catalog
  storage.js            Local Storage persistence
tests/
  algorithms.test.js    Node built-in test runner checks
```

The application uses native browser JavaScript ES modules and the Canvas API; there are no runtime dependencies.

## Limitations

- Data is two-dimensional and synthetic/custom, not a general-purpose ML toolkit.
- Linear regression uses one feature and closed-form least squares.
- The decision tree uses greedy axis-aligned splits and has no pruning or missing-value support.
- Small or unbalanced datasets can produce noisy evaluation scores; changing the random split can change metrics.
- The canvas uses a finite grid to keep interaction responsive, so rendered boundaries are approximations between grid samples.
- Saved experiments are browser-local, not synced or exported.

## Future improvements

- Export/import experiments as JSON and add repeatable random seeds.
- Add an explicit validation split and more metrics (for example precision/recall).
- Add tree-structure rendering, feature scaling controls, and a regression residual view.
- Add keyboard-accessible canvas point placement and automated browser interaction tests.
