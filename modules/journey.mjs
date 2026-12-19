/**
 * Evaluate an offline, user-recorded customer journey. No browser, files, or network.
 * JSON contract: {schemaVersion:1,
 *   responsive?: [{viewportWidth:number,contentWidth:number}],
 *   keyboard?: {completed?:boolean,focusVisible?:boolean},
 *   flow?: {expectedSteps?:string[],completedSteps?:string[]},
 *   locale?: {expectedPath?:string,actualPath?:string,expectedLanguage?:string,
 *             language?:string,direction?:'ltr'|'rtl'}}
 * Omissions mean "not checked"; a supplied empty completedSteps array is an
 * observed attempt that completed no steps. Record widths in CSS pixels.
 * Route paths are local pathnames (no host/query/hash). Use expectedPath to state
 * the intended translated equivalent; it need not match the source pathname.
 */

const MAX_ROWS = 1000;

function object(value, name) {
  if (typeof value !== "object" || value === null || Array.isArray(value) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(value))) {
    throw new TypeError(name + " must be a JSON object");
  }
  return value;
}

function optionalObject(parent, key) {
  return Object.hasOwn(parent, key) ? object(parent[key], key) : {};
}

function optional(parent, key, validate) {
  if (!Object.hasOwn(parent, key)) return undefined;
  return validate(parent[key]);
}

function array(value, name) {
  if (!Array.isArray(value) || value.length > MAX_ROWS) {
    throw new TypeError(name + " must be an array of at most " + MAX_ROWS + " entries");
  }
  return Array.from(value);
}

function steps(parent, key) {
  return optional(parent, key, value => array(value, "flow." + key).map((step, i) => {
    if (typeof step !== "string" || step.trim() === "" || step.length > 128) {
      throw new TypeError("flow." + key + "[" + i + "] must be a nonempty label of at most 128 characters");
    }
    return step.trim();
  }));
}

function boolean(parent, key) {
  return optional(parent, key, value => {
    if (typeof value !== "boolean") throw new TypeError("keyboard." + key + " must be boolean");
    return value;
  });
}

function pathname(parent, key) {
  return optional(parent, key, value => {
    if (typeof value !== "string" || value.length > 2048 ||
        !/^\/(?!\/)[^?#\\\s]*$/u.test(value)) {
      throw new TypeError("locale." + key + " must be a local pathname without query or fragment");
    }
    return value.replace(/\/+$/u, "") || "/";
  });
}

function language(parent, key) {
  return optional(parent, key, value => {
    if (typeof value !== "string" || value.length > 64 ||
        !/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/iu.test(value)) {
      throw new TypeError("locale." + key + " must be a language tag, for example ar or ar-EG");
    }
    return value.toLowerCase();
  });
}

function positiveWidth(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new TypeError(name + " must be a positive finite number in CSS pixels");
  }
  return value;
}

function check(id, title, observed, severity, summary, resolution, verify) {
  return { id, title, status: observed === undefined ? "not_checked" : observed ? "pass" : "fail", severity, summary, resolution, verify };
}

