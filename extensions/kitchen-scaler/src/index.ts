import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type UnitKind = "volume" | "weight" | "temp";

interface UnitDef {
  canonical: string;
  label: string;
  plural: string;
  kind: UnitKind;
  /** Factor to base unit: ml for volume, g for weight, 1 for temp */
  toBase: number;
  aliases: string[];
}

interface IngredientDef {
  key: string;
  name: string;
  gramsPerCup: number;
  aliases: string[];
}

const ML_PER_CUP = 236.588;

const UNITS: UnitDef[] = [
  // Volume (base = ml)
  { canonical: "ml", label: "ml", plural: "ml", kind: "volume", toBase: 1, aliases: ["ml", "milliliter", "milliliters", "millilitre", "millilitres"] },
  { canonical: "l", label: "L", plural: "L", kind: "volume", toBase: 1000, aliases: ["l", "liter", "liters", "litre", "litres"] },
  { canonical: "tsp", label: "tsp", plural: "tsp", kind: "volume", toBase: 4.92892, aliases: ["tsp", "teaspoon", "teaspoons", "t"] },
  { canonical: "tbsp", label: "tbsp", plural: "tbsp", kind: "volume", toBase: 14.7868, aliases: ["tbsp", "tbs", "tablespoon", "tablespoons"] },
  { canonical: "floz", label: "fl oz", plural: "fl oz", kind: "volume", toBase: 29.5735, aliases: ["floz", "fl oz", "fluid ounce", "fluid ounces"] },
  { canonical: "cup", label: "cup", plural: "cups", kind: "volume", toBase: ML_PER_CUP, aliases: ["cup", "cups", "c"] },
  { canonical: "pint", label: "pint", plural: "pints", kind: "volume", toBase: 473.176, aliases: ["pt", "pint", "pints"] },
  { canonical: "quart", label: "quart", plural: "quarts", kind: "volume", toBase: 946.353, aliases: ["qt", "quart", "quarts"] },
  { canonical: "gallon", label: "gallon", plural: "gallons", kind: "volume", toBase: 3785.41, aliases: ["gal", "gallon", "gallons"] },
  { canonical: "stick", label: "stick", plural: "sticks", kind: "volume", toBase: 118.294, aliases: ["stick", "sticks"] },
  // Weight (base = g)
  { canonical: "g", label: "g", plural: "g", kind: "weight", toBase: 1, aliases: ["g", "gram", "grams", "gr"] },
  { canonical: "kg", label: "kg", plural: "kg", kind: "weight", toBase: 1000, aliases: ["kg", "kilogram", "kilograms", "kilo", "kilos"] },
  { canonical: "oz", label: "oz", plural: "oz", kind: "weight", toBase: 28.3495, aliases: ["oz", "ounce", "ounces"] },
  { canonical: "lb", label: "lb", plural: "lb", kind: "weight", toBase: 453.592, aliases: ["lb", "lbs", "pound", "pounds"] },
];

