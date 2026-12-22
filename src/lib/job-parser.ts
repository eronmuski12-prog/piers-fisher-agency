import { generateJobSlug } from "../data/jobs";
import type {
  Job,
  JobAdditionalSection,
  JobFieldStatus,
  JobIndustry,
  JobParseWarning,
  JobRegion,
  JobType,
  ParsedJob,
} from "../types";

type SectionKey =
  | "companyOverview"
  | "roleOverview"
  | "responsibilities"
  | "requiredCombined"
  | "requiredExperience"
  | "requiredQualifications"
  | "preferredQualifications"
  | "competenciesExpected"
  | "benefits"
  | "unknown";

const QUALIFICATION_KEYWORDS =
  /\b(bachelor'?s?|master'?s?|ph\.?d\.?|m\.?d\.?|mba|j\.?d\.?|degree|diploma|certification|certified|certificate|license|licensed|cpa|cfa|acca|asq|pmp|cissp|education|bar admission|chartered)\b/i;

const INTERNATIONAL_TOKENS = [
  "europe",
  "finland",
  "helsinki",
  "london",
  "united kingdom",
  "uk",
  "england",
  "scotland",
  "ireland",
  "dublin",
  "germany",
  "berlin",
  "munich",
  "frankfurt",
  "france",
  "paris",
  "switzerland",
  "zurich",
  "geneva",
  "basel",
  "netherlands",
  "amsterdam",
  "sweden",
  "stockholm",
  "denmark",
  "copenhagen",
  "norway",
  "oslo",
  "spain",
  "madrid",
  "barcelona",
  "italy",
  "milan",
  "belgium",
  "brussels",
  "austria",
  "vienna",
  "poland",
  "warsaw",
  "portugal",
  "lisbon",
  "singapore",
  "japan",
  "tokyo",
  "apac",
  "emea",
  "australia",
  "sydney",
  "melbourne",
  "canada",
  "toronto",
  "vancouver",
  "montreal",
  "india",
  "hong kong",
  "dubai",
  "uae",
  "israel",
  "tel aviv",
];

const INDUSTRY_RULES: ReadonlyArray<{
  industry: JobIndustry;
  imageKey: string;
  pattern: RegExp;
}> = [
  {
    industry: "Biotech and Biopharma",
    imageKey: "biotechLab",
    pattern: /\b(biopharma|forbion|ind-enabling|biologic medicines?|immunology|translational strategy|preclinical|therapeutics?)\b/i,
  },
  {
    industry: "Life Sciences and Biotech",
    imageKey: "biotechLab",
    pattern: /\b(life sciences?|biotech|oncology|immunotherap|tumor|tumour|clinical feasibility|diagnostics|assay|university spinout)\b/i,
  },
  {
    industry: "Healthcare & Life Sciences",
    imageKey: "office",
    pattern: /\b(healthcare|hospital|clinical operations|medical device|patient care|fda|gmp|21 cfr|biologics|pharma)\b/i,
  },
  {
    industry: "Legal & Compliance",
    imageKey: "skyline",
    pattern: /\b(general counsel|legal|compliance|regulatory|attorney|sec|investment advisers act|aml|kyc|risk officer|privacy officer)\b/i,
  },
  {
    industry: "Private Equity",
    imageKey: "boardroom",
    pattern: /\b(private equity|venture capital|portfolio company|operating partner|direct lending|buyout|carried interest|lp relations)\b/i,
  },
  {
    industry: "Financial Services",
    imageKey: "boardroom",
    pattern: /\b(financial services|banking|specialty finance|treasury|cfo|controller|accounting|fp&a|credit|asset management|capital markets|fintech)\b/i,
  },
  {
    industry: "Architecture & Engineering",
    imageKey: "conference",
    pattern: /\b(structural engineer|architect|civil engineer|mechanical engineer|aerospace|defense|manufacturing|as9100|iso 9001|utility|energy grid|construction)\b/i,
  },
  {
    industry: "Consumer & Retail",
    imageKey: "coworking",
    pattern: /\b(consumer|retail|e-?commerce|cpg|merchandising|hospitality|apparel|brand marketing|home goods|supply chain)\b/i,
  },
  {
    industry: "Technology",
    imageKey: "coworking",
    pattern: /\b(software|engineering|platform|integrations|saas|cloud|api|data|infrastructure|product manager|cto|devops|security|ai|machine learning|micro-?business|payments|developer)\b/i,
  },
];

const INTERNAL_CANDIDATE_PATTERNS: readonly RegExp[] = [
  /^[Ff]or\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s*,/,
  /\b[Ff]or\s+[A-Z][a-z]+,\s+(?:this|she|he|they|her|his|their|you|we|the role|it|given|who|with|based)\b/,
  /\bour client wants\b/i,
  /\bnote to recruiter\b/i,
  /\brecruiter note\s*:/i,
  /\binternal(?:\s+note)?\s*:/i,
  /\bconfidential note\s*:/i,
  /\bthis candidate\b/i,
  /\byour profile\b/i,
  /\b\[[^\]]*(?:TODO|TBD|insert|replace|name|note|internal|client|candidate|check|confirm|placeholder)[^\]]*\]/i,
];

