import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	matchesCrawlPrefix,
	matchesCrawlRule,
	normalizeCrawlPath,
	shouldNoindexPath,
	stripLocalePrefix,
	type CrawlRule,
} from "../crawl.ts";

const LOCALES = ["zh-cn", "en"] as const;

describe("normalizeCrawlPath", () => {
	it("补前导斜杠并去掉尾随斜杠", () => {
		assert.equal(normalizeCrawlPath("about"), "/about");
		assert.equal(normalizeCrawlPath("/about/"), "/about");
		assert.equal(normalizeCrawlPath("  /about/team/  "), "/about/team");
	});

	it("根路径归一为 /", () => {
		assert.equal(normalizeCrawlPath("/"), "/");
		assert.equal(normalizeCrawlPath(""), "/");
		assert.equal(normalizeCrawlPath("///"), "/");
	});
});

describe("stripLocalePrefix", () => {
	it("剥离语言前缀", () => {
		assert.equal(stripLocalePrefix("/zh-cn/about", LOCALES), "/about");
		assert.equal(stripLocalePrefix("/en/about/team", LOCALES), "/about/team");
	});

	it("语言前缀本身归一为根路径", () => {
		assert.equal(stripLocalePrefix("/en", LOCALES), "/");
	});

	it("非语言段原样返回", () => {
		assert.equal(stripLocalePrefix("/about", LOCALES), "/about");
		assert.equal(stripLocalePrefix("/products", LOCALES), "/products");
	});
});

describe("matchesCrawlPrefix", () => {
	it("按路径段边界匹配，不误伤同名前缀", () => {
		assert.equal(matchesCrawlPrefix("/about", "/about"), true);
		assert.equal(matchesCrawlPrefix("/about/team", "/about"), true);
		assert.equal(matchesCrawlPrefix("/aboutus", "/about"), false);
	});

	it("根前缀匹配一切", () => {
		assert.equal(matchesCrawlPrefix("/anything", "/"), true);
	});
});

describe("matchesCrawlRule", () => {
	it("默认按前缀匹配", () => {
		const rule: CrawlRule = { path: "/about" };
		assert.equal(matchesCrawlRule("/about", rule), true);
		assert.equal(matchesCrawlRule("/about/team", rule), true);
		assert.equal(matchesCrawlRule("/aboutus", rule), false);
	});

	it("exact 只匹配路径本身", () => {
		const rule: CrawlRule = { path: "/about", exact: true };
		assert.equal(matchesCrawlRule("/about", rule), true);
		assert.equal(matchesCrawlRule("/about/team", rule), false);
	});

	it("归一化规则路径", () => {
		assert.equal(matchesCrawlRule("/about", { path: "about/" }), true);
		assert.equal(matchesCrawlRule("/about", { path: "/about/", exact: true }), true);
	});
});

describe("shouldNoindexPath", () => {
	it("默认剥离语言前缀，一条规则覆盖全部语言", () => {
		const rules: CrawlRule[] = [{ path: "/about" }];
		assert.equal(shouldNoindexPath(rules, "/about", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/zh-cn/about", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/en/about/team", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/zh-cn/contact", LOCALES), false);
	});

	it("尊重 exact：存根命中而真实内容页不命中", () => {
		const rules: CrawlRule[] = [{ path: "/about", exact: true }];
		assert.equal(shouldNoindexPath(rules, "/zh-cn/about", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/zh-cn/about/team", LOCALES), false);
	});

	it("scope: bare 不剥离语言前缀，只命中裸路径", () => {
		const rules: CrawlRule[] = [{ path: "/products", scope: "bare" }];
		assert.equal(shouldNoindexPath(rules, "/products", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/en/products", LOCALES), false);
		assert.equal(shouldNoindexPath(rules, "/zh-cn/products", LOCALES), false);
	});

	it("空规则集不命中任何路径", () => {
		assert.equal(shouldNoindexPath([], "/about", LOCALES), false);
	});

	it("任一规则命中即为 true", () => {
		const rules: CrawlRule[] = [
			{ path: "/legal" },
			{ path: "/products", scope: "bare" },
		];
		assert.equal(shouldNoindexPath(rules, "/en/legal/terms", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/products", LOCALES), true);
		assert.equal(shouldNoindexPath(rules, "/en/products", LOCALES), false);
	});
});