const INGREDIENTS: IngredientDef[] = [
  { key: "brown sugar", name: "Brown Sugar (packed)", gramsPerCup: 220, aliases: ["brown sugar", "dark brown sugar", "light brown sugar"] },
  { key: "powdered sugar", name: "Powdered Sugar", gramsPerCup: 120, aliases: ["powdered sugar", "icing sugar", "confectioners sugar"] },
  { key: "olive oil", name: "Olive Oil", gramsPerCup: 216, aliases: ["olive oil", "vegetable oil", "canola oil", "oil"] },
  { key: "bread flour", name: "Bread Flour", gramsPerCup: 127, aliases: ["bread flour"] },
  { key: "cake flour", name: "Cake Flour", gramsPerCup: 114, aliases: ["cake flour"] },
  { key: "heavy cream", name: "Heavy Cream", gramsPerCup: 238, aliases: ["heavy cream", "cream", "whipping cream"] },
  { key: "flour", name: "All-Purpose Flour", gramsPerCup: 120, aliases: ["flour", "ap flour", "all-purpose flour", "all purpose flour"] },
  { key: "sugar", name: "Granulated Sugar", gramsPerCup: 200, aliases: ["sugar", "white sugar", "granulated sugar"] },
  { key: "butter", name: "Butter", gramsPerCup: 227, aliases: ["butter", "unsalted butter", "salted butter"] },
  { key: "milk", name: "Milk", gramsPerCup: 245, aliases: ["milk", "whole milk", "buttermilk"] },
  { key: "water", name: "Water", gramsPerCup: 236.6, aliases: ["water"] },
  { key: "oats", name: "Rolled Oats", gramsPerCup: 90, aliases: ["oats", "rolled oats", "oatmeal"] },
  { key: "rice", name: "Uncooked White Rice", gramsPerCup: 185, aliases: ["rice", "white rice", "jasmine rice", "basmati rice"] },
  { key: "honey", name: "Honey", gramsPerCup: 340, aliases: ["honey", "maple syrup", "syrup"] },
  { key: "cocoa", name: "Cocoa Powder", gramsPerCup: 85, aliases: ["cocoa", "cocoa powder"] },
  { key: "salt", name: "Table Salt", gramsPerCup: 288, aliases: ["salt", "kosher salt"] },
];

const SCALE_FACTORS = [0.5, 1, 1.5, 2, 3];

function lookupUnit(raw: string): UnitDef | null {
  const norm = raw.trim().toLowerCase().replace(/\.$/, "");
  if (!norm) return null;
  for (const u of UNITS) {
    if (u.aliases.includes(norm)) return u;
  }
  return null;
}

function lookupIngredient(raw: string): IngredientDef | null {
  const norm = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!norm) return null;
  for (const ing of INGREDIENTS) {
    if (ing.aliases.includes(norm)) return ing;
  }
  // Partial match fallback
  for (const ing of INGREDIENTS) {
    if (ing.aliases.some((a) => norm.includes(a) || a.includes(norm))) {
      return ing;
    }
  }
  return null;
}

function parseNumberOrFraction(raw: string): { value: number; rest: string } | null {
  const trimmed = raw.trim();
  // Mixed fraction: "1 1/2"
  const mixed = trimmed.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)(.*)$/);
  if (mixed) {
    const whole = parseInt(mixed[1], 10);
    const num = parseInt(mixed[2], 10);
    const den = parseInt(mixed[3], 10);
    if (den > 0) {
      return { value: whole + num / den, rest: mixed[4].trim() };
    }
  }
  // Simple fraction: "3/4"
  const frac = trimmed.match(/^(\d+)\s*\/\s*(\d+)(.*)$/);
  if (frac) {
    const num = parseInt(frac[1], 10);
    const den = parseInt(frac[2], 10);
    if (den > 0) {
      return { value: num / den, rest: frac[3].trim() };
    }
  }
  // Decimal / integer: "2.5" or "180"
  const dec = trimmed.match(/^(\d+(?:\.\d+)?)(.*)$/);
  if (dec) {
    const val = parseFloat(dec[1]);
    if (Number.isFinite(val)) {
      return { value: val, rest: dec[2].trim() };
    }
  }
  return null;
}

function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return "0";
  if (Math.abs(val - Math.round(val)) < 0.005) return String(Math.round(val));
  if (Math.abs(val) >= 100) return String(Math.round(val * 10) / 10);
  return String(Math.round(val * 100) / 100);
}

function formatCulinaryFraction(val: number): string {
  if (val <= 0) return "0";
  const whole = Math.floor(val);
  const rem = val - whole;
  const fractions: [number, string][] = [
    [0, ""],
    [1 / 8, "1/8"],
    [1 / 4, "1/4"],
    [1 / 3, "1/3"],
    [3 / 8, "3/8"],
    [1 / 2, "1/2"],
    [5 / 8, "5/8"],
    [2 / 3, "2/3"],
    [3 / 4, "3/4"],
    [7 / 8, "7/8"],
    [1, "1"],
  ];

  let bestDiff = Infinity;
  let bestStr = "";
  for (const [fVal, fStr] of fractions) {
    const diff = Math.abs(rem - fVal);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestStr = fStr;
    }
  }

  if (bestDiff > 0.04) {
    return formatNumber(val);
  }
  if (bestStr === "1") {
    return String(whole + 1);
  }
  if (bestStr === "") {
    return String(whole);
  }
  return whole > 0 ? `${whole} ${bestStr}` : bestStr;
}

