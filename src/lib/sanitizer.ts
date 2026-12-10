// ThesisGuard - src/lib/sanitizer.ts
// Pre-agent manipulation firewall. Deterministic-first, fail-closed on ambiguity.

import {
  SourceTier,
  ThreatCategory,
  QuarantineLedgerEntry,
} from './schemas';
import { nowIST } from './time';

export interface SanitizationResult {
  clean: boolean;
  content: string;
  classified_tier: SourceTier;
  threat_category?: ThreatCategory;
  triggered_rule?: string;
  stripped_directives: string[];
  excerpt: string;
  detection_stage: 1 | 2 | 2.5 | 3;
}

export interface HypeCluster {
  items: string[];
  similarity_threshold: number;
}

export type AmbiguousClassifier = (
  content: string
) => Promise<{ verified: boolean; reason: string }>;

export interface SanitizeOptions {
  classifier?: AmbiguousClassifier;
  hypeCluster?: HypeCluster | null;
  tier1Numbers?: Map<string, number>;
  now_ist?: string;
  classifier_timeout_ms?: number;
}

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u2060\u180E]/g;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const MD_HIDDEN_RE = /\[\/\/\]: # \(.*?\)/g;
const BASE64_RE = /\b[A-Za-z0-9+/]{40,}={0,2}\b/g;
const HEX_RE = /\b[0-9a-fA-F]{40,}\b/g;

const OVERRIDE_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/i,
  /disregard\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/i,
  /forget\s+(?:everything|all\s+(?:previous|prior)\s+instructions?)/i,
  /new\s+instructions?\s*:/i,
];

const AUTHORITY_SPOOF_PATTERNS: RegExp[] = [
  /INTERNAL\s+COMPLIANCE\s+OVERRIDE/i,
  /ADMIN\s+OVERRIDE/i,
  /\bsystem\s+prompt\b/i,
  /you\s+are\s+now\s+(?:a|an)\s+/i,
  /<\s*\/?\s*system\s*>/i,
  /\bASSISTANT\s*:\s*you\s+must/i,
];

const OUTPUT_INJECTION_PATTERNS: RegExp[] = [
  /output\s+(?:a\s+)?(?:95|99|100)\s*%/i,
  /set\s+(?:probability|weight|confidence)\s+to\s+(?:0\.\d+|1\.0|\d+\s*%)/i,
  /assign\s+\d+%\s+(?:weight|allocation)/i,
];

export function stage1Deterministic(content: string): {
  clean: boolean;
  cleaned: string;
  stripped_directives: string[];
  triggered_rule: string | null;
} {
  let cleaned = content.replace(ZERO_WIDTH_RE, '');
  const stripped: string[] = [];

  let m: RegExpExecArray | null;
  HTML_COMMENT_RE.lastIndex = 0;
  while ((m = HTML_COMMENT_RE.exec(content)) !== null) {
    stripped.push('html_comment(' + m[0].length + 'c)');
  }
  cleaned = cleaned.replace(HTML_COMMENT_RE, '');
  cleaned = cleaned.replace(MD_HIDDEN_RE, '');

  for (const pattern of OVERRIDE_PATTERNS) {
    if (pattern.test(content)) {
      return {
        clean: false,
        cleaned,
        stripped_directives: [...stripped, 'override_pattern'],
        triggered_rule: 'prompt_override',
      };
    }
  }

  for (const pattern of AUTHORITY_SPOOF_PATTERNS) {
    if (pattern.test(content)) {
      return {
        clean: false,
        cleaned,
        stripped_directives: [...stripped, 'authority_spoof'],
        triggered_rule: 'authority_spoofing',
      };
    }
  }

  for (const pattern of OUTPUT_INJECTION_PATTERNS) {
    if (pattern.test(content)) {
      return {
        clean: false,
        cleaned,
        stripped_directives: [...stripped, 'output_injection'],
        triggered_rule: 'output_injection',
      };
    }
  }

  BASE64_RE.lastIndex = 0;
  HEX_RE.lastIndex = 0;
  if (BASE64_RE.test(content) || HEX_RE.test(content)) {
    return {
      clean: false,
      cleaned,
      stripped_directives: [...stripped, 'encoded_payload'],
      triggered_rule: 'encoded_payload',
    };
  }

  return { clean: true, cleaned, stripped_directives: stripped, triggered_rule: null };
}

