// The app's tabs, defined once: the phone and Quick view layouts both map over this list.
export const tabs = [
  { name: "index", title: "Quotes", sf: { default: "list.bullet", selected: "list.bullet" }, md: "format_list_bulleted" },
  {
    name: "chart",
    title: "Chart",
    sf: { default: "chart.line.uptrend.xyaxis", selected: "chart.line.uptrend.xyaxis" },
    md: "trending_up",
  },
  { name: "trade", title: "Trade", sf: { default: "arrow.up.arrow.down", selected: "arrow.up.arrow.down" }, md: "swap_vert" },
  { name: "account", title: "Account", sf: { default: "person.circle", selected: "person.circle.fill" }, md: "account_circle" },
] as const;

// Crown gold, and a quiet tint of it for Android's selected-tab pill.
export const accent = "#f2c230";
export const accentTint = "#3a3016";