function formatAmountWithUnit(val: number, unit: UnitDef, useFraction: boolean): string {
  const numStr = useFraction && (unit.canonical === "cup" || unit.canonical === "tbsp" || unit.canonical === "tsp")
    ? formatCulinaryFraction(val)
    : formatNumber(val);
  const label = Math.abs(val - 1) < 0.01 ? unit.label : unit.plural;
  return `${numStr} ${label}`;
}

function parseQuantityUnitAndIngredient(phrase: string): {
  amount: number;
  unit: UnitDef;
  ingredient: IngredientDef | null;
} | null {
  const numParsed = parseNumberOrFraction(phrase);
  if (!numParsed) return null;

  const rest = numParsed.rest;
  if (!rest) return null;

  // Try matching multi-word units first ("fl oz", "fluid ounces")
  const tokens = rest.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    const twoWordUnit = lookupUnit(`${tokens[0]} ${tokens[1]}`);
    if (twoWordUnit) {
      const ingText = tokens.slice(2).join(" ").replace(/^of\s+/i, "");
      const ingredient = ingText ? lookupIngredient(ingText) : null;
      return { amount: numParsed.value, unit: twoWordUnit, ingredient };
    }
  }

  const oneWordUnit = lookupUnit(tokens[0]);
  if (oneWordUnit) {
    const ingText = tokens.slice(1).join(" ").replace(/^of\s+/i, "");
    const ingredient = ingText ? lookupIngredient(ingText) : null;
    return { amount: numParsed.value, unit: oneWordUnit, ingredient };
  }

  return null;
}

function buildScalingChartMarkdown(
  baseAmount: number,
  unit: UnitDef,
  convertedAmount?: number,
  convertedUnit?: UnitDef,
  ingredient?: IngredientDef | null
): string {
  const useFrac = unit.canonical === "cup" || unit.canonical === "tbsp" || unit.canonical === "tsp";
  const hasConv = convertedAmount !== undefined && convertedUnit !== undefined;
  const convFrac =
    hasConv &&
    (convertedUnit.canonical === "cup" ||
      convertedUnit.canonical === "tbsp" ||
      convertedUnit.canonical === "tsp");

  const header = hasConv
    ? `| Scale | Original | Converted${ingredient ? ` (${ingredient.name})` : ""} |`
    : "| Scale | Decimal | Kitchen Measure |";
  const sep = "| :---: | :---: | :---: |";

  const rows = SCALE_FACTORS.map((f) => {
    const scaledOrig = baseAmount * f;
    const scaleTag = f === 1 ? "**1x**" : `${f}x`;
    if (hasConv && convertedAmount !== undefined && convertedUnit !== undefined) {
      const scaledConv = convertedAmount * f;
      return `| ${scaleTag} | ${formatAmountWithUnit(scaledOrig, unit, useFrac)} | ${formatAmountWithUnit(scaledConv, convertedUnit, convFrac)} |`;
    }
    return `| ${scaleTag} | ${formatNumber(scaledOrig)} ${scaledOrig === 1 ? unit.label : unit.plural} | ${formatAmountWithUnit(scaledOrig, unit, useFrac)} |`;
  });

  return ["### Scaled Conversion Chart (0.5x – 3x)", "", header, sep, ...rows].join("\n");
}