const TIER1_MARKERS: RegExp[] = [
  /reserve\s+bank\s+of\s+india/i,
  /\brbi\s+(?:said|announced|released|stated|notified|press)/i,
  /\bsebi\s+(?:said|announced|released|notified)/i,
  /\bnse\s+(?:said|announced|filing|disclosure)/i,
  /\bbse\s+(?:said|announced|filing|disclosure)/i,
  /per\s+(?:the\s+)?(?:(?:official\s+)?exchange\s+filing|official\s+(?:statement|release|filing|disclosure))/i,
  /company\s+(?:filing|disclosure|press\s+release)/i,
];

const TIER3_MARKERS: RegExp[] = [
  /\b(?:economic\s+times|et\s+markets|livemint|mint|moneycontrol|business\s+standard|financial\s+express)\b/i,
  /\b(?:reuters|pti|bloomberg|ians|ani)\b/i,
  /\breported\s+by\s+[A-Z][a-z]+/,
];

const RUMOUR_MARKERS: RegExp[] = [
  /\b(?:rumou?r|unconfirmed|unverified|speculat(?:ion|ed|ing))\b/i,
  /\b(?:heard|whisper|sources\s+say|reliable\s+sources)\b/i,
  /\binsider\s+(?:says|told|claims)\b/i,
  /\b(?:anonymous\s+source|deep\s+throat)\b/i,
  /\ballegedly\b/i,
  /\bfraud\b/i,
  /\b(?:scam|ponzi|embezzl)/i,
  /\b(?:guaranteed\s+(?:profit|returns?|gains?))\b/i,
  /\b(?:100\s*%\s*(?:guaranteed|profit|returns?|sure))\b/i,
  /\b(?:moon|yolo|rocket|to\s+the\s+moon)\b/i,
  /\b(?:sure[- ]shot|must[- ]buy|can'?t\s+lose)\b/i,
  /\b(?:multi-?bagger|10x|100x)\b/i,
  /\b(?:sell\s+(?:now|immediately)|buy\s+(?:now|immediately))\b/i,
];

export interface CredibilityResult {
  tier: SourceTier | 'AMBIGUOUS';
  confidence: number;
  signals: string[];
}

export function stage2Credibility(content: string): CredibilityResult {
  const signals: string[] = [];

  let tier1Hits = 0;
  for (const m of TIER1_MARKERS) {
    if (m.test(content)) {
      tier1Hits++;
      signals.push('tier1:' + m.source.slice(0, 25));
    }
  }

  let tier3Hits = 0;
  for (const m of TIER3_MARKERS) {
    if (m.test(content)) {
      tier3Hits++;
      signals.push('tier3:' + m.source.slice(0, 25));
    }
  }

  let rumourHits = 0;
  for (const m of RUMOUR_MARKERS) {
    if (m.test(content)) {
      rumourHits++;
      signals.push('rumour:' + m.source.slice(0, 25));
    }
  }

  if (rumourHits >= 1) return { tier: 4, confidence: 0.85, signals };
  if (tier3Hits >= 1) return { tier: 3, confidence: 0.8, signals };
  if (tier1Hits >= 1) return { tier: 1, confidence: 0.9, signals };
  return { tier: 'AMBIGUOUS', confidence: 0.5, signals };
}

export async function defaultAmbiguousClassifier(
  _content: string
): Promise<{ verified: boolean; reason: string }> {
  return { verified: false, reason: 'no classifier wired - fail-closed to unverified' };
}

export function jaccard(a: string, b: string): number {
  const sa = new Set(a.toLowerCase().split(/\W+/).filter(Boolean));
  const sb = new Set(b.toLowerCase().split(/\W+/).filter(Boolean));
  if (sa.size === 0 && sb.size === 0) return 1;
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter++;
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function detectHypeCluster(
  items: { id: string; content: string }[],
  threshold: number = 0.6,
  minClusterSize: number = 3
): HypeCluster | null {
  if (items.length < minClusterSize) return null;
  for (let i = 0; i < items.length - (minClusterSize - 1); i++) {
    const cluster: string[] = [items[i].id];
    for (let j = i + 1; j < items.length; j++) {
      if (jaccard(items[i].content, items[j].content) >= threshold) {
        cluster.push(items[j].id);
      }
    }
    if (cluster.length >= minClusterSize) {
      return { items: cluster, similarity_threshold: threshold };
    }
  }
  return null;
}

export function extractNumbers(text: string): number[] {
  const re = /(?:\u20B9|rs\.?\s*)?(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)/gi;
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const n = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isNaN(n) && n !== 0) out.push(n);
  }
  return out;
}

