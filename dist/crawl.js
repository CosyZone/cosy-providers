/**
 * Crawl Provider — 爬虫索引策略契约 + 匹配工具。
 */
import { defineProviderToken, } from "@coffic/cosy-kernel";
export const CrawlPolicyProvidingToken = defineProviderToken("site.crawl");
// ============ 匹配工具函数 ============
/** 归一化逻辑路径：补前导 `/`、去掉尾随 `/`，根路径固定为 `/`。 */
export function normalizeCrawlPath(path) {
    const trimmed = path.trim();
    if (!trimmed || trimmed === "/")
        return "/";
    const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return withLeadingSlash.replace(/\/+$/, "") || "/";
}
/**
 * 剥离语言前缀，得到不含语言段的逻辑路径。
 */
export function stripLocalePrefix(pathname, locales) {
    const normalized = normalizeCrawlPath(pathname);
    if (normalized === "/")
        return "/";
    const segments = normalized.split("/");
    const candidate = (segments[1] ?? "").toLowerCase();
    const isLocale = locales.some((locale) => locale.trim().toLowerCase() === candidate);
    if (!isLocale)
        return normalized;
    const rest = segments.slice(2).join("/");
    return rest ? `/${rest}` : "/";
}
/**
 * 按路径段边界做前缀匹配。
 */
export function matchesCrawlPrefix(path, prefix) {
    if (prefix === "/")
        return true;
    return path === prefix || path.startsWith(`${prefix}/`);
}
/**
 * 判断某逻辑路径是否命中单条规则（前缀或精确，由 rule.exact 决定）。
 */
export function matchesCrawlRule(path, rule) {
    const rulePath = normalizeCrawlPath(rule.path);
    return rule.exact
        ? path === rulePath
        : matchesCrawlPrefix(path, rulePath);
}
/**
 * 判断某请求路径是否命中单条规则。
 *
 * `scope: "bare"` 的规则不剥离语言前缀——用于「裸路径是存根、语言前缀路径
 * 才是真实页面」的场景（见 CrawlRule.scope 的说明）。
 */
function matchesPathRule(pathname, rule, locales) {
    if (rule.scope === "bare") {
        return matchesCrawlRule(normalizeCrawlPath(pathname), rule);
    }
    return matchesCrawlRule(stripLocalePrefix(pathname, locales), rule);
}
/**
 * 判断某路径是否命中任一 noindex 规则。
 */
export function shouldNoindexPath(rules, pathname, locales) {
    return rules.some((rule) => matchesPathRule(pathname, rule, locales));
}
//# sourceMappingURL=crawl.js.map