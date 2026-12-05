/**
 * Crawl Provider — 爬虫索引策略契约 + 匹配工具。
 */
import {
	defineProviderToken,
	type ContributionHandle,
} from "@coffic/cosy-kernel";

/**
 * 插件声明的「不要索引」规则。
 *
 * 规则以「逻辑路径前缀」表达，**不含语言段**：插件声明 `/about`，
 * 而不是 `/zh-cn/about`，语言前缀由提供方按当前语言目录展开。
 */
export interface CrawlRule {
	/**
	 * 逻辑路径，以 `/` 开头且不含语言段，例如 `/about`。
	 *
	 * 匹配语义由 `exact` 决定：默认是**路径段边界前缀**，`/about` 命中
	 * `/about` 与 `/about/team`，但不命中 `/aboutus`。
	 */
	readonly path: string;
	/** 声明原因，用于诊断与 robots.txt 注释输出。 */
	readonly reason?: string;
	/**
	 * 是否只匹配该路径本身（不包含子路径）。
	 *
	 * 用于「语言跳转存根」这类场景：`/about` 是存根，而 `/meta/about`
	 * 是真实内容页——此时必须 `exact: true` 做精确匹配。
	 */
	readonly exact?: boolean;
	/**
	 * 规则作用范围，默认 `"localized"`。
	 *
	 * - `"localized"`：匹配前剥离语言前缀，一条规则覆盖全部语言版本
	 *   （`/about` 同时命中 `/about`、`/zh-cn/about`、`/en/about`）。
	 * - `"bare"`：**不剥离语言前缀**，只匹配不带语言段的那条路径。
	 *
	 * 后者的必要性：站点可能存在「裸路径是语言跳转存根、语言前缀路径才是
	 * 真实页面」的情况——`/products` 是 302 存根，而 `/en/products`、
	 * `/zh-cn/products` 是真实产品目录页。若按 `"localized"` 匹配，剥掉
	 * `/en` 后两者都是 `/products`，会把真实页面一并排除出 sitemap。
	 */
	readonly scope?: "localized" | "bare";
}

/**
 * 爬虫索引策略契约提供方。
 */
export interface CrawlPolicyProviding {
	exclude(ownerPluginID: string, rule: CrawlRule): ContributionHandle;
	rules(): readonly CrawlRule[];
	shouldNoindex(pathname: string, locales: readonly string[]): boolean;
}

export const CrawlPolicyProvidingToken = defineProviderToken<CrawlPolicyProviding>(
	"site.crawl",
);

// ============ 匹配工具函数 ============

/** 归一化逻辑路径：补前导 `/`、去掉尾随 `/`，根路径固定为 `/`。 */
export function normalizeCrawlPath(path: string): string {
	const trimmed = path.trim();
	if (!trimmed || trimmed === "/") return "/";
	const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
	return withLeadingSlash.replace(/\/+$/, "") || "/";
}

/**
 * 剥离语言前缀，得到不含语言段的逻辑路径。
 */
export function stripLocalePrefix(
	pathname: string,
	locales: readonly string[],
): string {
	const normalized = normalizeCrawlPath(pathname);
	if (normalized === "/") return "/";
	const segments = normalized.split("/");
	const candidate = (segments[1] ?? "").toLowerCase();
	const isLocale = locales.some(
		(locale) => locale.trim().toLowerCase() === candidate,
	);
	if (!isLocale) return normalized;
	const rest = segments.slice(2).join("/");
	return rest ? `/${rest}` : "/";
}

/**
 * 按路径段边界做前缀匹配。
 */
export function matchesCrawlPrefix(path: string, prefix: string): boolean {
	if (prefix === "/") return true;
	return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * 判断某逻辑路径是否命中单条规则（前缀或精确，由 rule.exact 决定）。
 */
export function matchesCrawlRule(path: string, rule: CrawlRule): boolean {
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
function matchesPathRule(
	pathname: string,
	rule: CrawlRule,
	locales: readonly string[],
): boolean {
	if (rule.scope === "bare") {
		return matchesCrawlRule(normalizeCrawlPath(pathname), rule);
	}
	return matchesCrawlRule(stripLocalePrefix(pathname, locales), rule);
}

/**
 * 判断某路径是否命中任一 noindex 规则。
 */
export function shouldNoindexPath(
	rules: readonly CrawlRule[],
	pathname: string,
	locales: readonly string[],
): boolean {
	return rules.some((rule) => matchesPathRule(pathname, rule, locales));
}