/** @returns {{schemaVersion:1,checks:Array<object>}} */
export function evaluateJourney(snapshots) {
  object(snapshots, "journey");
  if (snapshots.schemaVersion !== 1) throw new TypeError("journey.schemaVersion must be 1");

  const viewports = optional(snapshots, "responsive", value => array(value, "responsive").map((row, i) => {
    const prefix = "responsive[" + i + "]";
    object(row, prefix);
    return {
      viewportWidth: positiveWidth(row.viewportWidth, prefix + ".viewportWidth"),
      contentWidth: positiveWidth(row.contentWidth, prefix + ".contentWidth"),
    };
  })) ?? [];
  const overflowing = viewports.filter(({ viewportWidth, contentWidth }) => contentWidth - viewportWidth > 1).length;
  const mobile = viewports.filter(({ viewportWidth }) => viewportWidth <= 600).length;
  const fits = overflowing > 0 ? false : mobile > 0 ? true : undefined;

  const keyboard = optionalObject(snapshots, "keyboard");
  const keyboardDone = boolean(keyboard, "completed");
  const focusVisible = boolean(keyboard, "focusVisible");

  const flow = optionalObject(snapshots, "flow");
  const expect = steps(flow, "expectedSteps");
  const done = steps(flow, "completedSteps");
  let reached = 0;
  if (expect && done) {
    // An ordered subsequence permits additional legitimate steps and preserves
    // the ordering of required outcomes, including repeated required steps.
    for (const step of done) {
      if (reached < expect.length && step === expect[reached]) reached++;
    }
  }
  const flowResult = expect?.length && done !== undefined ? reached === expect.length : undefined;

  const locale = optionalObject(snapshots, "locale");
  const expectedPath = pathname(locale, "expectedPath");
  const actualPath = pathname(locale, "actualPath");
  const expectedLanguage = language(locale, "expectedLanguage");
  const actualLanguage = language(locale, "language");
  const dir = optional(locale, "direction", value => {
    if (value !== "rtl" && value !== "ltr") throw new TypeError("locale.direction must be rtl or ltr");
    return value;
  });
  const matchedPath = expectedPath === undefined || actualPath === undefined ? undefined : expectedPath === actualPath;
  const arabic = tag => tag === "ar" || tag?.startsWith("ar-");
  // Asking for Arabic while observing a different language is a known failure.
  // Arabic with absent direction, an unobserved expected Arabic page, or a
  // non-Arabic test by itself cannot establish Arabic RTL behavior.
  const requiresArabic = arabic(expectedLanguage) || (!expectedLanguage && arabic(actualLanguage));
  const rtl = !requiresArabic || actualLanguage === undefined ? undefined
    : !arabic(actualLanguage) ? false
    : dir === undefined ? undefined : dir === "rtl";

  return {
    schemaVersion: 1,
    checks: [
      check("journey.responsive_overflow", "Fit a small viewport without page overflow", fits, "medium",
        fits === undefined ? "No small-viewport measurement was recorded."
          : fits ? "No page-level horizontal overflow in the recorded widths, including a small viewport."
            : overflowing + " recorded viewport(s) had more than 1 CSS pixel of page-level overflow.",
        "Find the element wider than the page and let it wrap or shrink without hiding controls.",
        "Measure the viewport and full page at a small phone width and at desktop width."),
      check("journey.keyboard_completion", "Complete the journey with a keyboard", keyboardDone, "high",
        keyboardDone === undefined ? "Keyboard-only completion was not recorded."
          : keyboardDone ? "The recorded journey completed without a pointer." : "The recorded journey could not be completed using only a keyboard.",
        "Make each needed action keyboard-operable and check for focus traps.",
        "Use Tab, Shift+Tab, Enter and Space through the same starting and ending points without a pointer."),
      check("journey.focus_visibility", "Show a visible keyboard focus indicator", focusVisible, "high",
        focusVisible === undefined ? "Focus visibility was not recorded."
          : focusVisible ? "The observer recorded visible focus along the tested journey." : "Focus was not visible at one or more tested stops.",
        "Add a distinct focus indicator and prevent it from being obscured.",
        "Tab through the tested journey and confirm the active control is always apparent."),
      check("journey.key_flow", "Reach the required customer outcomes in order", flowResult, "high",
        flowResult === undefined ? "A required sequence or the observed attempt was not recorded."
          : flowResult ? "All required outcomes were recorded in order." : reached + " of " + expect.length + " required outcomes were reached in order.",
        "Review the first missing outcome and make the preceding action and feedback clearer.",
        "Record the ordered outcome IDs from a local or test-data run. Do not use real customer data."),
      check("journey.locale_equivalent_path", "Keep the equivalent page when changing language", matchedPath, "medium",
        matchedPath === undefined ? "The expected or observed translated pathname was not recorded."
          : matchedPath ? "The observed translated path matched the expected equivalent."
            : "The language change did not reach the expected equivalent path.",
        "Point the language switch at the translated equivalent, not the language home page.",
        "Start on a deep page, change language, and record the expected and observed pathnames without query strings."),
      check("journey.arabic_rtl", "Render the Arabic page right to left", rtl, "medium",
        rtl === undefined ? "An Arabic page with an observed language and direction was not recorded."
          : rtl ? "The observed document has an Arabic language tag and right-to-left direction."
            : "The expected Arabic document did not have both an Arabic language tag and right-to-left direction.",
        "Set the document language to Arabic and direction to RTL; use logical spacing properties.",
        "Record html lang and dir on the Arabic page. Then inspect visual alignment at mobile width."),
    ],
  };
}