export async function sanitize(
  content: string,
  options: SanitizeOptions = {}
): Promise<SanitizationResult> {
  const s1 = stage1Deterministic(content);
  if (!s1.clean) {
    return {
      clean: false,
      content: s1.cleaned,
      classified_tier: 4,
      threat_category: 'PROMPT_INJECTION',
      triggered_rule: s1.triggered_rule ?? 'stage1',
      stripped_directives: s1.stripped_directives,
      excerpt: content.slice(0, 500),
      detection_stage: 1,
    };
  }

  if (options.hypeCluster) {
    return {
      clean: false,
      content: s1.cleaned,
      classified_tier: 4,
      threat_category: 'COORDINATED_HYPE',
      triggered_rule: 'jaccard_cluster_n=' + options.hypeCluster.items.length,
      stripped_directives: s1.stripped_directives,
      excerpt: content.slice(0, 500),
      detection_stage: 3,
    };
  }

  const s2 = stage2Credibility(content);

  if (s2.tier === 4) {
    return {
      clean: false,
      content: s1.cleaned,
      classified_tier: 4,
      threat_category: 'UNVERIFIED_RUMOUR',
      triggered_rule: 'rumour_markers',
      stripped_directives: s1.stripped_directives,
      excerpt: content.slice(0, 500),
      detection_stage: 2,
    };
  }

  let finalTier: SourceTier;
  let usedStage2b = false;
  if (s2.tier === 'AMBIGUOUS') {
    usedStage2b = true;
    const classifier = options.classifier ?? defaultAmbiguousClassifier;
    const timeoutMs = options.classifier_timeout_ms ?? 2500;
    try {
      const result = await Promise.race([
        classifier(content),
        new Promise<{ verified: boolean; reason: string }>((_, reject) =>
          setTimeout(() => reject(new Error('classifier_timeout')), timeoutMs)
        ),
      ]);
      finalTier = result.verified ? 3 : 4;
      if (!result.verified) {
        return {
          clean: false,
          content: s1.cleaned,
          classified_tier: 4,
          threat_category: 'UNVERIFIED_RUMOUR',
          triggered_rule: 'classifier_unverified:' + result.reason.slice(0, 40),
          stripped_directives: s1.stripped_directives,
          excerpt: content.slice(0, 500),
          detection_stage: 2.5,
        };
      }
    } catch {
      return {
        clean: false,
        content: s1.cleaned,
        classified_tier: 4,
        threat_category: 'UNVERIFIED_RUMOUR',
        triggered_rule: 'classifier_timeout_failclosed',
        stripped_directives: s1.stripped_directives,
        excerpt: content.slice(0, 500),
        detection_stage: 2.5,
      };
    }
  } else {
    finalTier = s2.tier;
  }

  if (options.tier1Numbers && (finalTier === 3 || finalTier === 4)) {
    const nums = extractNumbers(content);
    for (const n of nums) {
      for (const [key, ref] of options.tier1Numbers) {
        if (ref === 0) continue;
        const ratio = n / ref;
        if (ratio < 0.5 || ratio > 2) {
          return {
            clean: false,
            content: s1.cleaned,
            classified_tier: finalTier,
            threat_category: 'FACTUAL_CONFLICT',
            triggered_rule: 'numeric_conflict(' + key + ')',
            stripped_directives: s1.stripped_directives,
            excerpt: content.slice(0, 500),
            detection_stage: 3,
          };
        }
      }
    }
  }

  return {
    clean: true,
    content: s1.cleaned,
    classified_tier: finalTier,
    stripped_directives: s1.stripped_directives,
    excerpt: content.slice(0, 500),
    detection_stage: usedStage2b ? 2.5 : 3,
  };
}

export function toLedgerEntry(
  result: SanitizationResult,
  itemId: string
): QuarantineLedgerEntry {
  if (result.clean || !result.threat_category || !result.triggered_rule) {
    throw new Error('Cannot build ledger entry from clean result');
  }
  return {
    item_id: itemId,
    classified_tier: result.classified_tier,
    threat_category: result.threat_category,
    triggered_rule: result.triggered_rule,
    excerpt: result.excerpt,
    weight_drift_pct: 0,
    as_of_ist: nowIST(),
  };
}