function normalizeRawText(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripMarkdownDecorators(line: string): string {
  return line
    .trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/^\*{1,2}([^*]+)\*{1,2}$/, "$1")
    .replace(/^_{1,2}([^_]+)_{1,2}$/, "$1")
    .trim();
}

function cleanBulletPrefix(line: string): { isBullet: boolean; text: string } {
  const trimmed = line.trim();
  const match = trimmed.match(/^(?:[•\-–—*·▪▸○●◦]\s+|\d{1,2}[.)]\s+)(.+)$/);
  if (match) {
    return { isBullet: true, text: match[1].trim() };
  }
  return { isBullet: false, text: trimmed };
}

function splitFirstLineHeader(line: string): { title: string; company: string } {
  const cleaned = stripMarkdownDecorators(
    line.trim().replace(/^\d{1,2}[.)]\s+/, ""),
  );

  // Split on the LAST matching separator so hyphenated titles stay intact.
  const separators = [
    /\s+—\s+/,
    /\s+–\s+/,
    /—/,
    /–/,
    /\s+-\s+/,
    /\s+\|\s+/,
    /\s+at\s+/i,
    /\s+@\s+/,
  ];

  let bestIndex = -1;
  let bestSepLen = 0;

  for (const sep of separators) {
    const flags = sep.flags.includes("g") ? sep.flags : `${sep.flags}g`;
    const re = new RegExp(sep.source, flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(cleaned)) !== null) {
      if (m.index > 0 && m.index + m[0].length < cleaned.length) {
        bestIndex = m.index;
        bestSepLen = m[0].length;
      }
    }
    if (bestIndex !== -1) {
      break;
    }
  }

  if (bestIndex === -1) {
    return { title: cleaned, company: "" };
  }

  const title = cleaned.slice(0, bestIndex).trim().replace(/^["']|["']$/g, "");
  const company = cleaned.slice(bestIndex + bestSepLen).trim().replace(/^["']|["']$/g, "");
  return { title, company };
}

function parseMetadataLine(
  rawLine: string,
): { key: string; value: string } | null {
  const cleaned = stripMarkdownDecorators(rawLine)
    .replace(/^\*{1,2}([^*:]+?)\*{1,2}\s*:/, "$1:")
    .replace(/^\*{1,2}([^*:]+?):\*{1,2}\s*/, "$1: ");
  const match = cleaned.match(
    /^(location|based in|city|headquarters|employment\s*type|job\s*type|role\s*type|contract\s*type|type|salary\s*range|salary|compensation|base\s*salary|pay|ote|work\s*mode|work\s*arrangement|arrangement|remote\s*policy|industry|sector|company|employer|organization|organisation|deadline|application\s*deadline|apply\s*by|closing\s*date|experience\s*level|seniority)\s*:\s*(.+)$/i,
  );
  if (!match) {
    return null;
  }
  return {
    key: match[1].toLowerCase().replace(/\s+/g, " "),
    value: match[2].trim(),
  };
}

function parseSalary(
  raw: string,
): {
  min: number;
  max: number;
  currency: string;
  unit: "year" | "hour";
  display: string;
  note: string;
  warnings: JobParseWarning[];
} {
  const warnings: JobParseWarning[] = [];
  const text = raw.trim();
  if (!text) {
    return { min: 0, max: 0, currency: "USD", unit: "year", display: "", note: "", warnings };
  }

  // Detect currency
  let currency = "USD";
  if (/€|\bEUR\b/i.test(text)) currency = "EUR";
  else if (/£|\bGBP\b/i.test(text)) currency = "GBP";
  else if (/\bCAD\b|C\$/i.test(text)) currency = "CAD";
  else if (/\bAUD\b|A\$/i.test(text)) currency = "AUD";
  else if (/\bCHF\b/i.test(text)) currency = "CHF";
  else if (/\$|\bUSD\b/i.test(text)) currency = "USD";

  const sym =
    currency === "EUR"
      ? "€"
      : currency === "GBP"
        ? "£"
        : currency === "CAD"
          ? "C$"
          : currency === "AUD"
            ? "A$"
            : currency === "CHF"
              ? "CHF "
              : "$";

  const isHourly = /\/\s*(?:hr|hour)\b|\bper\s+hour\b|\bhourly\b/i.test(text);
  const unit: "year" | "hour" = isHourly ? "hour" : "year";

  // Extract trailing compensation note (e.g., "base + eligible incentive compensation")
  let numericPart = text;
  let note = "";

  const noteMatch = text.match(
    /(?:\s+[-–—,;]\s*|\s+)(base\s*\+.*|plus\s+.*|including\s+.*|with\s+(?:bonus|equity|commission|incentive|benefits).*|\bote\b.*|doe\b.*|negotiable\b.*|commensurate.*|w-?2\b.*|corp-?to-?corp.*)/i,
  );
  if (noteMatch && noteMatch.index !== undefined) {
    numericPart = text.slice(0, noteMatch.index).trim();
    note = noteMatch[1].trim().replace(/^[,;–—-]\s*/, "");
  } else {
    const parenNote = text.match(/\(([^)]*(?:bonus|equity|incentive|base|commission|ote|total|usd|approx|plus|variable|stock)[^)]*)\)\s*$/i);
    if (parenNote && parenNote.index !== undefined) {
      numericPart = text.slice(0, parenNote.index).trim();
      note = parenNote[1].trim();
    }
  }

  // Extract up to two numeric values (supporting 235,200, 235.2k, 235k, 1.2m)
  const numRegex = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([kKmM])?/g;
  const parsedNums: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = numRegex.exec(numericPart)) !== null) {
    const rawNum = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(rawNum)) continue;
    const suffix = (m[2] ?? "").toLowerCase();
    const scaled =
      suffix === "k"
        ? rawNum * 1000
        : suffix === "m"
          ? rawNum * 1_000_000
          : rawNum;
    parsedNums.push(Math.round(scaled));
  }

  // If the first number was e.g. "235" and second was "279k", scale the first too.
  if (parsedNums.length === 2 && parsedNums[0] < 1000 && parsedNums[1] >= 10000 && !isHourly) {
    if (parsedNums[0] >= 20 && parsedNums[0] < 1000) {
      parsedNums[0] *= 1000;
    }
  }

  let min = parsedNums[0] ?? 0;
  let max = parsedNums[1] ?? min;

  if (parsedNums.length >= 2 && max < min) {
    warnings.push({
      code: "salary_inverted",
      field: "salary",
      message: `Salary max (${max.toLocaleString("en-US")}) is lower than min (${min.toLocaleString("en-US")}). Please verify the range.`,
    });
    const tmp = min;
    min = max;
    max = tmp;
  }

  if (min > 0 && !isHourly && max < 10000) {
    warnings.push({
      code: "salary_period_unclear",
      field: "salary",
      message: "This salary looks like a monthly or hourly figure rather than an annual salary. Please check the unit.",
    });
  } else if (min > 0 && isHourly && max > 2000) {
    warnings.push({
      code: "salary_period_unclear",
      field: "salary",
      message: "This hourly rate looks unusually high. Please verify whether it is annual or hourly.",
    });
  }

  // Check if there is still trailing text after the numbers that isn't unit/currency
  if (parsedNums.length > 0 && !note) {
    const tail = numericPart
      .replace(/(?:\b(?:USD|EUR|GBP|CAD|AUD|CHF|approx\.?|per\s+year|annually|annual|per\s+hour|hourly|yr|year|hr|hour|to)\b|[€£$,.\s–—\-/])/gi, "")
      .replace(/\d+[kKmM]?/g, "")
      .trim();
    if (tail.length > 2) {
      const idx = numericPart.search(/\b(base|plus|eligible|incentive|bonus|equity)\b/i);
      if (idx >= 0) {
        note = numericPart.slice(idx).trim();
      }
    }
  }

  // Format display string
  const fmt = (n: number): string => `${sym}${Math.round(n).toLocaleString("en-US")}`;
  let display = "";
  if (min > 0 && max > min) {
    display = isHourly ? `${fmt(min)} – ${fmt(max)} / hr` : `${fmt(min)} – ${fmt(max)}`;
  } else if (min > 0) {
    display = isHourly ? `${fmt(min)} / hr` : fmt(min);
  } else {
    display = text;
  }

  return { min, max, currency, unit, display, note, warnings };
}