function ovenHeatLabel(celsius: number): { label: string; gasMark: string } {
  if (celsius < 130) return { label: "Very Slow / Warm", gasMark: "Gas Mark 1/4–1/2" };
  if (celsius < 155) return { label: "Slow Oven", gasMark: "Gas Mark 1–2" };
  if (celsius < 175) return { label: "Moderately Slow", gasMark: "Gas Mark 3" };
  if (celsius < 195) return { label: "Moderate (Baking)", gasMark: "Gas Mark 4–5" };
  if (celsius < 215) return { label: "Moderately Hot", gasMark: "Gas Mark 6" };
  if (celsius < 235) return { label: "Hot Oven (Roasting)", gasMark: "Gas Mark 7–8" };
  return { label: "Very Hot / Broil", gasMark: "Gas Mark 9–10" };
}

function evaluateTemperature(query: string): ListItem | null {
  const match = query
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*°?\s*(f|fahrenheit|c|celsius)(?:\s+(?:to|in|->)\s*°?\s*(f|fahrenheit|c|celsius))?$/i);
  if (!match) return null;

  const val = parseFloat(match[1]);
  const fromC = match[2].toLowerCase().startsWith("c");
  const targetC = match[3] ? match[3].toLowerCase().startsWith("c") : !fromC;

  const celsius = fromC ? val : ((val - 32) * 5) / 9;
  const fahrenheit = fromC ? (val * 9) / 5 + 32 : val;
  const fanCelsius = celsius - 20;
  const heat = ovenHeatLabel(celsius);

  const primaryStr = targetC
    ? `${Math.round(celsius)}°C`
    : `${Math.round(fahrenheit)}°F`;
  const exactStr = targetC
    ? `${formatNumber(celsius)}°C`
    : `${formatNumber(fahrenheit)}°F`;
  const sourceStr = fromC ? `${formatNumber(val)}°C` : `${formatNumber(val)}°F`;

  return {
    id: "cook-temp",
    title: `${sourceStr} = ${primaryStr} (${heat.label})`,
    subtitle: `Exact: ${exactStr} · Convection/Fan: ${Math.round(fanCelsius)}°C · ${heat.gasMark}`,
    accessories: ["Oven Temp", primaryStr],
    detailMarkdown: [
      `# ${sourceStr} → ${primaryStr}`,
      "",
      `- **Fahrenheit:** \`${formatNumber(fahrenheit)}°F\` (rounded: **${Math.round(fahrenheit)}°F**)`,
      `- **Celsius:** \`${formatNumber(celsius)}°C\` (rounded: **${Math.round(celsius)}°C**)`,
      `- **Convection / Fan Oven:** ~**${Math.round(fanCelsius)}°C** / **${Math.round(fahrenheit - 25)}°F**`,
      `- **Oven Level:** ${heat.label} (${heat.gasMark})`,
      "",
      "### Common Oven Benchmarks",
      "",
      "| °F | °C | Fan °C | Use |",
      "| :---: | :---: | :---: | :--- |",
      "| 325°F | 165°C | 145°C | Slow roasting, cheesecakes |",
      "| 350°F | 175°C | 155°C | Cakes, cookies, muffins |",
      "| 375°F | 190°C | 170°C | Pies, casseroles, quick breads |",
      "| 400°F | 205°C | 185°C | Roasted veggies, pastries |",
      "| 425°F | 220°C | 200°C | Crisp roasting, sourdough |",
      "| 450°F | 230°C | 210°C | Pizza, artisan bread |",
    ].join("\n"),
    actions: [
      {
        title: `Copy ${primaryStr}`,
        shortcut: "↵",
        onAction: { type: "copy", text: primaryStr },
      },
      {
        title: "Copy Full Temp Conversion",
        shortcut: "Ctrl+C",
        onAction: {
          type: "copy",
          text: `${sourceStr} = ${exactStr} (Fan: ${Math.round(fanCelsius)}°C, ${heat.gasMark})`,
        },
      },
    ],
  };
}

