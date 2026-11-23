// Developer warning notifications intercept touches over the bottom tabs.
// The real app runs unchanged; only its development diagnostic overlay is hidden.
require("react-native").LogBox.ignoreAllLogs(true);