function parseLocation(
  raw: string,
): {
  location: string;
  locationNote: string;
  region: JobRegion;
  workMode: Job["workMode"];
  workModeDetected: boolean;
} {
  let loc = raw.trim();
  let locationNote = "";

  // Extract trailing parenthetical or clause such as "(suitable to explore from Lehi, Utah)"
  const parenMatch = loc.match(/\s*\(([^)]*(?:suitable|explore|based|headquarter|preferred|ideally|relocat|travel|open to|commut|hybrid|office|plus|within|timezone|time zone)[^)]*)\)\s*$/i);
  if (parenMatch && parenMatch.index !== undefined) {
    const candidateNote = parenMatch[1].trim();
    // Don't strip "(United States)" or "(US)" or "(Europe)"
    if (!/^(?:united states|us|usa|europe|emea|apac|uk|remote|global)$/i.test(candidateNote)) {
      locationNote = candidateNote;
      loc = loc.slice(0, parenMatch.index).trim();
    }
  }

  if (!locationNote) {
    const clauseMatch = loc.match(/\s*[;,—–-]\s*((?:suitable to explore|preferred from|ideally based|open to candidates|relocation|candidates in)[^;]+)$/i);
    if (clauseMatch && clauseMatch.index !== undefined) {
      locationNote = clauseMatch[1].trim();
      loc = loc.slice(0, clauseMatch.index).trim();
    }
  }

  const lower = `${loc} ${locationNote}`.toLowerCase();
  let workMode: Job["workMode"] = "Remote";
  let workModeDetected = false;
  if (/remote.*(?:regular\s+)?travel|travel\s+required/i.test(lower)) {
    workMode = "Remote, with regular travel required";
    workModeDetected = true;
  } else if (/\bhybrid\b/i.test(lower)) {
    workMode = "Hybrid";
    workModeDetected = true;
  } else if (/\bon-?site\b|\bin-?office\b|\bin-?person\b/i.test(lower)) {
    workMode = "On-site";
    workModeDetected = true;
  } else if (/\bremote\b|\bvirtual\b|\bdistributed\b|\bwork from home\b/i.test(lower)) {
    workMode = "Remote";
    workModeDetected = true;
  }

  const isInternational = INTERNATIONAL_TOKENS.some((tok) => {
    const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return re.test(loc);
  });
  const isExplicitUS = /\b(united states|u\.s\.|usa|remote\s*\(us\)|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|,\s*(?:al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|vt|va|wa|wv|wi|wy))\b/i.test(loc);

  const region: JobRegion = isInternational && !isExplicitUS ? "International" : isInternational && /\b(europe|finland|helsinki|london|uk|germany|france|switzerland|netherlands|sweden|singapore)\b/i.test(loc) ? "International" : "US";

  return { location: loc, locationNote, region, workMode, workModeDetected };
}