function evaluateScaling(query: string): ListItem | null {
  const match = query.trim().match(/^(.+?)\s*(\*|x|×|\/)\s*(\d+(?:\.\d+)?|\d+\/\d+)$/i);
  if (!match) return null;

  const left = parseQuantityUnitAndIngredient(match[1]);
  const factorParsed = parseNumberOrFraction(match[3]);
  if (!left || !factorParsed || factorParsed.value <= 0) return null;

  const isDiv = match[2] === "/";
  const multiplier = isDiv ? 1 / factorParsed.value : factorParsed.value;
  const result = left.amount * multiplier;

  const useFrac =
    left.unit.canonical === "cup" ||
    left.unit.canonical === "tbsp" ||
    left.unit.canonical === "tsp";
  const resultFormatted = formatAmountWithUnit(result, left.unit, useFrac);
  const decimalFormatted = `${formatNumber(result)} ${result === 1 ? left.unit.label : left.unit.plural}`;
  const ingSuffix = left.ingredient ? ` ${left.ingredient.name}` : "";

  let extraLine = "";
  if (left.unit.kind === "volume") {
    const mlVal = result * left.unit.toBase;
    extraLine = `- **Metric Equivalent:** \`${formatNumber(mlVal)} ml\``;
    if (left.ingredient) {
      const grams = (mlVal / ML_PER_CUP) * left.ingredient.gramsPerCup;
      extraLine += `\n- **Weight (${left.ingredient.name}):** \`${formatNumber(grams)} g\``;
    }
  } else if (left.unit.kind === "weight") {
    const grams = result * left.unit.toBase;
    extraLine = `- **Metric / Imperial:** \`${formatNumber(grams)} g\` · \`${formatNumber(grams / 28.3495)} oz\``;
    if (left.ingredient) {
      const cups = grams / left.ingredient.gramsPerCup;
      extraLine += `\n- **Volume (${left.ingredient.name}):** \`${formatCulinaryFraction(cups)} cups\``;
    }
  }

  return {
    id: "cook-scale",
    title: `${resultFormatted}${ingSuffix}`,
    subtitle: `${formatNumber(left.amount)} ${left.unit.plural} ${isDiv ? "÷" : "×"} ${formatNumber(factorParsed.value)} = ${decimalFormatted}`,
    accessories: [`${formatNumber(multiplier)}x`, left.unit.label],
    detailMarkdown: [
      `# ${resultFormatted}${ingSuffix}`,
      "",
      `- **Calculation:** ${formatNumber(left.amount)} ${left.unit.plural} ${isDiv ? "÷" : "×"} ${formatNumber(factorParsed.value)} = **${decimalFormatted}**`,
      ...(extraLine ? [extraLine] : []),
      "",
      buildScalingChartMarkdown(left.amount, left.unit, undefined, undefined, left.ingredient),
    ].join("\n"),
    actions: [
      {
        title: `Copy "${resultFormatted}${ingSuffix}"`,
        shortcut: "↵",
        onAction: { type: "copy", text: `${resultFormatted}${ingSuffix}` },
      },
      {
        title: `Copy Decimal (${decimalFormatted})`,
        shortcut: "Ctrl+C",
        onAction: { type: "copy", text: decimalFormatted },
      },
    ],
  };
}

