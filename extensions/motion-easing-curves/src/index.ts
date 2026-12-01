import type {
  Action,
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

interface MotionPreset {
  id: string;
  name: string;
  system: "Material 3" | "Apple / iOS" | "CSS Standard";
  feel: string;
  useCase: string;
  durationMs: number;
  bezier: [number, number, number, number];
  cssKeyword?: string;
  composeSpring: string;
  swiftUiSpring: string;
  curveVisual: string;
  keywords: string[];
}

const MOTION_PRESETS: MotionPreset[] = [
  // Material 3 Expressive & Standard
  {
    id: "m3-emphasized",
    name: "M3 Emphasized",
    system: "Material 3",
    feel: "Expressive Hero",
    useCase: "Primary container transforms, shared-axis screen transitions, and hero state changes",
    durationMs: 500,
    bezier: [0.2, 0.0, 0.0, 1.0],
    composeSpring: "spring(dampingRatio = 0.8f, stiffness = 380f)",
    swiftUiSpring: ".spring(response: 0.45, dampingFraction: 0.82)",
    curveVisual: "Start fast -> long graceful settle",
    keywords: ["material", "m3", "expressive", "emphasized", "hero", "transition", "screen", "container"],
  },
  {
    id: "m3-emphasized-decelerate",
    name: "M3 Emphasized Decelerate",
    system: "Material 3",
    feel: "Enter / Reveal",
    useCase: "Elements entering the viewport: dialogs, bottom sheets, menus, and expanding cards",
    durationMs: 400,
    bezier: [0.05, 0.7, 0.1, 1.0],
    composeSpring: "spring(dampingRatio = 0.9f, stiffness = 420f)",
    swiftUiSpring: ".spring(response: 0.38, dampingFraction: 0.90)",
    curveVisual: "Instant launch -> cushioned arrival",
    keywords: ["material", "m3", "expressive", "emphasized", "decelerate", "enter", "open", "sheet", "dialog", "in"],
  },
  {
    id: "m3-emphasized-accelerate",
    name: "M3 Emphasized Accelerate",
    system: "Material 3",
    feel: "Exit / Dismiss",
    useCase: "Elements leaving the screen permanently: dismissing sheets, closing toasts, and collapsing popovers",
    durationMs: 200,
    bezier: [0.3, 0.0, 0.8, 0.15],
    composeSpring: "spring(dampingRatio = 1.0f, stiffness = 900f)",
    swiftUiSpring: ".spring(response: 0.22, dampingFraction: 1.0)",
    curveVisual: "Quick ramp-up -> brisk exit",
    keywords: ["material", "m3", "expressive", "emphasized", "accelerate", "exit", "dismiss", "close", "out"],
  },
  {
    id: "m3-standard",
    name: "M3 Standard",
    system: "Material 3",
    feel: "Utility / Balanced",
    useCase: "Small & medium UI controls: toggles, tabs, selection highlights, and inline list updates",
    durationMs: 300,
    bezier: [0.2, 0.0, 0.0, 1.0],
    composeSpring: "spring(dampingRatio = 0.95f, stiffness = 600f)",
    swiftUiSpring: ".spring(response: 0.30, dampingFraction: 0.95)",
    curveVisual: "Crisp start -> clean zero-overshoot rest",
    keywords: ["material", "m3", "standard", "utility", "toggle", "tab", "control", "default"],
  },
  {
    id: "m3-expressive-spatial",
    name: "M3 Expressive Fast Spatial",
    system: "Material 3",
    feel: "Playful Spatial",
    useCase: "Material 3 Expressive spatial motion for FAB morphs, bouncy chips, and interactive drags",
    durationMs: 350,
    bezier: [0.38, 1.21, 0.22, 1.0],
    composeSpring: "spring(dampingRatio = 0.75f, stiffness = 1400f)",
    swiftUiSpring: ".spring(response: 0.32, dampingFraction: 0.75)",
    curveVisual: "Energetic snap -> slight lively overshoot",
    keywords: ["material", "m3", "expressive", "spatial", "fast", "spring", "fab", "morph", "playful"],
  },

  // Apple / iOS
  {
    id: "apple-default",
    name: "Apple Default",
    system: "Apple / iOS",
    feel: "Classic Smooth",
    useCase: "Standard iOS & macOS opacity fades, color shifts, and subtle layout adjustments",
    durationMs: 350,
    bezier: [0.25, 0.1, 0.25, 1.0],
    composeSpring: "spring(dampingRatio = 1.0f, stiffness = 450f)",
    swiftUiSpring: ".spring(duration: 0.35, bounce: 0.0)",
    curveVisual: "Gentle ease-in -> smooth symmetrical ease-out",
    keywords: ["apple", "ios", "macos", "default", "smooth", "fade", "swiftui", "hig"],
  },
  {
    id: "apple-fluid-spring",
    name: "Apple Fluid Spring",
    system: "Apple / iOS",
    feel: "Interruptible Fluid",
    useCase: "Gesture-driven sheets, Dynamic Island morphs, and continuous swipe-back navigation",
    durationMs: 500,
    bezier: [0.22, 1.0, 0.36, 1.0],
    composeSpring: "spring(dampingRatio = 0.86f, stiffness = 300f)",
    swiftUiSpring: ".spring(duration: 0.50, bounce: 0.12)",
    curveVisual: "Organic momentum -> velvety deceleration",
    keywords: ["apple", "ios", "fluid", "spring", "gesture", "island", "sheet", "organic", "swiftui"],
  },
  {
    id: "apple-snappy",
    name: "Apple Snappy",
    system: "Apple / iOS",
    feel: "Tight & Responsive",
    useCase: "Segmented controls, popovers, button press rebounds, and command palette focus rings",
    durationMs: 300,
    bezier: [0.2, 0.9, 0.3, 1.0],
    composeSpring: "spring(dampingRatio = 0.85f, stiffness = 550f)",
    swiftUiSpring: ".snappy(duration: 0.30, extraBounce: 0.0)",
    curveVisual: "Immediate response -> crisp lock-in",
    keywords: ["apple", "ios", "snappy", "fast", "popover", "button", "responsive", "swiftui"],
  },
  {
    id: "apple-bouncy",
    name: "Apple Bouncy",
    system: "Apple / iOS",
    feel: "Elastic Overshoot",
    useCase: "Playful reactions, badge pops, success checkmarks, and widget reorder snaps",
    durationMs: 450,
    bezier: [0.34, 1.56, 0.64, 1.0],
    composeSpring: "spring(dampingRatio = 0.62f, stiffness = 380f)",
    swiftUiSpring: ".bouncy(duration: 0.45, extraBounce: 0.15)",
    curveVisual: "Springy acceleration -> cheerful rebound settle",
    keywords: ["apple", "ios", "bouncy", "bounce", "elastic", "overshoot", "playful", "badge", "swiftui"],
  },

  // CSS Standards
  {
    id: "css-ease-out-expo",
    name: "CSS ease-out-expo",
    system: "CSS Standard",
    feel: "Dramatic Decel",
    useCase: "High-craft web drawers, spotlight reveals, and smooth scroll-to-top deceleration",
    durationMs: 400,
    bezier: [0.16, 1.0, 0.3, 1.0],
    composeSpring: "spring(dampingRatio = 0.92f, stiffness = 340f)",
    swiftUiSpring: ".spring(response: 0.42, dampingFraction: 0.92)",
    curveVisual: "Explosive launch -> ultra-long exponential glide",
    keywords: ["css", "expo", "ease-out-expo", "exponential", "drawer", "glide", "web"],
  },
  {
    id: "css-ease-out-back",
    name: "CSS ease-out-back",
    system: "CSS Standard",
    feel: "Overshoot Pop",
    useCase: "Tooltip pop-ins, floating stickers, and micro-interaction scale reveals",
    durationMs: 350,
    bezier: [0.34, 1.56, 0.64, 1.0],
    composeSpring: "spring(dampingRatio = 0.65f, stiffness = 460f)",
    swiftUiSpring: ".spring(response: 0.35, dampingFraction: 0.65)",
    curveVisual: "Snappy rise -> overshoots target then pulls back",
    keywords: ["css", "back", "ease-out-back", "overshoot", "pop", "tooltip", "micro"],
  },
  {
    id: "css-ease-in-out-cubic",
    name: "CSS ease-in-out-cubic",
    system: "CSS Standard",
    feel: "Symmetrical S-Curve",
    useCase: "Carousel slides, accordion height transitions, and on-screen layout shifts",
    durationMs: 350,
    bezier: [0.65, 0.0, 0.35, 1.0],
    composeSpring: "spring(dampingRatio = 1.0f, stiffness = 360f)",
    swiftUiSpring: ".spring(response: 0.38, dampingFraction: 1.0)",
    curveVisual: "Smooth wind-up -> crisp midpoint -> gentle rest",
    keywords: ["css", "cubic", "ease-in-out-cubic", "carousel", "accordion", "slide", "symmetric"],
  },
  {
    id: "css-linear",
    name: "CSS linear",
    system: "CSS Standard",
    feel: "Constant Velocity",
    useCase: "Spinners, progress bar fills, marquee loops, and continuous color/opacity scrubs",
    durationMs: 200,
    bezier: [0.0, 0.0, 1.0, 1.0],
    cssKeyword: "linear",
    composeSpring: "tween(durationMillis = 200, easing = LinearEasing)",
    swiftUiSpring: ".linear(duration: 0.20)",
    curveVisual: "Constant speed from 0% to 100% with no acceleration",
    keywords: ["css", "linear", "constant", "spinner", "progress", "loop", "marquee"],
  },
];

function formatCubicBezier(b: [number, number, number, number]): string {
  return `cubic-bezier(${b[0]}, ${b[1]}, ${b[2]}, ${b[3]})`;
}

function formatComposeBezier(b: [number, number, number, number]): string {
  return `CubicBezierEasing(${b[0]}f, ${b[1]}f, ${b[2]}f, ${b[3]}f)`;
}

function formatComposeTween(preset: MotionPreset): string {
  if (preset.cssKeyword === "linear") {
    return `tween(durationMillis = ${preset.durationMs}, easing = LinearEasing)`;
  }
  return `tween(durationMillis = ${preset.durationMs}, easing = ${formatComposeBezier(preset.bezier)})`;
}

function formatCssTransition(preset: MotionPreset): string {
  const timing = preset.cssKeyword ?? formatCubicBezier(preset.bezier);
  return `transition: transform ${preset.durationMs}ms ${timing}, opacity ${preset.durationMs}ms ${timing};`;
}

function formatSwiftTimingCurve(preset: MotionPreset): string {
  const sec = (preset.durationMs / 1000).toFixed(2);
  if (preset.cssKeyword === "linear") {
    return `.linear(duration: ${sec})`;
  }
  const [x1, y1, x2, y2] = preset.bezier;
  return `.timingCurve(${x1}, ${y1}, ${x2}, ${y2}, duration: ${sec})`;
}

function buildDetailMarkdown(preset: MotionPreset): string {
  const cubic = formatCubicBezier(preset.bezier);
  const composeEasing = formatComposeBezier(preset.bezier);
  const composeTween = formatComposeTween(preset);
  const cssTransition = formatCssTransition(preset);
  const swiftCurve = formatSwiftTimingCurve(preset);

  return [
    `# ${preset.name}`,
    `_${preset.system} · ${preset.feel}_`,
    "",
    `${preset.useCase}.`,
    "",
    "| Property | Value |",
    "| :--- | :--- |",
    `| **Cubic Bezier** | \`${cubic}\` |`,
    `| **Recommended Duration** | \`${preset.durationMs}ms\` |`,
    `| **Motion Profile** | ${preset.curveVisual} |`,
    "",
    "### CSS Transition",
    "```css",
    cssTransition,
    "```",
    "",
    "### Jetpack Compose (Spring & Easing)",
    "```kotlin",
    `// Physics spring`,
    preset.composeSpring,
    "",
    `// Deterministic tween`,
    composeTween,
    `// Easing only: ${composeEasing}`,
    "```",
    "",
    "### SwiftUI",
    "```swift",
    `withAnimation(${preset.swiftUiSpring}) { /* state change */ }`,
    `// Bezier curve: ${swiftCurve}`,
    "```",
  ].join("\n");
}

function buildActions(preset: MotionPreset): Action[] {
  const cubic = formatCubicBezier(preset.bezier);
  const cssTransition = formatCssTransition(preset);
  const composeEasing = formatComposeBezier(preset.bezier);

  return [
    {
      title: `Copy ${cubic}`,
      shortcut: "Enter",
      onAction: { type: "copy", text: cubic },
    },
    {
      title: `Copy CSS Transition (${preset.durationMs}ms)`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: cssTransition },
    },
    {
      title: "Copy Jetpack Compose spring(...)",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: preset.composeSpring },
    },
    {
      title: "Copy Compose CubicBezierEasing(...)",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: composeEasing },
    },
    {
      title: "Copy SwiftUI .spring(...)",
      shortcut: "Ctrl+4",
      onAction: { type: "copy", text: preset.swiftUiSpring },
    },
  ];
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

  const matching = MOTION_PRESETS.filter((preset) => {
    if (tokens.length === 0) return true;
    const hay = [
      preset.name,
      preset.system,
      preset.feel,
      preset.useCase,
      `${preset.durationMs}ms`,
      formatCubicBezier(preset.bezier),
      preset.composeSpring,
      preset.swiftUiSpring,
      preset.keywords.join(" "),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  const items: ListItem[] = matching.map((preset) => ({
    id: preset.id,
    title: preset.name,
    subtitle: `${formatCubicBezier(preset.bezier)}  ·  ${preset.durationMs}ms  ·  ${preset.feel}`,
    accessories: [preset.system, `${preset.durationMs}ms`],
    detailMarkdown: buildDetailMarkdown(preset),
    actions: buildActions(preset),
  }));

  if (items.length === 0) {
    items.push({
      id: "ease-empty",
      title: `No motion curve matching "${query}"`,
      subtitle: "Try: m3, emphasized, decelerate, apple, fluid, snappy, bouncy, expo, back, cubic, linear",
      accessories: ["Hint"],
      detailMarkdown: [
        "# Easing Curves & Spring Motion",
        "",
        `No presets matched \`${query}\`.`,
        "",
        "### Quick Filters",
        "- **Material 3**: `m3`, `emphasized`, `decelerate`, `accelerate`, `standard`, `spatial`",
        "- **Apple / iOS**: `apple`, `fluid`, `snappy`, `bouncy`, `swiftui`",
        "- **CSS Standards**: `expo`, `back`, `cubic`, `linear`",
      ].join("\n"),
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Search easing curves & springs (m3, emphasized, apple, snappy, bouncy, expo, back)...",
    items,
  };
}