function parseEmploymentType(
  raw: string,
  title: string,
): { employmentType: string; employmentNote: string; type: JobType; found: boolean } {
  const cleaned = raw.trim();
  if (!cleaned) {
    const lowerTitle = title.toLowerCase();
    let type: JobType = "Executive Search";
    if (/\b(interim|fractional|contract|consultant)\b/.test(lowerTitle)) type = "Contract";
    else if (/\b(advis(or|ory)|board)\b/.test(lowerTitle)) type = "Advisory";
    else if (/\b(specialist|analyst|coordinator|manager|engineer)\b/.test(lowerTitle) && !/\b(vp|vice president|director|chief|head|managing director|c-level)\b/.test(lowerTitle)) {
      type = "Permanent";
    }
    return { employmentType: "", employmentNote: "", type, found: false };
  }

  let base = cleaned;
  let employmentNote = "";
  const splitNote = cleaned.match(/^([^,(;]+)[,(;]\s*(.+?)\)?$/);
  if (splitNote) {
    base = splitNote[1].trim();
    employmentNote = splitNote[2].trim().replace(/\)$/, "");
  }

  const lower = base.toLowerCase();
  let employmentType = base;
  let type: JobType = "Executive Search";

  if (/full[\s-]?time|\bfte\b|\bpermanent\b/.test(lower)) {
    employmentType = "Full-time";
    type = /\b(specialist|analyst|coordinator|manager|engineer)\b/i.test(title) && !/\b(vp|vice president|director|chief|head|managing director|c-level|svp|evp)\b/i.test(title)
      ? "Permanent"
      : "Executive Search";
  } else if (/part[\s-]?time/.test(lower)) {
    employmentType = "Part-time";
    type = "Permanent";
  } else if (/contract|freelance|fixed[\s-]?term|interim|fractional/.test(lower)) {
    employmentType = /fractional/i.test(lower) ? "Contract" : "Contract";
    type = "Contract";
  } else if (/temp(?:orary)?/.test(lower)) {
    employmentType = "Temporary";
    type = "Contract";
  } else if (/intern(?:ship)?|co-?op/.test(lower)) {
    employmentType = "Internship";
    type = "Permanent";
  } else if (/advis/.test(lower)) {
    employmentType = "Advisory";
    type = "Advisory";
  }

  return { employmentType, employmentNote, type, found: true };
}