function evaluateConversion(query: string): ListItem | null {
  const match = query.trim().match(/^(.+?)\s+(?:to|in|->|=)\s+(.+)$/i);
  if (!match) return null;

  const left = parseQuantityUnitAndIngredient(match[1]);
  if (!left) return null;

  const targetTokens = match[2].trim().split(/\s+/).filter(Boolean);
  let targetUnit: UnitDef | null = null;
  let targetIngText = "";

  if (targetTokens.length >= 2) {
    targetUnit = lookupUnit(`${targetTokens[0]} ${targetTokens[1]}`);
    if (targetUnit) {
      targetIngText = targetTokens.slice(2).join(" ");
    }
  }
  if (!targetUnit && targetTokens.length >= 1) {
    targetUnit = lookupUnit(targetTokens[0]);
    if (targetUnit) {
      targetIngText = targetTokens.slice(1).join(" ");
    }
  }
  if (!targetUnit) return null;

  const ingredient = left.ingredient || (targetIngText ? lookupIngredient(targetIngText) : null);

  let convertedValue: number;
  let noteLine = "";

  if (left.unit.kind === targetUnit.kind) {
    const baseVal = left.amount * left.unit.toBase;
    convertedValue = baseVal / targetUnit.toBase;
    noteLine = `Direct ${left.unit.kind} conversion.`;
  } else {
    // Cross-domain weight <-> volume requires ingredient density (defaults to water if none specified)
    const activeIng: IngredientDef = ingredient || {
      key: "water",
      name: "Water (default density)",
      gramsPerCup: 236.6,
      aliases: ["water"],
    };

    if (left.unit.kind === "weight" && targetUnit.kind === "volume") {
      const grams = left.amount * left.unit.toBase;
      const cups = grams / activeIng.gramsPerCup;
      const ml = cups * ML_PER_CUP;
      convertedValue = ml / targetUnit.toBase;
      noteLine = `Using **${activeIng.name}** density (${activeIng.gramsPerCup} g / US cup).`;
    } else {
      const ml = left.amount * left.unit.toBase;
      const cups = ml / ML_PER_CUP;
      const grams = cups * activeIng.gramsPerCup;
      convertedValue = grams / targetUnit.toBase;
      noteLine = `Using **${activeIng.name}** density (${activeIng.gramsPerCup} g / US cup).`;
    }
  }

  const targetUseFrac =
    targetUnit.canonical === "cup" ||
    targetUnit.canonical === "tbsp" ||
    targetUnit.canonical === "tsp";
  const resultFormatted = formatAmountWithUnit(convertedValue, targetUnit, targetUseFrac);
  const exactFormatted = `${formatNumber(convertedValue)} ${Math.abs(convertedValue - 1) < 0.01 ? targetUnit.label : targetUnit.plural}`;
  const sourceFormatted = `${formatNumber(left.amount)} ${left.unit.plural}${ingredient ? ` ${ingredient.name}` : ""}`;

  return {
    id: "cook-convert",
    title: `${resultFormatted}  (${exactFormatted})`,
    subtitle: `${sourceFormatted} → ${exactFormatted}`,
    accessories: [targetUnit.label, ingredient ? ingredient.key : left.unit.kind],
    detailMarkdown: [
      `# ${sourceFormatted} = ${resultFormatted}`,
      "",
      `- **Exact Value:** \`${exactFormatted}\``,
      `- **Kitchen Measure:** **${resultFormatted}**`,
      `- **Basis:** ${noteLine}`,
      "",
      buildScalingChartMarkdown(
        left.amount,
        left.unit,
        convertedValue,
        targetUnit,
        ingredient
      ),
    ].join("\n"),
    actions: [
      {
        title: `Copy "${resultFormatted}"`,
        shortcut: "↵",
        onAction: { type: "copy", text: resultFormatted },
      },
      {
        title: `Copy Exact (${exactFormatted})`,
        shortcut: "Ctrl+C",
        onAction: { type: "copy", text: exactFormatted },
      },
      {
        title: "Copy Full Conversion Line",
        shortcut: "Ctrl+Shift+C",
        onAction: {
          type: "copy",
          text: `${sourceFormatted} = ${resultFormatted} (${exactFormatted})`,
        },
      },
    ],
  };
}