function classifyHeading(line: string, companyName: string): { key: SectionKey; heading: string } | null {
  const rawTrimmed = line.trim();
  if (!rawTrimmed || rawTrimmed.length > 90) return null;

  const hasHash = /^#{1,4}\s+/.test(rawTrimmed);
  const hasBold = /^\*{2}.+\*{2}:?$/.test(rawTrimmed);
  const stripped = stripMarkdownDecorators(rawTrimmed).replace(/:$/, "").trim();
  if (!stripped || stripped.length > 72) return null;

  // Reject lines that look like full sentences ending in period
  if (/[.!?]$/.test(stripped)) return null;
  // Reject bullet items
  if (/^[•\-–—*·▪▸○●◦]\s+/.test(rawTrimmed) && !hasBold) return null;

  const lower = stripped.toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ");
  const companyLower = companyName.toLowerCase().trim();

  const matchesExactOrPrefix = (patterns: readonly RegExp[]): boolean =>
    patterns.some((p) => p.test(lower));

  if (
    matchesExactOrPrefix([
      /^(company overview|about the company|about us|who we are|the company|organization overview|organisation overview|company profile|employer overview)$/,
    ]) ||
    (companyLower.length >= 2 && (lower === `about ${companyLower}` || lower === `${companyLower} overview`))
  ) {
    return { key: "companyOverview", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(role overview|about the role|about the position|position overview|position summary|job summary|job overview|the role|the opportunity|role summary|overview|summary|opportunity)$/,
    ])
  ) {
    return { key: "roleOverview", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(responsibilities|key responsibilities|core responsibilities|primary responsibilities|what you'?ll do|what you will do|duties|duties and responsibilities|the work|your impact|day to day|role responsibilities|in this role you will)$/,
    ])
  ) {
    return { key: "responsibilities", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(required experience|experience required|minimum experience)$/,
    ])
  ) {
    return { key: "requiredExperience", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(required experience and qualifications|experience and qualifications|requirements and qualifications|qualifications and experience|required qualifications|qualifications|requirements|minimum qualifications|what you bring|what we'?re looking for|what we are looking for|must haves?|who you are|your background|basic qualifications|essential qualifications|key qualifications)$/,
    ])
  ) {
    return { key: "requiredCombined", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(preferred qualifications|preferred experience|preferred|nice to haves?|bonus points|desired qualifications|additional qualifications|strong plus|what sets you apart|bonus|preferred skills)$/,
    ])
  ) {
    return { key: "preferredQualifications", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(competencies expected|competencies|key competencies|core competencies|skills and competencies|expected competencies|attributes|personal attributes|qualities|behaviors|behaviours)$/,
    ])
  ) {
    return { key: "competenciesExpected", heading: stripped };
  }

  if (
    matchesExactOrPrefix([
      /^(benefits|what we offer|perks|perks and benefits|compensation and benefits|benefits and perks|total rewards|why join us|our benefits)$/,
    ])
  ) {
    return { key: "benefits", heading: stripped };
  }

  // Detect unknown standalone headings: markdown #, **bold**, ends with colon, or short ALL CAPS / Title Case
  const endsWithColon = rawTrimmed.endsWith(":");
  const wordCount = stripped.split(/\s+/).length;
  const isAllCaps = stripped === stripped.toUpperCase() && /[A-Z]{2}/.test(stripped) && wordCount <= 8;
  if (hasHash || hasBold || (endsWithColon && wordCount <= 8) || isAllCaps) {
    return { key: "unknown", heading: stripped };
  }

  // Also catch clean short Title-Case headings like "Reporting Structure" or "Travel Requirements"
  const isKnownExtraHeading =
    /^(reporting|travel|equal opportunity|eeo|diversity|interview process|hiring process|application process|how to apply|working at|our culture|culture|values|tech stack|technology stack|tools|team|about the team|next steps|location and travel|schedule|work schedule|relocation|security clearance)\b/i.test(
      stripped,
    );
  if (isKnownExtraHeading && wordCount <= 8) {
    return { key: "unknown", heading: stripped };
  }

  return null;
}

function splitIntoParagraphsAndFilterInternal(
  lines: readonly string[],
  removedSentences: string[],
): string {
  const joined = lines.join("\n").trim();
  if (!joined) return "";

  const rawParagraphs = joined
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);

  const keptParagraphs: string[] = [];

  for (const para of rawParagraphs) {
    const sentences = para.match(/[^.!?]+(?:[.!?]+["']?|$)/g) ?? [para];
    const keptSentences: string[] = [];
    for (const rawSentence of sentences) {
      const sentence = rawSentence.trim();
      if (!sentence) continue;
      if (INTERNAL_CANDIDATE_PATTERNS.some((re) => re.test(sentence))) {
        removedSentences.push(sentence);
      } else {
        keptSentences.push(sentence);
      }
    }
    if (keptSentences.length > 0) {
      keptParagraphs.push(keptSentences.join(" ").trim());
    }
  }

  return keptParagraphs.join("\n\n");
}

function parseListItemsAndFilterInternal(
  lines: readonly string[],
  removedSentences: string[],
): string[] {
  const items: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const { isBullet, text } = cleanBulletPrefix(trimmed);
    if (!isBullet && items.length > 0 && /^[a-z,)]/.test(text)) {
      // Wrapped continuation line starting with lowercase letter
      items[items.length - 1] = `${items[items.length - 1]} ${text}`.replace(/\s{2,}/g, " ").trim();
      continue;
    }

    if (text) {
      items.push(text);
    }
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const cleaned = item.trim();
    if (!cleaned) continue;

    // Filter out candidate-specific / internal notes inside list items
    if (INTERNAL_CANDIDATE_PATTERNS.some((re) => re.test(cleaned))) {
      removedSentences.push(cleaned);
      continue;
    }

    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(cleaned);
    }
  }

  return deduped;
}

function inferIndustryAndImage(
  explicitIndustry: string,
  combinedText: string,
): { industry: JobIndustry; imageKey: string; inferred: boolean } {
  const validIndustries: readonly JobIndustry[] = [
    "Financial Services",
    "Technology",
    "Healthcare & Life Sciences",
    "Legal & Compliance",
    "Architecture & Engineering",
    "Consumer & Retail",
    "Private Equity",
    "Life Sciences and Biotech",
    "Biotech and Biopharma",
  ];

  if (explicitIndustry.trim()) {
    const lower = explicitIndustry.toLowerCase();
    const exact = validIndustries.find((ind) => ind.toLowerCase() === lower);
    if (exact) {
      const rule = INDUSTRY_RULES.find((r) => r.industry === exact);
      return { industry: exact, imageKey: rule?.imageKey ?? "boardroom", inferred: false };
    }
    for (const rule of INDUSTRY_RULES) {
      if (rule.pattern.test(lower)) {
        return { industry: rule.industry, imageKey: rule.imageKey, inferred: false };
      }
    }
  }

  for (const rule of INDUSTRY_RULES) {
    if (rule.pattern.test(combinedText)) {
      return { industry: rule.industry, imageKey: rule.imageKey, inferred: true };
    }
  }

  return { industry: "Financial Services", imageKey: "boardroom", inferred: true };
}

function parseDeadline(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const iso = trimmed.match(/^\d{4}-\d{2}-\d{2}$/);
  if (iso) return iso[0];
  const parsed = Date.parse(trimmed);
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return "";
}

/**
 * Parses a pasted raw job description into structured fields for the admin
 * review & preview workflow. Pure, browser-safe TypeScript with zero external dependencies.
 */
export function parseJobDescription(
  rawInput: string,
  existingJobs: readonly Pick<Job, "id" | "slug" | "title" | "company" | "companyName">[] = [],
): ParsedJob {
  const normalized = normalizeRawText(rawInput);
  const warnings: JobParseWarning[] = [];
  const removedSentences: string[] = [];

  if (!normalized) {
    return {
      title: "",
      companyName: "",
      location: "",
      locationNote: "",
      region: "US",
      workMode: "Remote",
      type: "Executive Search",
      employmentType: "",
      employmentNote: "",
      industry: "Financial Services",
      imageKey: "boardroom",
      salaryMin: 0,
      salaryMax: 0,
      salaryCurrency: "USD",
      salaryUnit: "year",
      salaryDisplay: "",
      salaryNote: "",
      applicationDeadline: "",
      companyOverview: "",
      roleOverview: "",
      responsibilities: [],
      requiredExperience: [],
      requiredQualifications: [],
      requiredCombined: [],
      preferredQualifications: [],
      competenciesExpected: [],
      benefits: [],
      additionalSections: [],
      internalNotes: "",
      slug: "",
      fieldStatus: {
        title: "missing",
        companyName: "missing",
        location: "missing",
        workMode: "missing",
        employmentType: "missing",
        salary: "missing",
        companyOverview: "missing",
        roleOverview: "missing",
        responsibilities: "missing",
        requirements: "missing",
        preferredQualifications: "missing",
      },
      warnings: [
        { code: "empty_input", message: "Paste a job description to extract fields automatically." },
      ],
      removedSentences: [],
      detectedCount: 0,
      totalTrackedFields: 11,
      confidence: 0,
    };
  }

  const lines = normalized.split("\n");
  let startIdx = 0;

  // 1. Parse first non-empty line for "Title — Company"
  while (startIdx < lines.length && !lines[startIdx].trim()) {
    startIdx += 1;
  }

  let title = "";
  let companyName = "";
  if (startIdx < lines.length) {
    const firstLine = lines[startIdx];
    if (!parseMetadataLine(firstLine)) {
      const header = splitFirstLineHeader(firstLine);
      title = header.title;
      companyName = header.company;
      startIdx += 1;
    }
  }

  // 2. Scan labelled metadata lines & section blocks
  let rawLocation = "";
  let rawEmploymentType = "";
  let rawSalary = "";
  let rawWorkMode = "";
  let rawIndustry = "";
  let rawDeadline = "";
  let experienceLevelNote = "";

  const sectionBuckets: Record<Exclude<SectionKey, "unknown">, string[]> = {
    companyOverview: [],
    roleOverview: [],
    responsibilities: [],
    requiredCombined: [],
    requiredExperience: [],
    requiredQualifications: [],
    preferredQualifications: [],
    competenciesExpected: [],
    benefits: [],
  };
  const unknownSections: Array<{ heading: string; lines: string[] }> = [];
  let activeSection: { key: SectionKey; heading: string; unknownIdx?: number } | null = null;
  const looseHeaderLines: string[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      if (activeSection) {
        if (activeSection.key === "unknown" && activeSection.unknownIdx !== undefined) {
          unknownSections[activeSection.unknownIdx].lines.push("");
        } else if (activeSection.key !== "unknown") {
          sectionBuckets[activeSection.key].push("");
        }
      }
      continue;
    }

    // Check labelled metadata lines (always honored near top, or before body sections start)
    const meta = parseMetadataLine(trimmed);
    if (meta && (!activeSection || activeSection.key === "companyOverview")) {
      switch (meta.key) {
        case "location":
        case "based in":
        case "city":
        case "headquarters":
          if (!rawLocation) rawLocation = meta.value;
          continue;
        case "employment type":
        case "job type":
        case "role type":
        case "contract type":
        case "type":
          if (!rawEmploymentType) rawEmploymentType = meta.value;
          continue;
        case "salary range":
        case "salary":
        case "compensation":
        case "base salary":
        case "pay":
        case "ote":
          if (!rawSalary) rawSalary = meta.value;
          continue;
        case "work mode":
        case "work arrangement":
        case "arrangement":
        case "remote policy":
          if (!rawWorkMode) rawWorkMode = meta.value;
          continue;
        case "industry":
        case "sector":
          if (!rawIndustry) rawIndustry = meta.value;
          continue;
        case "company":
        case "employer":
        case "organization":
        case "organisation":
          if (!companyName) companyName = meta.value;
          continue;
        case "deadline":
        case "application deadline":
        case "apply by":
        case "closing date":
          if (!rawDeadline) rawDeadline = meta.value;
          continue;
        case "experience level":
        case "seniority":
          experienceLevelNote = meta.value;
          continue;
      }
    }

    // Check section heading
    const heading = classifyHeading(trimmed, companyName);
    if (heading) {
      if (heading.key === "unknown") {
        const idx = unknownSections.length;
        unknownSections.push({ heading: heading.heading, lines: [] });
        activeSection = { key: "unknown", heading: heading.heading, unknownIdx: idx };
      } else {
        activeSection = { key: heading.key, heading: heading.heading };
      }
      continue;
    }

    if (activeSection) {
      if (activeSection.key === "unknown" && activeSection.unknownIdx !== undefined) {
        unknownSections[activeSection.unknownIdx].lines.push(trimmed);
      } else if (activeSection.key !== "unknown") {
        sectionBuckets[activeSection.key].push(trimmed);
      }
    } else {
      looseHeaderLines.push(trimmed);
    }
  }

  // Fallback if no company overview heading existed but loose prose appeared before sections
  if (sectionBuckets.companyOverview.length === 0 && sectionBuckets.roleOverview.length === 0 && looseHeaderLines.length > 0) {
    sectionBuckets.roleOverview.push(...looseHeaderLines);
  } else if (sectionBuckets.roleOverview.length === 0 && looseHeaderLines.length > 0) {
    sectionBuckets.roleOverview.push(...looseHeaderLines);
  } else if (looseHeaderLines.length > 0 && sectionBuckets.companyOverview.length === 0) {
    sectionBuckets.companyOverview.push(...looseHeaderLines);
  }

  // 3. Parse structured scalar fields
  const locSource = rawWorkMode && !rawLocation.toLowerCase().includes(rawWorkMode.toLowerCase())
    ? `${rawLocation}${rawLocation ? ` (${rawWorkMode})` : rawWorkMode}`
    : rawLocation;
  const parsedLoc = parseLocation(rawLocation || rawWorkMode);
  const workModeOverride = rawWorkMode
    ? parseLocation(rawWorkMode).workMode
    : parsedLoc.workMode;
  const workModeDetected = Boolean(rawWorkMode) || parsedLoc.workModeDetected || Boolean(locSource);

  const parsedSalary = parseSalary(rawSalary);
  warnings.push(...parsedSalary.warnings);

  const parsedEmp = parseEmploymentType(rawEmploymentType, title);

  const applicationDeadline = parseDeadline(rawDeadline);

  // 4. Parse prose & list sections (stripping internal/candidate-specific sentences)
  const companyOverview = splitIntoParagraphsAndFilterInternal(
    sectionBuckets.companyOverview,
    removedSentences,
  );
  const roleOverview = splitIntoParagraphsAndFilterInternal(
    sectionBuckets.roleOverview,
    removedSentences,
  );
  const responsibilities = parseListItemsAndFilterInternal(
    sectionBuckets.responsibilities,
    removedSentences,
  );
  const combinedRaw = parseListItemsAndFilterInternal(
    sectionBuckets.requiredCombined,
    removedSentences,
  );
  const explicitExp = parseListItemsAndFilterInternal(
    sectionBuckets.requiredExperience,
    removedSentences,
  );
  const explicitQual = parseListItemsAndFilterInternal(
    sectionBuckets.requiredQualifications,
    removedSentences,
  );

  // Split combined "Required Experience & Qualifications" items while preserving original order
  const splitExp: string[] = [...explicitExp];
  const splitQual: string[] = [...explicitQual];
  for (const item of combinedRaw) {
    if (QUALIFICATION_KEYWORDS.test(item)) {
      if (!splitQual.some((q) => q.toLowerCase() === item.toLowerCase())) {
        splitQual.push(item);
      }
    } else if (!splitExp.some((e) => e.toLowerCase() === item.toLowerCase())) {
      splitExp.push(item);
    }
  }
  const requiredCombined =
    combinedRaw.length > 0
      ? combinedRaw
      : [...explicitExp, ...explicitQual];

  const preferredQualifications = parseListItemsAndFilterInternal(
    sectionBuckets.preferredQualifications,
    removedSentences,
  );
  const competenciesExpected = parseListItemsAndFilterInternal(
    sectionBuckets.competenciesExpected,
    removedSentences,
  );
  const benefits = parseListItemsAndFilterInternal(
    sectionBuckets.benefits,
    removedSentences,
  );

  const additionalSections: JobAdditionalSection[] = [];
  if (benefits.length > 0) {
    additionalSections.push({
      heading: "Benefits & Rewards",
      content: benefits.map((b) => `• ${b}`).join("\n"),
    });
  }
  if (experienceLevelNote) {
    additionalSections.push({
      heading: "Experience Level",
      content: experienceLevelNote,
    });
  }
  for (const sec of unknownSections) {
    const cleaned = splitIntoParagraphsAndFilterInternal(sec.lines, removedSentences);
    if (cleaned) {
      additionalSections.push({ heading: sec.heading, content: cleaned });
    }
  }

  // Flag every removed internal/candidate sentence
  for (const sentence of removedSentences) {
    warnings.push({
      code: "candidate_sentence_removed",
      field: "internalNotes",
      message: "Removed a sentence that appears to refer to a specific candidate. Review it.",
      removedText: sentence,
    });
  }

  if (!companyName) {
    warnings.push({
      code: "missing_company",
      field: "companyName",
      message: "Company name was not detected on the first line. Please enter it manually.",
    });
  }
  if (!title) {
    warnings.push({
      code: "missing_title",
      field: "title",
      message: "Job title could not be detected. Please enter it manually.",
    });
  }
  if (!parsedLoc.location) {
    warnings.push({
      code: "missing_location",
      field: "location",
      message: "Location was not detected. Please specify a city, state, or Remote region.",
    });
  }
  if (!roleOverview) {
    warnings.push({
      code: "missing_role_overview",
      field: "roleOverview",
      message: "Role overview section was not found. Please add a summary before publishing.",
    });
  }
  if (responsibilities.length === 0) {
    warnings.push({
      code: "missing_responsibilities",
      field: "responsibilities",
      message: "No responsibilities list detected. At least 1 responsibility is required to publish.",
    });
  }
  if (requiredCombined.length === 0) {
    warnings.push({
      code: "missing_requirements",
      field: "requirements",
      message: "No requirements or qualifications list detected. At least 1 item is required to publish.",
    });
  }

  const industryGuess = inferIndustryAndImage(
    rawIndustry,
    `${title} ${companyName} ${companyOverview} ${roleOverview} ${responsibilities.join(" ")}`,
  );

  // Slug + duplicate check
  const existingSlugs = existingJobs
    .map((j) => j.slug || generateJobSlug(j.title, j.companyName || j.company))
    .filter(Boolean);
  const slug = generateJobSlug(title || "open-role", companyName || "company", existingSlugs);

  const duplicate = existingJobs.find(
    (j) =>
      title &&
      companyName &&
      j.title.trim().toLowerCase() === title.toLowerCase() &&
      (j.companyName || j.company).trim().toLowerCase() === companyName.toLowerCase(),
  );
  if (duplicate) {
    warnings.push({
      code: "possible_duplicate",
      field: "title",
      message: `A job with this title and company already exists ("${duplicate.title}"). Publishing will create a new listing.`,
    });
  }

  // Field statuses
  const fieldStatus: Record<string, JobFieldStatus> = {
    title: title ? "found" : "missing",
    companyName: companyName ? "found" : "missing",
    location: parsedLoc.location ? "found" : "missing",
    workMode: workModeDetected ? "found" : "inferred",
    employmentType: parsedEmp.found ? "found" : "missing",
    salary: parsedSalary.min > 0 || Boolean(parsedSalary.display) ? "found" : "missing",
    industry: industryGuess.inferred ? "inferred" : "found",
    companyOverview: companyOverview ? "found" : "missing",
    roleOverview: roleOverview ? "found" : "missing",
    responsibilities: responsibilities.length > 0 ? "found" : "missing",
    requirements: requiredCombined.length > 0 ? "found" : "missing",
    preferredQualifications: preferredQualifications.length > 0 ? "found" : "missing",
  };

  const trackedKeys = [
    "title",
    "companyName",
    "location",
    "workMode",
    "employmentType",
    "salary",
    "companyOverview",
    "roleOverview",
    "responsibilities",
    "requirements",
    "preferredQualifications",
  ];
  const detectedCount = trackedKeys.filter((k) => fieldStatus[k] !== "missing").length;
  const totalTrackedFields = trackedKeys.length;
  const confidence = Math.round((detectedCount / totalTrackedFields) * 100);

  return {
    title,
    companyName,
    location: parsedLoc.location,
    locationNote: parsedLoc.locationNote,
    region: parsedLoc.region,
    workMode: workModeOverride,
    type: parsedEmp.type,
    employmentType: parsedEmp.employmentType || (parsedEmp.found ? rawEmploymentType : "Full-time"),
    employmentNote: parsedEmp.employmentNote,
    industry: industryGuess.industry,
    imageKey: industryGuess.imageKey,
    salaryMin: parsedSalary.min,
    salaryMax: parsedSalary.max,
    salaryCurrency: parsedSalary.currency,
    salaryUnit: parsedSalary.unit,
    salaryDisplay: parsedSalary.display,
    salaryNote: parsedSalary.note,
    applicationDeadline,
    companyOverview,
    roleOverview,
    responsibilities,
    requiredExperience: splitExp,
    requiredQualifications: splitQual,
    requiredCombined,
    preferredQualifications,
    competenciesExpected,
    benefits,
    additionalSections,
    internalNotes: removedSentences.join("\n\n"),
    slug,
    fieldStatus,
    warnings,
    removedSentences,
    detectedCount,
    totalTrackedFields,
    confidence,
    ...(duplicate ? { duplicateOfId: duplicate.id, duplicateOfTitle: duplicate.title } : {}),
  };
}