function evaluateStandaloneMeasure(query: string): ListItem | null {
  const parsed = parseQuantityUnitAndIngredient(query);
  if (!parsed) return null;

  const { amount, unit, ingredient } = parsed;
  const rows: string[] = [];

  if (unit.kind === "volume") {
    const ml = amount * unit.toBase;
    const cups = ml / ML_PER_CUP;
    const tbsp = ml / 14.7868;
    const tsp = ml / 4.92892;
    rows.push(`- **Milliliters:** \`${formatNumber(ml)} ml\``);
    rows.push(`- **Cups:** \`${formatCulinaryFraction(cups)} cups\` (${formatNumber(cups)})`);
    rows.push(`- **Tablespoons:** \`${formatCulinaryFraction(tbsp)} tbsp\``);
    rows.push(`- **Teaspoons:** \`${formatCulinaryFraction(tsp)} tsp\``);
    if (ingredient) {
      const g = cups * ingredient.gramsPerCup;
      rows.push(`- **Weight (${ingredient.name}):** **${formatNumber(g)} g** (${formatNumber(g / 28.3495)} oz)`);
    }
  } else {
    const g = amount * unit.toBase;
    rows.push(`- **Grams:** \`${formatNumber(g)} g\``);
    rows.push(`- **Ounces:** \`${formatNumber(g / 28.3495)} oz\``);
    rows.push(`- **Pounds:** \`${formatNumber(g / 453.592)} lb\``);
    if (ingredient) {
      const cups = g / ingredient.gramsPerCup;
      const tbsp = cups * 16;
      rows.push(`- **Volume (${ingredient.name}):** **${formatCulinaryFraction(cups)} cups** (${formatNumber(tbsp)} tbsp)`);
    }
  }

  const label = `${formatNumber(amount)} ${unit.plural}${ingredient ? ` ${ingredient.name}` : ""}`;
  return {
    id: "cook-inspect",
    title: `Quick Equivalents: ${label}`,
    subtitle: "View scaled 0.5x–3x chart and metric/US equivalents",
    accessories: [unit.label],
    detailMarkdown: [
      `# ${label}`,
      "",
      ...rows,
      "",
      buildScalingChartMarkdown(amount, unit, undefined, undefined, ingredient),
    ].join("\n"),
    actions: [
      {
        title: "Copy Equivalents Summary",
        shortcut: "↵",
        onAction: { type: "copy", text: [label, ...rows.map((r) => r.replace(/\*\*|`/g, ""))].join("\n") },
      },
    ],
  };
}

function buildReferenceItems(): ListItem[] {
  const densityRows = INGREDIENTS.slice(0, 12).map(
    (ing) => `| ${ing.name} | ${ing.gramsPerCup} g | ${formatNumber(ing.gramsPerCup / 16)} g |`
  );

  return [
    {
      id: "ref-examples",
      title: "Recipe Converter & Scaler Examples",
      subtitle: "Try: '2.5 cups * 1.5', '180g flour to cups', '200g butter to tbsp', '375F to C'",
      accessories: ["Guide"],
      detailMarkdown: [
        "# Kitchen Scaler Syntax",
        "",
        "- **Scale a recipe:** `cook 2.5 cups * 1.5` or `cook 3/4 tsp * 2`",
        "- **Volume conversions:** `cook 3 tbsp to ml`, `cook 500 ml to cups`",
        "- **Oven temperatures:** `cook 375F to C`, `cook 200C to F`",
        "- **Ingredient weight ↔ volume:**",
        "  - `cook 180g flour to cups`",
        "  - `cook 200g butter to tbsp`",
        "  - `cook 1 cup sugar to g`",
        "  - `cook 2 tbsp honey to g`",
        "",
        "Every result automatically includes a **0.5x, 1x, 1.5x, 2x, 3x** scaling table!",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example Query",
          shortcut: "↵",
          onAction: { type: "copy", text: "cook 180g flour to cups" },
        },
      ],
    },
    {
      id: "ref-density",
      title: "Ingredient Weight Reference (1 US Cup)",
      subtitle: "Flour 120g · Sugar 200g · Brown Sugar 220g · Butter 227g · Oats 90g · Honey 340g",
      accessories: ["Density"],
      detailMarkdown: [
        "# Ingredient Density Table",
        "",
        "| Ingredient | 1 US Cup | 1 Tbsp |",
        "| :--- | :---: | :---: |",
        ...densityRows,
      ].join("\n"),
      actions: [
        {
          title: "Copy Density Table",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: INGREDIENTS.slice(0, 12)
              .map((i) => `${i.name}: ${i.gramsPerCup}g/cup`)
              .join("\n"),
          },
        },
      ],
    },
    {
      id: "ref-volume-cheat",
      title: "Kitchen Volume Cheat Sheet",
      subtitle: "1 tbsp = 3 tsp = 15 ml · 1 cup = 16 tbsp = 237 ml · 1 stick butter = 113g = 8 tbsp",
      accessories: ["Cheat Sheet"],
      detailMarkdown: [
        "# Essential Kitchen Equivalents",
        "",
        "| Measure | Equivalent | Metric |",
        "| :--- | :--- | :---: |",
        "| 1 tsp | 1/3 tbsp | 4.9 ml |",
        "| 1 tbsp | 3 tsp | 14.8 ml |",
        "| 1/4 cup | 4 tbsp | 59 ml |",
        "| 1/3 cup | 5 tbsp + 1 tsp | 79 ml |",
        "| 1/2 cup | 8 tbsp | 118 ml |",
        "| 1 cup | 16 tbsp / 8 fl oz | 237 ml |",
        "| 1 stick butter | 1/2 cup / 8 tbsp | 113.5 g |",
      ].join("\n"),
      actions: [
        {
          title: "Copy Volume Cheat Sheet",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: "1 tbsp = 3 tsp = 15 ml | 1/4 cup = 4 tbsp = 59 ml | 1/2 cup = 8 tbsp = 118 ml | 1 cup = 16 tbsp = 237 ml | 1 stick butter = 113.5 g = 8 tbsp",
          },
        },
      ],
    },
  ];
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    const tempItem = evaluateTemperature(trimmed);
    if (tempItem) items.push(tempItem);

    const scaleItem = evaluateScaling(trimmed);
    if (scaleItem) items.push(scaleItem);

    const convItem = evaluateConversion(trimmed);
    if (convItem) items.push(convItem);

    if (items.length === 0) {
      const standalone = evaluateStandaloneMeasure(trimmed);
      if (standalone) items.push(standalone);
    }

    // If user typed an ingredient name, show its density card
    if (items.length === 0) {
      const lower = trimmed.toLowerCase();
      const matchedIngs = INGREDIENTS.filter(
        (ing) =>
          ing.name.toLowerCase().includes(lower) ||
          ing.aliases.some((a) => a.includes(lower))
      );
      for (const ing of matchedIngs) {
        items.push({
          id: `ing-${ing.key}`,
          title: `${ing.name}: ${ing.gramsPerCup} g / cup`,
          subtitle: `1 tbsp ≈ ${formatNumber(ing.gramsPerCup / 16)} g · 1/2 cup = ${formatNumber(ing.gramsPerCup / 2)} g`,
          accessories: [`${ing.gramsPerCup} g/cup`],
          detailMarkdown: [
            `# ${ing.name}`,
            "",
            "| Volume | Grams | Ounces |",
            "| :--- | :---: | :---: |",
            `| 1 tbsp | ${formatNumber(ing.gramsPerCup / 16)} g | ${formatNumber(ing.gramsPerCup / 16 / 28.3495)} oz |`,
            `| 1/4 cup | ${formatNumber(ing.gramsPerCup / 4)} g | ${formatNumber(ing.gramsPerCup / 4 / 28.3495)} oz |`,
            `| 1/3 cup | ${formatNumber(ing.gramsPerCup / 3)} g | ${formatNumber(ing.gramsPerCup / 3 / 28.3495)} oz |`,
            `| 1/2 cup | ${formatNumber(ing.gramsPerCup / 2)} g | ${formatNumber(ing.gramsPerCup / 2 / 28.3495)} oz |`,
            `| 1 cup | ${ing.gramsPerCup} g | ${formatNumber(ing.gramsPerCup / 28.3495)} oz |`,
          ].join("\n"),
          actions: [
            {
              title: "Copy Ingredient Weight",
              shortcut: "↵",
              onAction: {
                type: "copy",
                text: `${ing.name}: 1 cup = ${ing.gramsPerCup} g, 1 tbsp = ${formatNumber(ing.gramsPerCup / 16)} g`,
              },
            },
          ],
        });
      }
    }
  }

  if (items.length === 0) {
    items.push(...buildReferenceItems());
  }

  return {
    type: "list",
    placeholder: "e.g. '2.5 cups * 1.5', '3 tbsp to ml', '375F to C', '180g flour to cups'",
    items,
  };
}
