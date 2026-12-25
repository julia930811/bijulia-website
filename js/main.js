import {
  site,
  products,
  collections,
  productBySlug,
  collectionBySlug,
  productsIn,
} from "./data.js?v=27";
import * as store from "./store.js?v=2";
import * as auth from "./auth.js?v=33";
import { t, tx, setLang, lang, productCopy, productEnglishCopy, collectionCopy, shippingStory, bagLabel, pieceCount, shippingRemain } from "./lang.js?v=23";
import { translateText } from "./translate.js?v=1";
import { currencies, convertTwd, currencyCode, fxState, onFx, setCurrency, startFx } from "./fx.js?v=3";
import { analyze, presetRange, taipeiDay } from "./overview.js?v=4";
import { loadPlace, onPlace, placeState } from "./place.js?v=2";
import { calendarState, loadCalendar, onCalendar, taipeiDay as calendarToday, upcomingHoliday } from "./calendar.js?v=2";

const page = document.body.dataset.page || "home";
const slug = document.body.dataset.slug || new URLSearchParams(location.search).get("slug") || "";
const ui = { drawer: false, search: false, menu: false };
let sevenStores = null;
let sevenValues = null;
let sevenLoad = null;
let sevenFailed = false;
const sevenPick = { query: "", value: "", address: "" };
let sevenHits = [];
let sevenActive = 0;
let sevenOpen = false;
const loginUi = { open: false, opener: null, returnMenu: false, dismissedOnAccount: false, mode: "login" };
let authReady = false;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function money(amount) {
  return `$${Number(amount).toLocaleString("en-US")}`;
}

function ntd(amount) {
  return `NT$${Number(amount).toLocaleString("en-US")}`;
}

function priceText(product, qty = 1) {
  const amount = product.price * qty;
  if (product.currency === "TWD") return `NT$${amount.toLocaleString("en-US")}`;
  return money(amount);
}

const currencyMarks = {
  USD: "US$",
  EUR: "€",
  JPY: "¥",
  HKD: "HK$",
  CNY: "CN¥",
  GBP: "£",
  SGD: "S$",
  AUD: "A$",
  KRW: "₩",
};

function stickerPrice(product, qty = 1) {
  const amount = Number(product.price) * qty;
  const base = priceText(product, qty);
  if (!product || product.currency !== "TWD" || (page !== "shop" && page !== "product")) return base;
  const converted = convertTwd(amount);
  if (!converted) return base;
  const digits = converted.code === "JPY" || converted.code === "KRW" ? 0 : 2;
  const text = converted.amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${currencyMarks[converted.code] || ""}${text}`;
}

function fxStamp(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(lang === "en" ? "en-GB" : "zh-Hant", {
    timeZone: "Asia/Taipei",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function fxStatusText() {
  const snap = fxState();
  const sourceTime = fxStamp(snap.updatedAt);
  const fetchedTime = fxStamp(snap.fetchedAt);
  if (snap.status === "stale" || snap.status === "error") {
    if (sourceTime && fetchedTime) {
      return `${t("參考匯率沒有更新，資料可能不是最新的。")} ${t("來源資料時間")} ${sourceTime} · ${t("最後讀取時間")} ${fetchedTime}`;
    }
    return t("參考匯率沒有更新。");
  }
  if (!sourceTime || !fetchedTime || snap.status === "loading") return t("參考匯率更新中");
  return `${t("來源資料時間")} ${sourceTime} · ${t("最後讀取時間")} ${fetchedTime}`;
}

function iconSearch() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"></circle><path d="M16 16.5 20 20.5"></path></svg>';
}
function iconBag() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.5h11l-.8 11h-9.4l-.8-11z"></path><path d="M9 8.5V7.2a3 3 0 0 1 6 0v1.3"></path></svg>';
}
function iconMenu() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"></path></svg>';
}
function iconClose() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>';
}

function productHref(product, suffix = "") {
  if (!product) return "/shop/";
  if (product.uploaded) {
    const query = new URLSearchParams({ slug: product.slug });
    if (suffix.startsWith("?color=")) query.set("color", suffix.slice("?color=".length).split("#")[0]);
    const hash = suffix.includes("#") ? suffix.slice(suffix.indexOf("#")) : "";
    return `/product/?${query.toString()}${hash}`;
  }
  return `/product/${product.slug}/${suffix}`;
}

function fitClass(item) {
  const mode = item && (item.imageFit || item.fit);
  const fit = mode === "contain" ? "fit-contain" : mode === "full" ? "fit-full" : mode === "stack" ? "fit-stack" : "";
  const src = item && (item.image || item.src) ? item.image || item.src : "";
  const photo = /\.(jpe?g|png|gif|webp)$/i.test(src) ? "photo" : "";
  return [fit, photo].filter(Boolean).join(" ");
}

function currentPath() {
  let path = location.pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -10);
  if (path !== "/" && !path.endsWith("/")) path += "/";
  return path;
}

function params() {
  return new URLSearchParams(location.search);
}

function wordImg(kind, extra = "") {
  const map = {
    shop: ["/images/shop-word.png", "Shop"],
    sticker: ["/images/sticker-word.png", "Sticker"],
    necklace: ["/images/necklace-word.png", "Necklace"],
    outfit: ["/images/outfits-word.png", "Outfits"],
    all: ["/images/all-word.png?v=2", "All"],
    care: ["/images/customer-care-word.png", "Customer Care"],
    pieces: ["/images/all-pieces-word.png", "All pieces"],
    best: ["/images/best-sellers-word.png", "Best Sellers"],
    about: ["/images/about-word.png", "About"],
    consignment: ["/images/consignment-word.png?v=3", "Consignment"],
    shipping: ["/images/shipping-word.png?v=3", "Shipping"],
    returns: ["/images/return-word.png?v=1", "Return"],
    jewelry: ["/images/jewelry-care-word.png?v=1", "Jewelry Care"],
    contact: ["/images/contact-word.png?v=1", "Contact"],
    instagram: ["/images/instagram-word.png", "Instagram"],
  };
  const [src, alt] = map[kind];
  return `<img class="word-mark is-${kind}${extra ? ` ${extra}` : ""}" src="${src}" alt="${alt}">`;
}

function shell() {
  const path = currentPath();
  const filter = params().get("filter");
  const mark = (key) => {
    const on =
      (key === "shop" && ((path.startsWith("/shop") && !filter) || path.startsWith("/product"))) ||
      (key === "new" && path.startsWith("/shop") && filter === "new") ||
      (key === "pieces" && path.startsWith("/shop") && !filter) ||
      (key === "necklace" && path.startsWith("/shop") && filter === "necklace") ||
      (key === "sticker" && path.startsWith("/shop") && filter === "sticker") ||
      (key === "looks" && path.startsWith("/outfit")) ||
      (key === "about" && path.startsWith("/about")) ||
      (key === "care" && path.startsWith("/customer-care"));
    return on ? ' aria-current="page"' : "";
  };
  return `
    <a class="skip" href="#app">${t("跳至內文")}</a>
    <div class="announce"><span>Free shipping over ${ntd(site.freeShipping)}</span></div>
    <header class="site-header">
      <div class="header-inner">
        <div class="header-left">
          <button class="menu-toggle" type="button" data-open-menu aria-label="${t("開啟選單")}">${iconMenu()}</button>
          <a class="logo" href="/" aria-label="BiJulia"><img src="/images/logo.png" alt="BiJulia"></a>
        </div>
        <nav class="nav" aria-label="Primary">
          <a href="/shop/"${mark("shop")}>${wordImg("shop")}</a>
          <a href="/shop/?filter=new"${mark("new")}><img class="new-in-mark" src="/images/new-in.png" alt="New In"></a>
          <a class="menu-small" href="/shop/"${mark("pieces")}>${wordImg("pieces")}</a>
          <a class="menu-small" href="/shop/?filter=necklace"${mark("necklace")}>${wordImg("necklace")}</a>
          <a class="menu-small" href="/shop/?filter=sticker"${mark("sticker")}>${wordImg("sticker")}</a>
          <a class="menu-small" href="/outfit/"${mark("looks")}>${wordImg("outfit")}</a>
          <a href="/about/"${mark("about")}>${wordImg("about")}</a>
          <a href="/customer-care/"${mark("care")}>${wordImg("care")}</a>
        </nav>
        <div class="tools">
          <div class="lang-switch" role="group" aria-label="${t("語言")}">
            <button type="button" data-set-lang="zh" class="${lang === "zh" ? "is-on" : ""}" aria-pressed="${lang === "zh" ? "true" : "false"}">中</button>
            <span aria-hidden="true">/</span>
            <button type="button" data-set-lang="en" class="${lang === "en" ? "is-on" : ""}" aria-pressed="${lang === "en" ? "true" : "false"}">EN</button>
          </div>
          <button class="icon-btn" type="button" data-open-search aria-label="${t("搜尋")}">${iconSearch()}</button>
          <a class="login-btn" href="/account/" data-header-login>Login</a>
          <button class="icon-btn" type="button" data-open-drawer aria-label="${t("購物袋")}">${iconBag()}<span class="count" data-cart-count hidden>0</span></button>
        </div>
      </div>
    </header>
    <main id="app"></main>
    <footer class="site-footer">
      <div class="footer-grid">
        <div class="footer-shop">
          <h2><a href="/shop/">${wordImg("shop")}</a></h2>
          <a href="/shop/?filter=new"><img class="new-in-mark" src="/images/new-in.png" alt="New In"></a>
          <a href="/shop/?filter=best">${wordImg("best")}</a>
          <a href="/shop/">${wordImg("pieces")}</a>
          <a href="/shop/?filter=necklace">${wordImg("necklace")}</a>
          <a href="/shop/?filter=sticker">${wordImg("sticker")}</a>
        </div>
        <div class="footer-care">
          <h2><a href="/customer-care/">${wordImg("care")}</a></h2>
          <a href="/customer-care/#shipping">${wordImg("shipping")}</a>
          <a href="/customer-care/#returns">${wordImg("returns")}</a>
          <a href="/customer-care/#care">${wordImg("jewelry")}</a>
          <a href="/customer-care/#contact">${wordImg("contact")}</a>
        </div>
        <div class="footer-bottom">
          <div>
            <h2><a href="/about/">${wordImg("about")}</a></h2>
          </div>
          <div>
            <h2><a href="/outfit/">${wordImg("outfit")}</a></h2>
          </div>
        </div>
      </div>
      <div class="footer-base">
        <a class="logo" href="/" aria-label="BiJulia"><img src="/images/logo.png" alt=""></a>
        <span>© ${new Date().getFullYear()} BiJulia.</span>
      </div>
    </footer>
    <div class="scrim" data-close-overlay hidden></div>
    <aside id="drawer" class="drawer" aria-hidden="true" aria-label="${t("購物袋")}">
      <div class="drawer-head">
        <h2><img class="your-bag-mark" src="/images/your-bag.png" alt="Your bag"></h2>
        <button class="icon-btn" type="button" data-close-overlay aria-label="${t("關閉購物袋")}">${iconClose()}</button>
      </div>
      <div id="drawer-body"></div>
      <div class="drawer-foot" id="drawer-foot"></div>
    </aside>
    <div id="search" class="search-screen" aria-hidden="true">
      <form id="search-form" class="search-top" role="search">
        <label class="sr-only" for="q">${t("搜尋作品")}</label>
        <input id="q" type="search" placeholder="${t("搜尋作品")}" autocomplete="off">
        <button class="icon-btn" type="button" data-close-overlay aria-label="${t("關閉搜尋")}">${iconClose()}</button>
      </form>
      <div id="search-results" class="search-results"></div>
    </div>
    <div id="mobile-nav" class="mobile-nav" aria-hidden="true">
      <div class="mobile-head">
        <a class="logo" href="/" aria-label="BiJulia"><img src="/images/logo.png" alt=""></a>
        <button class="icon-btn" type="button" data-close-overlay aria-label="${t("關閉選單")}">${iconClose()}</button>
      </div>
      <a class="menu-near" href="/shop/">${wordImg("shop")}</a>
      <a class="menu-near" href="/shop/?filter=new"><img class="new-in-mark" src="/images/new-in.png" alt="New In"></a>
      <a class="menu-near" href="/shop/?filter=best">${wordImg("best")}</a>
      <a class="menu-small" href="/shop/">${wordImg("pieces")}</a>
      <a class="menu-small" href="/shop/?filter=necklace">${wordImg("necklace")}</a>
      <a class="menu-small" href="/shop/?filter=sticker">${wordImg("sticker")}</a>
      <a class="menu-near" href="/outfit/">${wordImg("outfit")}</a>
      <a class="menu-near" href="/about/">${wordImg("about")}</a>
      <a href="/customer-care/">${wordImg("care")}</a>
      <img class="menu-under photo" src="/images/menu-garden.jpg" alt="">
      <button class="menu-logout" type="button" data-logout hidden>${t("登出")}</button>
    </div>
    ${page === "account" ? "" : `<div id="login-dialog" class="login-dialog" hidden>
      <div class="login-scrim" data-close-login></div>
      <div class="login-panel" role="dialog" aria-modal="true" aria-labelledby="login-dialog-title">
        <div class="login-head">
          <h2 id="login-dialog-title">Login</h2>
          <button class="icon-btn" type="button" data-close-login aria-label="${t("關閉登入")}">${iconClose()}</button>
        </div>
        ${authForms()}
      </div>
    </div>`}
  `;
}

function card(product) {
  product = productCopy(product);
  const media = product.colors && product.colors.length > 1
    ? `<div class="color-swipe">
        ${product.colors.map((color) => `
          <a href="${productHref(product, `?color=${esc(color.id)}`)}">
            <img src="${color.image}" alt="${esc(product.name)}${lang === "en" ? ", " : "，"}${esc(color.name)}" class="${fitClass({ ...product, image: color.image })}">
          </a>
        `).join("")}
      </div>`
    : `<a href="${productHref(product)}"><img src="${product.image}" alt="${esc(product.name)}" class="${fitClass(product)}"></a>`;
  return `
    <article class="card">
      <div class="card-media">
        ${media}
        ${product.soldOut
          ? `<span class="quick-add is-sold"><img class="sold-out-mark" src="/images/sold-out.png" alt="Sold out"></span>`
          : product.colors
            ? `<a class="quick-add" href="${productHref(product)}">Choose color</a>`
            : `<button class="quick-add" type="button" data-add="${product.slug}">Add to bag</button>`}
      </div>
      <div class="card-info">
        <a class="card-name${product.category === "necklace" ? " is-taipei" : ""}" href="${productHref(product)}">${esc(product.name)}</a>
        <p class="card-price">${stickerPrice(product)}</p>
        ${product.soldOut ? `<a class="card-restock" href="${productHref(product, "#restock")}">${t("補貨後通知")}</a>` : ""}
        ${product.colors ? `<p class="fine">${product.colors.map((color) => esc(color.soldOut ? tx(`${color.name} 售完`, `${color.name} sold out`) : color.name)).join(" · ")}</p>` : ""}
        ${product.unit ? `<p class="fine">${esc(product.unit)}</p>` : ""}
      </div>
    </article>
  `;
}

function grid(list) {
  if (!list.length) {
    return `<div class="empty"><h2>Nothing in this edit yet.</h2><p class="fine">${t("桌上暫時空著。")}</p></div>`;
  }
  return `<div class="product-grid">${list.map(card).join("")}</div>`;
}

function crumbs(items) {
  const parts = items.map((item, index) => {
    if (index === items.length - 1 || !item.href) return `<span>${esc(item.label)}</span>`;
    return `<a href="${item.href}">${esc(item.label)}</a><span aria-hidden="true">/</span>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb">${parts.join("")}</nav>`;
}

function totals() {
  let sub = 0;
  let twd = 0;
  for (const item of store.getCart()) {
    const product = productBySlug(item.slug);
    if (!product) continue;
    const amount = product.price * item.qty;
    if (product.currency === "TWD") twd += amount;
    else sub += amount;
  }
  const goods = twd > 0 ? twd : sub;
  const discount = isPremiumMember() && goods ? Math.round(goods * 0.1) : 0;
  const basis = goods;
  const ship = basis === 0 ? 0 : freeShippingQualified(basis) ? 0 : site.shippingFee;
  const due = Math.max(0, goods - discount) + ship;
  return { sub, ship, total: due, twd, basis, discount, due };
}

function isPremiumMember() {
  return memberTier() === "高級";
}

function isShareMember() {
  return memberTier() === "一般會員";
}

function memberTier() {
  const profile = auth.getProfile();
  if (!profile) return "";
  if (profile.tier === "高級" || profile.tier === "一般會員") return profile.tier;
  return "一般顧客";
}

function freeShippingQualified(basis) {
  return isPremiumMember() || isShareMember() || basis >= site.freeShipping;
}

function summaryMoney(sums, twdLabel = "NT$") {
  const rows = [];
  if (sums.sub) rows.push(`<div class="summary-row"><span>${t("小計")}</span><span>${money(sums.sub)}</span></div>`);
  if (sums.twd) rows.push(`<div class="summary-row"><span>${esc(twdLabel)}</span><span>NT$${sums.twd.toLocaleString("en-US")}</span></div>`);
  return rows.join("");
}

function shippingNote(amount) {
  if (!amount) return "";
  if (isPremiumMember()) return t("高級會員，9 折、免運");
  if (isShareMember()) return t("一般會員，這次免運");
  if (amount >= site.freeShipping) return t("免運");
  const rest = site.freeShipping - amount;
  return shippingRemain(ntd(rest));
}

function dueText(sums) {
  return sums.twd ? ntd(sums.due) : money(sums.due);
}

function discountRow(sums) {
  if (!sums.discount) return "";
  const amount = sums.twd ? ntd(sums.discount) : money(sums.discount);
  return `<div class="summary-row"><span>${t("高級會員 9 折")}</span><span>−${amount}</span></div>`;
}

function chargeSummary(sums) {
  if (!sums.basis) return "";
  return `${discountRow(sums)}
    <div class="summary-row"><span>${t("運費")}</span><span>${sums.ship === 0 ? t("免運") : ntd(sums.ship)}</span></div>
    <div class="summary-row"><strong>${t("合計")}</strong><strong>${dueText(sums)}</strong></div>
    <p class="fine">${esc(shippingNote(sums.basis))}</p>`;
}

function colorById(product, id) {
  return (product && product.colors ? product.colors : []).find((color) => color.id === id) || null;
}

function buyLimit(product, colorId) {
  const tone = colorById(product, colorId);
  if (tone && tone.soldOut) return Number.isInteger(tone.stock) ? tone.stock : 0;
  if (tone && Number.isInteger(tone.stock)) return tone.stock;
  return product ? product.maxQty : 5;
}

function colorPicker(product) {
  if (!product.colors || !product.colors.length) return "";
  const picked = Math.max(0, product.colors.findIndex((color) => color.id === params().get("color")));
  return `
    <div class="color-pick">
      <p class="fine" id="color-label">${t("顏色")}</p>
      <div class="color-options" role="radiogroup" aria-labelledby="color-label">
        ${product.colors.map((color, index) => `
          <button type="button" class="color-option${index === picked ? " is-on" : ""}${color.soldOut ? " is-out" : ""}" role="radio" aria-checked="${index === picked}" data-color="${esc(color.id)}" data-image="${color.image}">
            <img src="${color.image}" alt="">
            <span>${esc(color.name)}</span>
            ${color.soldOut ? `<span class="color-sold">${t("售完")}</span>` : ""}
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function line(item, compact) {
  const product = productCopy(productBySlug(item.slug));
  if (!product) return "";
  const tone = colorById(product, item.color);
  const image = tone ? tone.image : product.image;
  const colorAttr = item.color ? ` data-color="${esc(item.color)}"` : "";
  const max = buyLimit(product, item.color);
  const limit = max > 0 && item.qty >= max ? `<p class="fine">${t("這件已到少量上限。")}</p>` : "";
  return `
    <article class="line">
      <a href="${productHref(product)}"><img src="${image}" alt="" class="${fitClass({ ...product, image })}"></a>
      <div>
        <h3 class="${product.category === "necklace" ? "is-taipei" : ""}"><a href="${productHref(product)}">${esc(product.name)}</a></h3>
        ${tone ? `<p class="fine">${esc(tone.name)}</p>` : ""}
        <div class="qty" data-max="${Math.max(max, 1)}">
          <button type="button" data-line-step="-1" data-slug="${product.slug}"${colorAttr} aria-label="${t("減少數量")}">−</button>
          <span aria-live="polite">${item.qty}</span>
          <button type="button" data-line-step="1" data-slug="${product.slug}"${colorAttr} aria-label="${t("增加數量")}">+</button>
        </div>
        ${compact ? "" : limit}
        <button class="remove" type="button" data-remove="${product.slug}"${colorAttr}>Remove</button>
      </div>
      <p class="line-price">${priceText(product, item.qty)}</p>
    </article>
  `;
}

const looks = [
  [t("lace-butterfly-choker"), "/images/products/lace-butterfly-choker-worn.jpg", "Lace Butterfly Choker"],
  [t("ivory-lace-cross"), "/images/products/ivory-lace-cross-worn.jpg", "Ivory Lace Cross"],
  [t("ivory-lace-cross"), "/images/products/ivory-lace-cross.jpg", "Ivory Lace Cross"],
  [t("lock-and-key-chain"), "/images/products/lock-and-key-chain-worn.jpg", "Lock and Key Chain"],
  [t("comb-and-chair-chain"), "/images/products/comb-and-chair-chain-worn.jpg", "Comb and Chair Chain"],
  [t("button-drop-necklace"), "/images/products/button-drop-necklace-worn.jpg", "Button Drop Necklace"],
];

function renderHome() {
  const newest = products.filter((item) => item.isNew && item.category === "necklace" && !item.unlisted).slice(0, 4);
  const sellers = products.filter((item) => item.isBestSeller && item.category === "necklace" && !item.unlisted).slice(0, 4);
  const stickers = products.filter((item) => item.category === "sticker" && !item.unlisted);
  return `
    <section class="hero">
      <div class="hero-copy">
        <h1><img class="wordmark" src="/images/bijulia-wordmark.png" alt="BiJulia"></h1>
      </div>
    </section>
    <section class="scene-band" aria-label="${t("仙女與噴水池")}">
      <img src="/images/fairy-fountain.gif?v=4" alt="${t("仙女在花噴水池旁")}">
      <a class="btn scene-shop" href="/shop/"><img class="shop-rest" src="/images/shop-now.png" alt="Shop now"><img class="shop-hover" src="/images/shop-now-hover.png" alt=""></a>
    </section>
    <section class="section" id="new-in">
      <div class="wrap">
        <div class="section-head"><h2><a href="/shop/?filter=new"><img class="title-mark" src="/images/new-in.png" alt="New In"></a></h2></div>
        ${grid(newest)}
        <p class="more-link"><a class="linkish" href="/shop/?filter=new">${t("查看全部")}</a></p>
      </div>
    </section>
    <section class="section" id="best-sellers">
      <div class="wrap">
        <div class="section-head"><h2>${wordImg("best", "is-title")}</h2></div>
        ${grid(sellers)}
        <p class="more-link"><a class="linkish" href="/shop/?filter=best">${t("查看全部")}</a></p>
      </div>
    </section>
    <section class="section sticker-feature" id="stickers">
      <div class="wrap">
        <div class="section-head">
          <h2>Shell Stickers</h2>
          <p class="lede">${t("三張一組 不可單賣")}</p>
        </div>
        <div class="sticker-stage">${stickers.map(card).join("")}</div>
        <p class="more-link"><a class="linkish" href="/collections/shell-stickers/">${t("看貝殼")}</a></p>
      </div>
    </section>
    <section class="section looks-section" id="looks">
      <div class="wrap">
        <div class="section-head"><h2><a href="/outfit/">${wordImg("outfit", "is-title")}</a></h2></div>
      </div>
      <div class="look-marquee">
        <button class="look-nav look-prev" type="button" aria-label="${t("上一張")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6.5 9 12l5.5 5.5"/></svg></button>
        <div class="look-track">
          ${[false, true].map((hidden) => `
            <div class="look-set"${hidden ? ' aria-hidden="true"' : ""}>
              ${looks.map(([slug, src, name]) => `
                <article class="look">
                  <a class="look-frame" href="/product/${slug}/"${hidden ? ' tabindex="-1"' : ""}>
                    <img src="${src}" alt="${esc(name)}${t("，穿搭")}" class="photo">
                  </a>
                </article>
              `).join("")}
            </div>
          `).join("")}
        </div>
        <button class="look-nav look-next" type="button" aria-label="${t("下一張")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5 15 12l-5.5 5.5"/></svg></button>
      </div>
    </section>
    <a class="about-band" id="about-bijulia" href="/about/">
      <img src="/images/about-gate.jpg" alt="${t("黑色鐵花門的捲草花紋")}">
      <div class="about-copy">
        <h2>${wordImg("about", "is-title")}</h2>
      </div>
    </a>
    <section class="newsletter" id="newsletter">
      <p class="kicker">${t("信件")}</p>
      <p class="lede">${t("新的項鍊上架、消息，或新活動。")}</p>
      <form id="letter-form">
        <input type="email" name="email" required placeholder="${t("電子郵件")}" aria-label="${t("電子郵件")}">
        <button class="btn" type="submit">Subscribe</button>
      </form>
      <p class="form-note fine" id="letter-note"></p>
    </section>
  `;
}

const filterOptions = [
  ["new", `<img class="new-in-mark" src="/images/new-in.png" alt="New In">`],
  ["best", wordImg("best")],
  ["all", wordImg("pieces")],
  ["necklace", wordImg("necklace")],
  ["sticker", wordImg("sticker")],
];

function applyFilter(list, filter) {
  if (!filter || filter === "all") return list;
  if (filter === "new") return list.filter((item) => item.isNew);
  if (filter === "best") return list.filter((item) => item.isBestSeller);
  if (filter === "necklace" || filter === "sticker") return list.filter((item) => item.category === filter);
  return list.filter((item) => item.collection === filter);
}

function applySort(list, sort) {
  const copy = [...list];
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  else if (sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  else if (sort === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
  return copy;
}

function shopHeading(filter) {
  const collection = collectionBySlug(filter);
  if (collection) {
    const shown = collectionCopy(collection);
    return [shown.name, shown.blurb];
  }
  const map = {
    all: ["All pieces", ""],
    new: ["New In", ""],
    best: ["Best Sellers", ""],
    necklace: ["Necklaces", ""],
    sticker: ["Stickers", ""],
  };
  return map[filter] || map.all;
}

function shopTitle(title) {
  if (title === "New In") return `<img class="title-mark" src="/images/new-in.png" alt="New In">`;
  if (title === "All pieces") return wordImg("pieces", "is-title");
  if (title === "Necklaces") return wordImg("necklace", "is-title");
  if (title === "Stickers") return wordImg("sticker", "is-title");
  if (title === "Best Sellers") return wordImg("best", "is-title");
  return esc(title);
}

function renderShop() {
  const filter = params().get("filter") || "all";
  const sort = params().get("sort") || "featured";
  const [title, lede] = shopHeading(filter);
  const list = applySort(applyFilter(products.filter((item) => !item.unlisted), filter), sort);
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "Shop" }])}
      <div class="shop-top">
        <div>
          <h1 class="page-title">${shopTitle(title)}</h1>
          ${lede ? `<p class="fine">${esc(lede)}</p>` : ""}
        </div>
        <div class="shop-controls">
          <label class="sort">${t("幣別")}
            <select data-currency aria-label="${t("幣別")}">
              ${currencies.map((code) => `<option value="${code}"${code === currencyCode() ? " selected" : ""}>${code}</option>`).join("")}
            </select>
          </label>
          <label class="sort">${t("排序")}
            <select data-sort aria-label="${t("排序作品")}">
              <option value="featured"${sort === "featured" ? " selected" : ""}>${t("精選")}</option>
              <option value="price-asc"${sort === "price-asc" ? " selected" : ""}>${t("價格由低到高")}</option>
              <option value="price-desc"${sort === "price-desc" ? " selected" : ""}>${t("價格由高到低")}</option>
              <option value="name"${sort === "name" ? " selected" : ""}>${t("名稱")}</option>
            </select>
          </label>
          <p class="fx-status is-${fxState().status}" role="status" aria-live="polite">${esc(fxStatusText())}</p>
        </div>
      </div>
      <div class="filters" role="tablist" aria-label="Filter shop">
        ${filterOptions.map(([value, label]) => `
          <button class="filter-btn${filter === value ? " is-on" : ""}" type="button" data-filter="${value}" role="tab" aria-selected="${filter === value}">${label}</button>
        `).join("")}
      </div>
      <p class="count-line">${pieceCount(list.length)}</p>
      ${grid(list)}
    </div>
  `;
}

function renderCollections() {
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "Collections" }])}
      <div class="section-head" style="text-align:left">
        <h1 class="page-title">Collections</h1>
        <p class="lede" style="margin-left:0">${t("四組飾品，以及從同一批圖印成的貝殼貼紙。")}</p>
      </div>
      <div class="collection-grid">
        ${collections.map((item) => `
          <a class="tile" href="/collections/${item.slug}/">
            <img src="${item.image}" alt="" class="${fitClass(item)}">
            <span>${esc(item.name)}</span>
          </a>
        `).join("")}
      </div>
    </div>
  `;
}

function renderCollection() {
  const collection = collectionCopy(collectionBySlug(slug));
  if (!collection) return renderNotFound();
  document.title = `${collection.name} — BiJulia`;
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { href: "/collections/", label: "Collections" }, { label: collection.name }])}
      <header class="collection-hero">
        <div>
          <p class="kicker">${t("系列")}</p>
          <h1>${esc(collection.name)}</h1>
          <p>${esc(collection.blurb)}</p>
        </div>
        <img src="${collection.image}" alt="" class="${fitClass(collection)}">
      </header>
      ${grid(productsIn(collection.slug).filter((item) => !item.unlisted))}
    </div>
  `;
}

function related(product) {
  const same = products.filter((item) => !item.unlisted && item.collection === product.collection && item.slug !== product.slug);
  const rest = products.filter((item) => !item.unlisted && item.slug !== product.slug && !same.includes(item));
  return [...same, ...rest].slice(0, 4);
}

function renderProduct() {
  const product = productCopy(productBySlug(slug));
  if (!product) return renderNotFound();
  document.title = `${product.name} — BiJulia`;
  const collection = collectionBySlug(product.collection);
  const specs = product.category === "sticker"
    ? [[t("組數"), t("三張貼紙")], [t("價格"), "NT$50"], [t("製作"), t("少量製作")]]
    : [[t("長度"), product.length], [t("材質"), product.materials], [t("製作"), t("手工，少量製作")]];
  const care = product.category === "sticker" ? "" : t("沒有戴的時候，把項鍊放回鏈袋裡。");
  const shipping = shippingStory("pdp", ntd(site.freeShipping), ntd(site.shippingFee));
  const pictures = product.images && product.images.length ? product.images : [product.image];
  const wornShots = pictures.filter((src) => /worn/i.test(src));
  const galleryShots = pictures.filter((src) => !/worn/i.test(src));
  const tone = product.colors && product.colors.length
    ? (colorById(product, params().get("color")) || product.colors[0])
    : null;
  const toneSold = Boolean(!product.soldOut && tone && tone.soldOut);
  const buyMax = tone && Number.isInteger(tone.stock) ? tone.stock : product.maxQty;
  return `
    <div class="page">
      ${crumbs([
        { href: "/", label: "Home" },
        { href: "/shop/", label: "Shop" },
        { label: product.name },
      ])}
      <article class="pdp">
        <div class="pdp-gallery">
          ${product.colors && product.colors.length
            ? `<img data-color-preview src="${(colorById(product, params().get("color")) || product.colors[0]).image}" alt="${esc(product.name)}${lang === "en" ? ", " : "，"}${esc((colorById(product, params().get("color")) || product.colors[0]).name)}" class="${fitClass(product)}">`
            : (galleryShots.length ? galleryShots : [product.image]).map((src, index) => `<img src="${src}" alt="${esc(product.name)}${index ? t("，穿搭") : ""}" class="${src === product.image ? fitClass(product) : "photo"}">`).join("")}
          ${product.video ? `<video src="${product.video}" poster="${product.poster || product.image}" autoplay muted playsinline preload="auto" controls></video>` : ""}
        </div>
        <div class="pdp-info">
          <p class="kicker">${esc(collection ? collection.name : "")}</p>
          <h1 class="${product.category === "necklace" ? "is-taipei" : ""}">${esc(product.name)}</h1>
          <p class="price">${stickerPrice(product)}</p>
          ${product.unit ? `<p class="fine">${esc(product.unit)}</p>` : ""}
          <div class="desc-wrap">
            <p class="desc">${esc(product.description)}</p>
            ${product.illustration ? `<img class="desc-gif" src="${product.illustration}" alt="">` : ""}
          </div>
          ${colorPicker(product)}
          <dl class="specs">
            ${specs.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}
          </dl>
          ${product.unlisted || product.soldOut ? "" : `
          <div class="qty" data-max="${Math.max(buyMax, 1)}"${toneSold ? " hidden" : ""}>
            <button type="button" data-qty-step="-1" aria-label="${t("減少數量")}">−</button>
            <input data-qty-input value="1" inputmode="numeric" aria-label="${t("數量")}">
            <button type="button" data-qty-step="1" aria-label="${t("增加數量")}">+</button>
          </div>`}
          ${product.unlisted ? `<p class="fine">${t("這件已下架。")}</p>` : `<button class="btn btn-fill${product.soldOut || toneSold ? " is-sold" : ""}" type="button"${product.soldOut || toneSold ? " disabled" : ` data-add="${product.slug}"`}>${product.soldOut || toneSold ? `<img class="sold-out-mark" src="/images/sold-out.png" alt="Sold out">` : "Add to bag"}</button>`}
          ${!product.unlisted && product.soldOut ? `
          <form id="restock" class="restock">
            <p class="fine">${t("這件目前沒有存貨。留下 Gmail，補貨後會寄信通知。")}</p>
            <label class="field"><span>Gmail</span><input name="gmail" type="email" required autocomplete="email" placeholder="name@gmail.com"></label>
            <button class="btn btn-fill" type="submit">${t("補貨後通知")}</button>
            <p class="form-note fine"></p>
          </form>` : ""}
          <details open>
            <summary>${t("細節")}</summary>
            <p>${esc(product.details)}</p>
            ${wornShots.length ? `<div class="detail-photos">${wornShots.map((src) => `<img class="photo" src="${src}" alt="${esc(product.name)}${t("，穿搭")}">`).join("")}</div>` : ""}
          </details>
          <details>
            <summary>${t("運送")}</summary>
            <p>${esc(shipping)}</p>
          </details>
          ${care ? `<details>
            <summary>${t("保養")}</summary>
            <p>${esc(care)}</p>
          </details>` : ""}
        </div>
      </article>
      <section class="related">
        <h2>You may also like</h2>
        ${grid(related(product))}
      </section>
    </div>
  `;
}

function renderCart() {
  const items = store.getCart();
  if (!items.length) {
    return `
      <div class="page">
        <div class="empty">
          <h1><img class="empty-bag-mark" src="/images/your-bag-empty.png" alt="Your bag is empty"></h1>
          <a class="btn" href="/shop/">Continue shopping</a>
        </div>
      </div>
    `;
  }
  const sums = totals();
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "Your bag" }])}
      <h1 class="page-title"><img class="your-bag-mark" src="/images/your-bag.png" alt="Your bag"></h1>
      <div class="bag-layout">
        <div>${items.map((item) => line(item, false)).join("")}</div>
        <aside class="summary">
          <h2>Summary</h2>
          ${summaryMoney(sums)}
          ${chargeSummary(sums)}
          <a class="btn btn-fill" href="/checkout/">Request order</a>
          <p class="fine" style="margin-top:12px">${t("請填寫 Request an order。付款是匯款到工作室銀行帳戶。送出後訂單進到後台，管理者核准才成立，並由工作室寄確認信到你的 Gmail。這個頁面不會扣款，也不會寄信給賣家。")}</p>
        </aside>
      </div>
    </div>
  `;
}

function renderOrderSent() {
  return `
    <div class="page">
      <div class="empty">
        <h1 class="page-title">${t("訂單已送出")}</h1>
        <p>${t("這筆訂單在後台等管理者核准。沒有寄信給賣家。請先匯款到工作室帳戶，核准後才成立，並由工作室寄確認信到你的 Gmail。")}</p>
        <a class="btn" href="/shop/">Back to the shop</a>
      </div>
    </div>
  `;
}

function paymentBlock() {
  const bank = site.bank || {};
  const rows = [
    [t("銀行"), t(bank.name)],
    [t("戶名"), bank.holder],
    [t("帳號"), bank.account],
  ].filter(([, value]) => String(value || "").trim());
  const list = rows.length
    ? `<dl class="pay-account">${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`
    : "";
  return `
    <section class="pay-block">
      <h2>${t("付款方式")}</h2>
      <p>${t("請匯款到工作室的銀行帳戶。這個頁面不會扣款。")}</p>
      ${list}
      <p>${t("姓名、電話、Gmail 和 7-11 店名都要填。送出後訂單進到後台，不會寄信給賣家。管理者核准後，會由工作室寄確認信到這個 Gmail。")}</p>
      <p>${t("請先匯款。管理者在後台核准後，這筆訂單才成立。")}</p>
    </section>
  `;
}

function loadSeven() {
  if (sevenStores) return Promise.resolve(sevenStores);
  if (!sevenLoad) {
    sevenFailed = false;
    sevenLoad = import("./seven.js?v=1").then((mod) => {
      sevenStores = mod.sevenStores;
      sevenValues = new Set(sevenStores.map(([name, address]) => `${name}（${address}）`));
      return sevenStores;
    }).catch((error) => {
      sevenLoad = null;
      sevenFailed = true;
      throw error;
    });
  }
  return sevenLoad;
}

function storeQueryKey(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "").replace(/臺/g, "台");
}

function searchSeven(query) {
  const key = storeQueryKey(query);
  if (!key || !sevenStores) return [];
  const exact = [];
  const starts = [];
  const names = [];
  const rest = [];
  for (let index = 0; index < sevenStores.length; index += 1) {
    const [name, address] = sevenStores[index];
    const nameKey = storeQueryKey(name);
    const addressKey = storeQueryKey(address);
    if (nameKey === key) exact.push(index);
    else if (nameKey.startsWith(key)) starts.push(index);
    else if (nameKey.includes(key)) names.push(index);
    else if (addressKey.includes(key)) rest.push(index);
  }
  return [...exact, ...starts, ...names, ...rest];
}

function clearStorePick() {
  sevenPick.value = "";
  sevenPick.address = "";
  const hidden = document.querySelector('#request-form input[name="store"]');
  const addressEl = document.querySelector(".store-address");
  if (hidden) hidden.value = "";
  if (addressEl) {
    addressEl.hidden = true;
    addressEl.textContent = "";
  }
}

function paintStoreList() {
  const list = document.getElementById("store-list");
  const input = document.getElementById("store-search");
  if (!list || !input) return;
  const key = storeQueryKey(sevenPick.query);
  if (!sevenOpen || !key) {
    list.hidden = true;
    list.innerHTML = "";
    sevenHits = [];
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    return;
  }
  if (!sevenStores) {
    list.hidden = false;
    list.innerHTML = `<li class="store-empty">${esc(t(sevenFailed ? "門市清單沒有載入。" : "門市清單載入中。"))}</li>`;
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
    return;
  }
  const hits = searchSeven(sevenPick.query);
  const more = hits.length > 12;
  sevenHits = hits.slice(0, 12);
  if (sevenActive >= sevenHits.length) sevenActive = 0;
  if (!sevenHits.length) {
    list.hidden = false;
    list.innerHTML = `<li class="store-empty">${esc(t("沒有這間門市。"))}</li>`;
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
    return;
  }
  list.hidden = false;
  list.innerHTML = sevenHits.map((index, order) => {
    const [name, address] = sevenStores[index];
    const on = order === sevenActive;
    return `<li><button type="button" role="option" id="store-opt-${order}" data-store="${index}" aria-selected="${on ? "true" : "false"}"${on ? ' class="is-on"' : ""}><strong>${esc(name)}</strong><span class="fine">${esc(address)}</span></button></li>`;
  }).join("") + (more ? `<li class="store-empty">${esc(t("還有更多，請再輸入。"))}</li>` : "");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-activedescendant", `store-opt-${sevenActive}`);
  const current = document.getElementById(`store-opt-${sevenActive}`);
  if (current) {
    const listRect = list.getBoundingClientRect();
    const itemRect = current.getBoundingClientRect();
    if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
    else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
  }
}

function chooseStore(index) {
  const row = sevenStores && sevenStores[index];
  if (!row) return;
  const [name, address] = row;
  sevenPick.query = name;
  sevenPick.value = `${name}（${address}）`;
  sevenPick.address = address;
  sevenOpen = false;
  const input = document.getElementById("store-search");
  const hidden = document.querySelector('#request-form input[name="store"]');
  const addressEl = document.querySelector(".store-address");
  if (input) input.value = name;
  if (hidden) hidden.value = sevenPick.value;
  if (addressEl) {
    addressEl.hidden = false;
    addressEl.textContent = address;
  }
  paintStoreList();
}

const HOLIDAY_EN = {
  "開國紀念日": "Founding Day",
  "除夕": "Lunar New Year's Eve",
  "春節": "Lunar New Year",
  "和平紀念日": "Peace Memorial Day",
  "兒童節": "Children's Day",
  "清明節": "Tomb-Sweeping Day",
  "勞動節": "Labor Day",
  "端午節": "Dragon Boat Festival",
  "中秋節": "Mid-Autumn Festival",
  "孔子誕辰紀念日/教師節": "Teachers' Day",
  "國慶日": "National Day",
  "臺灣光復暨金門古寧頭大捷紀念日": "Retrocession Day",
  "行憲紀念日": "Constitution Day",
};

function holidayLabel(day) {
  if (day && day.name) return lang === "en" ? (HOLIDAY_EN[day.name] || day.name) : day.name;
  return t("連續假期");
}

function holidayDate(iso) {
  if (!iso) return "";
  if (lang !== "en") {
    const [year, month, day] = iso.split("-");
    return `${year}年${Number(month)}月${Number(day)}日`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Taipei",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${iso}T00:00:00+08:00`));
}

function holidayNoticeHtml() {
  const live = calendarState();
  if (live.status !== "ready") return `<aside class="holiday-note" id="holiday-notice" hidden></aside>`;
  const notice = upcomingHoliday(live.days, calendarToday());
  if (!notice || !notice.holidays.length || !notice.shipFrom || !notice.shipTo) {
    return `<aside class="holiday-note" id="holiday-notice" hidden></aside>`;
  }
  const lines = notice.holidays.map((day) => `<li>${esc(holidayLabel(day))} · ${esc(holidayDate(day.date))}</li>`).join("");
  const ship = `${esc(holidayDate(notice.shipFrom))} ${t("至")} ${esc(holidayDate(notice.shipTo))}`;
  const source = live.source ? t(live.source) : t("行政院人事行政總處 中華民國政府行政機關辦公日曆表");
  const updated = live.fetchedAt ? placeStamp(live.fetchedAt) : "";
  return `<aside class="holiday-note" id="holiday-notice">
    <p class="holiday-kicker"><svg class="holiday-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3" width="13" height="11.5" fill="none" stroke="currentColor" stroke-width="1"></rect><path d="M1.5 6.5h13M5 1.5v3M11 1.5v3" fill="none" stroke="currentColor" stroke-width="1"></path></svg>${esc(t("假日出貨提醒"))}</p>
    <p class="fine">${esc(t("未來七天內有國定假日或連續假期。"))}</p>
    <ul class="holiday-days">${lines}</ul>
    <p class="fine">${esc(t("付款確認後 1–3 個工作日出貨。"))}</p>
    <p class="fine">${esc(t("若今天確認付款，預計出貨日是"))} ${ship}.</p>
    <p class="fine holiday-meta">${esc(t("資料來源"))}: ${esc(source)}${updated ? ` · ${esc(t("最後讀取時間"))} ${esc(updated)}` : ""}</p>
  </aside>`;
}

function paintHolidayNotice() {
  const box = document.getElementById("holiday-notice");
  if (!box) return;
  box.outerHTML = holidayNoticeHtml();
}

function renderCheckout() {
  if (params().get("sent") === "1") return renderOrderSent();
  const items = store.getCart();
  if (!items.length) {
    return `
      <div class="page">
        <div class="empty">
          <h1>Nothing to request</h1>
          <p class="fine">${t("購物袋是空的。")}</p>
          <a class="btn" href="/shop/">Return to the shop</a>
        </div>
      </div>
    `;
  }
  const sums = totals();
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { href: "/cart/", label: "Your bag" }, { label: "Request" }])}
      <h1 class="page-title">Request an order</h1>
      ${paymentBlock()}
      <div class="checkout-due">
        ${summaryMoney(sums)}
        ${chargeSummary(sums)}
      </div>
      <form id="request-form" style="max-width:440px">
          <label class="field"><span>${t("姓名")}</span><input name="name" required autocomplete="name"></label>
          <label class="field"><span>${t("電話")}</span><input name="phone" type="tel" required inputmode="numeric" autocomplete="tel" placeholder="0912345678"></label>
          <label class="field"><span>Gmail</span><input name="gmail" type="email" required autocomplete="email" placeholder="name@gmail.com"></label>
          <label class="field store-field">
            <span>${t("7-11 店名")}</span>
            <div class="store-combo">
              <input id="store-search" type="search" role="combobox" autocomplete="off" spellcheck="false" aria-autocomplete="list" aria-expanded="false" aria-controls="store-list" aria-required="true" placeholder="${t("輸入店名或地址")}" value="${esc(sevenPick.query)}">
              <ul id="store-list" class="store-list" role="listbox" hidden></ul>
            </div>
            <p class="fine store-address"${sevenPick.address ? "" : " hidden"}>${esc(sevenPick.address)}</p>
            <input type="hidden" name="store" value="${esc(sevenPick.value)}">
          </label>
          ${holidayNoticeHtml()}
          <button class="btn btn-fill" type="submit">${t("送出")}</button>
          <p class="form-note fine" id="request-note"></p>
      </form>
    </div>
  `;
}

function outfitShots() {
  const extra = uploadedOutfits
    .filter((row) => row.listed !== false && row.image)
    .map((row) => [row.slug || "", row.image, row.name || "Outfit"]);
  return looks.concat(extra);
}

function outfitGridHtml() {
  return `<div class="outfit-grid">
    ${outfitShots().map(([slug, src, name]) => {
      const image = `<img src="${esc(src)}" alt="${esc(name)}${t("，穿搭")}" class="photo">`;
      const label = esc(name);
      if (!slug) {
        return `<article class="outfit-shot">
          <div class="outfit-frame">${image}</div>
          <p class="outfit-name is-taipei">${label}</p>
        </article>`;
      }
      return `<article class="outfit-shot">
        <a class="outfit-frame" href="/product/${esc(slug)}/">
          ${image}
        </a>
        <a class="outfit-name is-taipei" href="/product/${esc(slug)}/">${label}</a>
      </article>`;
    }).join("")}
  </div>`;
}

function renderOutfit() {
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "Outfits" }])}
      <h1 class="page-title">${wordImg("outfit", "is-title")}</h1>
      <div class="about-panel">${outfitGridHtml()}</div>
    </div>
  `;
}

function igGrid(items) {
  return `<div class="ig-grid">${items.map((item) => `
    <a class="ig-cell" href="${esc(item.href)}" target="_blank" rel="noopener noreferrer">
      <img class="photo" src="${esc(item.image)}" alt="">
    </a>
  `).join("")}</div>`;
}

function placeStatusLabel(status) {
  if (status === "OPERATIONAL") return t("營業中");
  if (status === "CLOSED_TEMPORARILY") return t("暫停營業");
  if (status === "CLOSED_PERMANENTLY") return t("已結束營業");
  return "";
}

function placeStamp(value) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return "";
  return taipeiStamp(time);
}

function consignmentPanel() {
  const live = placeState();
  const place = live.status === "ready" ? live.place : null;
  const name = place && place.name ? place.name : "Sugar Needle";
  const address = place && place.address ? place.address : t(site.consignmentAddress);
  const maps = place && place.mapsUrl ? place.mapsUrl : site.consignmentMap;
  const hours = place && place.hours && place.hours.length ? place.hours : [t(site.consignmentHours)];
  const status = place ? placeStatusLabel(place.businessStatus) : "";
  const meta = live.status === "ready" && live.fetchedAt
    ? `${t("資料來源：Google Places API")} · ${t("最後讀取時間")} ${placeStamp(live.fetchedAt)}`
    : live.status === "error"
      ? t("Google 地圖暫時讀不到，先顯示工作室記下的地址與時間。")
      : t("正在讀取 Google 地圖上的店家資料。");
  return `
    <p class="lede">Consignment at <a class="linkish" href="${site.consignment}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>, ${esc(site.consignmentHandle)}.</p>
    <p class="consign-address"><a class="linkish" href="${esc(maps)}" target="_blank" rel="noopener noreferrer">${esc(address)}</a></p>
    <div class="consign-hours">${hours.map((line) => `<p class="fine">${esc(line)}</p>`).join("")}</div>
    ${status ? `<p class="fine">${esc(status)}</p>` : ""}
    <p class="fine consign-meta" role="status">${esc(meta)}</p>
    ${place ? `<p class="gmp-attribution" translate="no">Google Maps</p>` : ""}
    <div class="consign-map">
      <iframe title="Sugar Needle" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${encodeURIComponent(site.consignmentAddress)}&z=17&output=embed"></iframe>
    </div>
    ${igGrid(site.consignmentPosts || [])}
  `;
}

function refreshConsignment() {
  if (page !== "about") return;
  const section = document.getElementById("consignment");
  if (!section) return;
  const title = section.querySelector(".page-title");
  section.innerHTML = `${title ? title.outerHTML : ""}${consignmentPanel()}`;
}

function instagramPanel() {
  return `
    <section class="ig-profile">
      <div class="ig-head">
        <img class="ig-avatar photo" src="/images/logo.png" alt="">
        <div>
          <p class="ig-name">BiJulia</p>
          <a class="linkish" href="${site.instagram}" target="_blank" rel="noopener noreferrer">${esc(site.instagramHandle)}</a>
          <p class="fine">Based in Taipei. DM for purchase.</p>
        </div>
      </div>
      ${igGrid(site.instagramPosts || [])}
    </section>
  `;
}

function renderAbout() {
  const part = params().get("part");
  if (part === "outfit") {
    location.replace("/outfit/");
    return `<div class="page"></div>`;
  }
  if (part === "consignment") {
    location.replace("/about/#consignment");
    return `<div class="page"></div>`;
  }
  if (part === "ig") {
    location.replace("/customer-care/#contact");
    return `<div class="page"></div>`;
  }
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "About" }])}
      <h1 class="page-title">${wordImg("about", "is-title")}</h1>
      <section class="about-block" id="consignment">
        <h2 class="page-title">${wordImg("consignment", "is-title")}</h2>
        ${consignmentPanel()}
      </section>
      <div class="about-panel about-gate"><div class="split"><img src="/images/about-gate.jpg" alt="${t("黑色鐵花門的捲草花紋")}"></div></div>
    </div>
  `;
}

function renderCare() {
  return `
    <div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: "Customer Care" }])}
      <h1 class="page-title">${wordImg("care", "is-title")}</h1>
      <p class="fine" style="max-width:48ch;margin:8px 0 12px">${t("這是一間小工作室。需要人回答的時候，請到 Instagram 私訊。")}</p>
      <section class="care-block" id="shipping">
        <h2 class="page-title">${wordImg("shipping", "is-title")}</h2>
        <p>${shippingStory("care", ntd(site.freeShipping), ntd(site.shippingFee))}</p>
      </section>
      <section class="care-block" id="returns">
        <h2 class="page-title">${wordImg("returns", "is-title")}</h2>
        <p>${t("未穿過的項鍊可在 7 天內退回，請放回原來的袋子。貼紙只有完全未使用才能退。寄回之前請先到 Instagram 私訊告訴我們。")}</p>
      </section>
      <section class="care-block" id="care">
        <h2 class="page-title">${wordImg("jewelry", "is-title")}</h2>
        <p>${t("沒有戴的時候，把項鍊放回鏈袋裡。")}</p>
      </section>
      <section class="care-block" id="contact">
        <h2 class="page-title">${wordImg("contact", "is-title")}</h2>
        <p>${lang === "en"
          ? `For an order or a repair, send an Instagram message to <a class="linkish" href="${site.instagram}">${esc(site.instagramHandle)}</a>.`
          : `訂單或修理，請到 Instagram 私訊 <a class="linkish" href="${site.instagram}">${esc(site.instagramHandle)}</a>。`}</p>
        <p>Consignment at <a class="linkish" href="${site.consignment}" target="_blank" rel="noopener noreferrer">${esc(site.consignmentHandle)}</a>.</p>
        ${instagramPanel()}
      </section>
    </div>
  `;
}

function configBanner() {
  if (auth.isConfigured()) return "";
  return `<div class="account-banner" role="status">${t("尚未接上 BiJulia 的 Supabase。需要環境變數 SUPABASE_URL 與 SUPABASE_ANON_KEY。這個畫面沒有讀取或寫入任何帳號。")}</div>`;
}

function accountView() {
  const value = params().get("view");
  if (value === "register" || value === "admin" || value === "forgot" || value === "reset") return value;
  return "login";
}

function passwordField(name, label, autocomplete, fresh = false) {
  return `<label class="field password-field"><span>${label}</span><span class="password-wrap"><input name="${name}" type="password" required autocomplete="${autocomplete}"${fresh ? ' minlength="6"' : ""}><button class="password-toggle" type="button" data-toggle-password aria-pressed="false">${t("顯示")}</button></span></label>`;
}

function authFormSelector(mode = loginUi.mode) {
  if (mode === "register") return "#register-form";
  if (mode === "forgot") return "#forgot-form";
  if (mode === "reset") return "#reset-form";
  return "#login-form";
}

function passwordReady(value) {
  return String(value || "").length >= 6;
}

function paintPasswordHints(form) {
  if (!form) return;
  const password = form.querySelector('input[name="password"]');
  const confirm = form.querySelector('input[name="confirm"]');
  const passwordHint = form.querySelector("#password-hint, #reset-password-hint");
  const confirmHint = form.querySelector("#confirm-hint, #reset-confirm-hint");
  if (passwordHint && password) {
    passwordHint.textContent = !password.value
      ? ""
      : passwordReady(password.value)
        ? t("密碼符合規則。")
        : t("密碼至少要六個字。");
  }
  if (confirmHint && confirm) {
    confirmHint.textContent = !confirm.value
      ? ""
      : password && confirm.value === password.value
        ? ""
        : t("兩次密碼不一樣。");
  }
}

function accountSwitch(view) {
  const link = (key, href, label) => `<a href="${href}"${view === key ? ' class="is-on" aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="account-switch" aria-label="${t("帳戶")}">
    ${link("login", "/account/", "Login")}
    ${link("register", "/account/?view=register", t("註冊")).replace("<a ", "<a data-open-register ")}
    ${link("admin", "/account/?view=admin", t("核准訂單"))}
  </nav>`;
}

function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return esc(value);
  return esc(date.toLocaleString(lang === "en" ? "en-GB" : "zh-Hant", { hour12: false }));
}

function purchaseHtml(history) {
  if (!Array.isArray(history) || !history.length) return t("尚無");
  return history.map((order) => {
    const when = order && order.at ? formatWhen(order.at) : "";
    const items = Array.isArray(order && order.items)
      ? order.items.map((item) => `${esc(item.name || "")} × ${esc(item.qty || "")}`).join("、")
      : "";
    return `${when} ${items}`.trim();
  }).join("<br>");
}

function profileDl(profile, previewRole) {
  const row = (label, value) => `<dt>${label}</dt><dd>${value}</dd>`;
  if (!profile) {
    return `<dl class="profile-dl">
      ${row(t("顧客編號"), "—")}
      ${row(t("姓名 / 電話"), "—")}
      ${row(t("電子郵件 / 地址"), "—")}
      ${row(t("會員等級"), "—")}
      ${row(t("角色"), previewRole)}
      ${row(t("購買紀錄"), t("尚無"))}
      ${row(t("建立時間"), "—")}
    </dl>`;
  }
  return `<dl class="profile-dl">
    ${row(t("顧客編號"), esc(profile.id))}
    ${row(t("姓名 / 電話"), `${esc(profile.name || "—")} / ${esc(profile.phone || "—")}`)}
    ${row(t("電子郵件 / 地址"), `${esc(profile.email || "—")} / ${esc(profile.address || "—")}`)}
    ${row(t("會員等級"), esc(t(profile.tier === "高級" || profile.tier === "一般會員" ? profile.tier : "一般顧客")))}
    ${row(t("角色"), roleLabel(profile.role))}
    ${row(t("購買紀錄"), purchaseHtml(profile.purchase_history))}
    ${row(t("建立時間"), formatWhen(profile.created_at))}
  </dl>`;
}

function logoutButton() {
  return `<div class="account-actions"><button class="btn" type="button" data-logout>${t("登出")}</button></div>`;
}

function authForms() {
  return `
        <form id="login-form" class="account-form">
          <label class="field"><span>${t("電子郵件")}</span><input name="email" type="email" required autocomplete="email"></label>
          ${passwordField("password", t("密碼"), "current-password")}
          <button class="btn btn-fill" type="submit">Login</button>
          <p class="fine auth-switch"><a href="/account/?view=forgot" data-open-forgot>${t("忘記密碼")}</a></p>
          <a class="btn" href="/account/?view=register" data-open-register>${t("註冊")}</a>
          <p class="form-note fine" id="login-note" role="status"></p>
        </form>
        <form id="register-form" class="account-form" hidden>
          <label class="field"><span>${t("姓名")}</span><input name="name" required autocomplete="name"></label>
          <label class="field"><span>${t("電話")}</span><input name="phone" type="tel" required inputmode="numeric" autocomplete="tel" placeholder="0912345678"></label>
          <label class="field"><span>${t("電子郵件")}</span><input name="email" type="email" required autocomplete="email"></label>
          ${passwordField("password", t("密碼"), "new-password", true)}
          <p class="fine password-rule">${t("密碼至少要六個字。")}</p>
          <p class="fine password-hint" id="password-hint" role="status"></p>
          ${passwordField("confirm", t("再輸入一次密碼"), "new-password", true)}
          <p class="fine password-hint" id="confirm-hint" role="status"></p>
          <button class="btn btn-fill" type="submit">${t("註冊")}</button>
          <a class="btn" href="/account/" data-show-login>Login</a>
          <p class="form-note fine" id="register-note" role="status"></p>
        </form>
        <form id="forgot-form" class="account-form" hidden>
          <p class="fine">${t("輸入註冊時的電子郵件。如果這個信箱有帳號，會寄重設密碼的信。")}</p>
          <label class="field"><span>${t("電子郵件")}</span><input name="email" type="email" required autocomplete="email"></label>
          <button class="btn btn-fill" type="submit">${t("寄重設信")}</button>
          <a class="btn" href="/account/" data-show-login>Login</a>
          <p class="form-note fine" id="forgot-note" role="status"></p>
        </form>
        <form id="reset-form" class="account-form" hidden>
          <p class="fine">${t("請設定新密碼。")}</p>
          ${passwordField("password", t("密碼"), "new-password", true)}
          <p class="fine password-rule">${t("密碼至少要六個字。")}</p>
          <p class="fine password-hint" id="reset-password-hint" role="status"></p>
          ${passwordField("confirm", t("再輸入一次密碼"), "new-password", true)}
          <p class="fine password-hint" id="reset-confirm-hint" role="status"></p>
          <button class="btn btn-fill" type="submit">${t("儲存新密碼")}</button>
          <p class="form-note fine" id="reset-note" role="status"></p>
        </form>`;
}

function authPageMode() {
  if (auth.isRecovering() || accountView() === "reset") return "reset";
  if (accountView() === "register") return "register";
  if (accountView() === "forgot") return "forgot";
  return "login";
}

function renderAuthPage() {
  const mode = authPageMode();
  const title = mode === "register" ? t("註冊") : mode === "forgot" ? t("忘記密碼") : mode === "reset" ? t("重設密碼") : "Login";
  return `<div class="page auth-page">
    ${crumbs([{ href: "/", label: "Home" }, { label: title }])}
    <h1 class="page-title">${title}</h1>
    ${configBanner()}
    <div id="account-auth">${authForms()}</div>
  </div>`;
}

function renderLogin() {
  return renderAuthPage();
}

function renderRegister() {
  return renderAuthPage();
}

function isStaffProfile(profile = auth.getProfile()) {
  return profile?.role === "super_admin" || profile?.role === "administrator";
}

function isContentEditor(profile = auth.getProfile()) {
  return profile?.role === "content_editor";
}

function roleLabel(role) {
  if (role === "super_admin") return tx("最高管理者", "Super Admin");
  if (role === "administrator") return tx("管理者", "Administrator");
  if (role === "content_editor") return tx("內容編輯", "Content Editor");
  return t("顧客");
}

function roleChoices(row) {
  if (auth.getProfile()?.role !== "super_admin") return roleLabel(row.role);
  const current = row.role === "administrator" || row.role === "content_editor" ? row.role : "customer";
  const choice = (value, label) => {
    const on = current === value;
    return `<button class="tier-choice${on ? " is-on" : ""}" type="button" data-set-role="${esc(row.id || "")}" data-role-value="${value}"${on ? " disabled" : ""}>${label}</button>`;
  };
  return `<span class="tier-choices">${choice("customer", t("顧客"))}${choice("content_editor", tx("內容編輯", "Content Editor"))}${choice("administrator", tx("管理者", "Administrator"))}</span>`;
}

function tierChoices(row) {
  const tier = row.tier === "高級" || row.tier === "一般會員" ? row.tier : "一般顧客";
  const choice = (value) => {
    const on = tier === value;
    return `<button class="tier-choice${on ? " is-on" : ""}" type="button" data-set-tier="${esc(row.id || "")}" data-tier-value="${value}"${on ? " disabled" : ""}>${t(value)}</button>`;
  };
  return `<span class="tier-choices">${choice("一般顧客")}${choice("一般會員")}${choice("高級")}</span>`;
}

function peopleTable(rows, emptyLabel = t("沒有資料")) {
  const head = `<tr>
    <th>${t("顧客編號")}</th><th>${t("姓名 / 電話")}</th><th>${t("電子郵件 / 地址")}</th><th>${t("會員等級")}</th><th>${t("角色")}</th><th>${t("購買紀錄")}</th><th>${t("建立時間")}</th>
  </tr>`;
  const body = rows.length
    ? rows.map((row) => `<tr>
        <td>${esc(row.id || "")}</td>
        <td>${esc(row.name || "—")} / ${esc(row.phone || "—")}</td>
        <td>${esc(row.email || "—")} / ${esc(row.address || "—")}</td>
        <td>${tierChoices(row)}</td>
        <td>${roleChoices(row)}</td>
        <td>${purchaseHtml(row.purchase_history)}</td>
        <td>${formatWhen(row.created_at)}</td>
      </tr>`).join("")
    : `<tr><td colspan="7">${esc(emptyLabel)}</td></tr>`;
  return `<div class="account-table-wrap"><table class="account-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function renderAdmin(profile) {
  if (!profile) {
    return `<div class="page">
      ${crumbs([{ href: "/", label: "Home" }, { label: t("核准") }])}
      <h1 class="page-title">${t("核准訂單")}</h1>
      ${accountSwitch("admin")}
      ${configBanner()}
      <p class="account-copy">${t("顧客註冊後就是顧客，不用驗證信箱，也不用核准帳號。管理者只核准訂單，也可以調整會員等級、修改存貨，以及上傳新商品。一般顧客沒有會員優惠。一般會員在社群分享商品後，下次免運。高級會員是買過三次的客人，作品 9 折，而且免運。")}${esc(site.email)}${t(" 註冊後就是管理者。不會寄信給賣家。核准訂單後會打開 Gmail 確認信。寄出後再手動放進訂單紀錄。")}</p>
      <p class="fine">${t("現在沒有管理者登入，所以沒有訂單。")}</p>
    </div>`;
  }
  return `<div class="page">
    ${crumbs([{ href: "/", label: "Home" }, { label: t("核准") }])}
    <h1 class="page-title">${t("核准訂單")}</h1>
    ${studioNav("orders")}
    ${configBanner()}
    <p class="account-copy">${t("顧客註冊後就是顧客，不用驗證信箱，也不用核准帳號。管理者只核准訂單。待核准的訂單列在下面，核准後才成立。接著打開 Gmail 寄確認信。確認已寄出後，再手動放進訂單紀錄。顧客名單裡可以直接改會員等級。下面也可以改存貨，或上傳一張照片加上新商品。不會寄信給賣家。")}</p>
    <p class="fine">${t("登入身分：")}${esc(profile.email || "")}${profile.role === "super_admin" ? t("，最高管理者。") : t("，管理者。")}</p>
    <p class="form-note fine" id="admin-note" role="status"></p>
    <div id="admin-lists"><p class="fine">${t("讀取中。")}</p></div>
    <section class="account-section"><h2>${t("我的訂單")}</h2><div id="my-orders"><p class="fine">${t("讀取中。")}</p></div></section>
    ${logoutButton()}
  </div>`;
}

function studioNav(current) {
  const link = (key, href, label) => `<a href="${href}"${current === key ? ' class="is-on" aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="account-switch" aria-label="${t("後台")}">
    ${link("orders", "/account/?view=admin", t("核准訂單"))}
    ${link("overview", "/account/?view=overview", t("總覽"))}
  </nav>`;
}

const overviewState = { preset: "month", start: "", end: "", error: "", loadedAt: 0, rows: [], profiles: [] };

function syncOverviewRange() {
  if (overviewState.preset === "custom") return;
  const range = presetRange(overviewState.preset);
  overviewState.start = range.start;
  overviewState.end = range.end;
}

function pieceLabel(row) {
  const product = row && row.slug ? products.find((item) => item.slug === row.slug) : null;
  if (product) return productCopy(product).name;
  if (row && row.name) return row.name;
  return t("未分類");
}

function membershipName(key) {
  if (key === "member") return tx("一般會員", "Member");
  if (key === "premium") return tx("高級", "Premium");
  return tx("一般顧客", "Customer");
}

function membershipShare(count, total) {
  if (!total) return "0%";
  const value = (count / total) * 100;
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

function chartEmpty(message) {
  return `<p class="fine">${esc(message)}</p>`;
}

function barChart(rows) {
  if (!rows.length || rows.every((row) => !row.amount)) return chartEmpty(t("這個範圍沒有已核准的銷售。"));
  const max = Math.max(...rows.map((row) => row.amount), 1);
  return `<ul class="bar-list">${rows.map((row) => {
    const label = pieceLabel(row);
    const width = Math.max(0, (row.amount / max) * 100);
    return `<li><span class="bar-name">${esc(label)}</span><span class="bar-track" aria-hidden="true"><i style="width:${width.toFixed(1)}%"></i></span><span class="bar-amount">${esc(ntd(row.amount))}</span><span class="sr-only">${esc(label)} ${esc(ntd(row.amount))}</span></li>`;
  }).join("")}</ul>`;
}

function pieChart(slices) {
  const rows = Array.isArray(slices) ? slices : [];
  const total = rows.reduce((sum, slice) => sum + slice.count, 0);
  if (!total) return chartEmpty(t("沒有資料。"));
  const colors = { customer: "#d4d4d4", member: "#7a7a7a", premium: "#111111" };
  let angle = -Math.PI / 2;
  const paths = rows.map((slice) => {
    if (!slice.count) return "";
    const portion = slice.count / total;
    const label = `${membershipName(slice.key)} ${slice.count} (${membershipShare(slice.count, total)})`;
    if (portion >= 0.999) {
      return `<circle cx="110" cy="110" r="88" fill="${colors[slice.key]}"><title>${esc(label)}</title></circle>`;
    }
    const next = angle + portion * Math.PI * 2;
    const arc = (value) => `${(110 + 88 * Math.cos(value)).toFixed(2)} ${(110 + 88 * Math.sin(value)).toFixed(2)}`;
    const d = `M 110 110 L ${arc(angle)} A 88 88 0 ${portion > 0.5 ? 1 : 0} 1 ${arc(next)} Z`;
    const path = `<path d="${d}" fill="${colors[slice.key]}"><title>${esc(label)}</title></path>`;
    angle = next;
    return path;
  }).join("");
  const legend = rows.map((slice) => `<li><i style="background:${colors[slice.key]}"></i>${esc(membershipName(slice.key))} ${slice.count} · ${esc(membershipShare(slice.count, total))}</li>`).join("");
  return `<div class="pie-wrap"><svg class="chart pie" viewBox="0 0 220 220" role="img">${paths}</svg><ul class="chart-legend">${legend}</ul></div>`;
}

function lineChart(points) {
  if (!points.length || points.every((point) => !point.amount)) return chartEmpty(t("這個範圍沒有已核准的銷售。"));
  const width = 640;
  const height = 260;
  const pad = { l: 64, r: 16, t: 16, b: 36 };
  const max = Math.max(...points.map((point) => point.amount), 1);
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const coords = points.map((point, index) => {
    const x = pad.l + index * step;
    const y = pad.t + innerH - (point.amount / max) * innerH;
    return { ...point, x, y };
  });
  const d = coords.map((point, index) => `${index ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const guides = [0, 0.5, 1].map((part) => {
    const y = pad.t + innerH - part * innerH;
    return `<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" stroke="#e6e6e6"></line><text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#777">${Math.round(max * part).toLocaleString("en-US")}</text>`;
  }).join("");
  const dots = coords.map((point) => `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3" fill="#111"><title>${esc(point.day)} ${esc(ntd(point.amount))}</title></circle>`).join("");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const labels = `<text x="${first.x.toFixed(1)}" y="${height - 10}" font-size="11" fill="#777">${esc(first.day.slice(5))}</text><text x="${last.x.toFixed(1)}" y="${height - 10}" text-anchor="end" font-size="11" fill="#777">${esc(last.day.slice(5))}</text>`;
  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img">${guides}<path d="${d}" fill="none" stroke="#111" stroke-width="1.5"></path>${dots}${labels}</svg>`;
}

function taipeiStamp(time) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(time));
  const get = (type) => parts.find((part) => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

function stockAlerts() {
  const items = [];
  products.forEach((product) => {
    if (product.unlisted) return;
    const href = productHref(product);
    if (product.colors && product.colors.some((color) => Number.isInteger(color.stock))) {
      product.colors.forEach((color) => {
        if (!Number.isInteger(color.stock)) return;
        if (color.stock === 0) items.push(`<a href="${href}">${esc(tx(`${product.name} ${color.name} 已售完。`, `${product.name} ${color.name} is sold out.`))}</a>`);
        else if (color.stock <= 3) items.push(`<a href="${href}">${esc(tx(`${product.name} ${color.name} 剩下 ${color.stock}。`, `${product.name} ${color.name} has ${color.stock} left.`))}</a>`);
      });
      return;
    }
    if (Number.isInteger(product.stock) && product.stock > 0 && product.stock <= 3) {
      items.push(`<a href="${href}">${esc(tx(`${product.name} 剩下 ${product.stock}。`, `${product.name} has ${product.stock} left.`))}</a>`);
      return;
    }
    if ((Number.isInteger(product.stock) && product.stock === 0) || product.soldOut) {
      items.push(`<a href="${href}">${esc(tx(`${product.name} 已售完。`, `${product.name} is sold out.`))}</a>`);
    }
  });
  return items;
}

function overviewBody(report) {
  const updated = overviewState.loadedAt ? taipeiStamp(overviewState.loadedAt) : "—";
  const kpis = [
    [t("總銷售額"), ntd(report.sales), t("已核准訂單的商品金額加總，不含運費，依核准日期篩選。")],
    [t("已核准訂單數"), String(report.approvedCount), t("每張已核准訂單只算一次，依核准日期篩選。")],
    [t("平均訂單金額"), ntd(report.average), t("總銷售額除以已核准訂單數。沒有訂單時是 NT$0。")],
    [t("售出件數"), String(report.units || 0), t("已核准訂單裡的商品數量加總。沒有訂單時是 0。")],
    [t("待審核訂單"), String(report.pendingCount), t("仍在等待核准的訂單，依訂單建立日期篩選。")],
  ];
  const skipped = report.skipped
    ? `<p class="fine">${esc(tx(`${report.skipped} 筆已核准訂單沒有核准時間，所以沒有算進銷售。`, `${report.skipped} approved orders have no approval time, so they are not included in sales.`))}</p>`
    : "";
  const alerts = stockAlerts();
  if (report.waiting) {
    alerts.unshift(`<a href="/account/?view=admin">${esc(tx(`${report.waiting} 筆訂單等待核准。`, `${report.waiting} ${report.waiting === 1 ? "order is" : "orders are"} waiting for approval.`))}</a>`);
  }
  const alertHtml = alerts.length
    ? `<ul class="alert-list">${alerts.map((item) => `<li>${item}</li>`).join("")}</ul>`
    : `<p class="fine">${t("目前沒有需要處理的事。")}</p>`;
  const trendNote = report.trendMode === "month"
    ? t("區間超過 90 天，依月份加總。金額不含運費。")
    : report.trendMode === "week"
      ? t("區間超過 31 天，依週加總。金額不含運費。")
      : t("依台北時間的核准日，把不含運費的銷售連成一天一天。");
  return `${skipped}
    <div class="kpi-grid">
      ${kpis.map(([label, value, note]) => `<article class="kpi"><span>${esc(label)}</span><strong title="${esc(note)}">${esc(value)}</strong><p class="fine">${esc(note)}</p></article>`).join("")}
    </div>
    <section class="chart-block"><h2>${t("分類銷售")}</h2><p class="fine">${t("每一種項鍊各一條，貼紙另外一條。金額用下單時存下的價格，不含運費。")}</p>${barChart(report.categories)}</section>
    <section class="chart-block"><h2>${t("顧客會員等級分布")}</h2><p class="fine">${t("所選期間內有已確認付款訂單的顧客，依目前會員等級計算。同一位顧客只算一次。")}</p>${pieChart(report.membership)}</section>
    <section class="chart-block"><h2>${t("銷售趨勢")}</h2><p class="fine">${trendNote}</p>${lineChart(report.trend)}</section>
    <section class="chart-block"><h2>${t("需要處理")}</h2><p class="fine">${t("現在工作室要處理的事，不受上面的日期限制。")}</p>${alertHtml}</section>
    <p class="fine overview-updated">${t("最後更新")} ${esc(updated)}</p>`;
}

function renderOverview(profile) {
  syncOverviewRange();
  const presets = [
    ["today", t("今天")],
    ["7", t("近 7 天")],
    ["30", t("近 30 天")],
    ["month", t("本月")],
    ["all", t("全部時間")],
  ];
  const body = profile
    ? `<div id="overview-body"><p class="fine">${t("讀取中。")}</p></div>`
    : `<p class="fine">${t("現在沒有管理者登入，所以沒有訂單。")}</p>`;
  return `<div class="page overview">
    ${crumbs([{ href: "/", label: "Home" }, { label: t("總覽") }])}
    <h1 class="page-title">${t("營運數據")}</h1>
    <p class="overview-kicker">${t("銷售與營運分析")}</p>
    ${profile ? studioNav("overview") : ""}
    ${configBanner()}
    <form class="overview-filter" id="overview-filter">
      <label>${t("開始日期")}<input id="overview-start" name="start" type="date" value="${esc(overviewState.start)}"></label>
      <label>${t("結束日期")}<input id="overview-end" name="end" type="date" value="${esc(overviewState.end)}"></label>
      <button class="btn" type="submit">${t("套用篩選")}</button>
      <button class="btn" type="button" data-overview="reset">${t("重設篩選")}</button>
      <button class="btn" type="button" data-overview="refresh">${t("重新整理")}</button>
    </form>
    <p class="form-note fine" id="overview-error" role="alert">${overviewState.error === "range" ? esc(t("開始日期要早於結束日期。")) : ""}</p>
    <div class="overview-presets">
      ${presets.map(([key, label]) => `<button type="button" data-overview="${key}"${overviewState.preset === key ? ' class="is-on"' : ""}>${label}</button>`).join("")}
    </div>
    ${body}
  </div>`;
}

let overviewLoad = 0;
async function loadOverview() {
  const box = document.getElementById("overview-body");
  if (!box) return;
  const token = ++overviewLoad;
  const [orders, profiles] = await Promise.all([auth.listDashboardOrders(), auth.listDashboardProfiles()]);
  if (token !== overviewLoad) return;
  const current = document.getElementById("overview-body");
  if (!current) return;
  if (!orders.ok) {
    current.innerHTML = `<p class="fine">${esc(orders.message || t("讀不到訂單。"))}</p>`;
    return;
  }
  if (!profiles.ok) {
    current.innerHTML = `<p class="fine">${esc(profiles.message || t("讀不到會員資料。"))}</p>`;
    return;
  }
  overviewState.rows = orders.rows;
  overviewState.profiles = profiles.rows;
  overviewState.loadedAt = Date.now();
  paintOverview();
}

function paintOverview() {
  const box = document.getElementById("overview-body");
  if (!box) return;
  const report = analyze(overviewState.rows, overviewState, products, overviewState.profiles);
  box.innerHTML = overviewBody(report);
}

function applyOverviewDates(start, end, preset) {
  if (start && end && start > end) {
    overviewState.error = "range";
    overviewState.preset = "custom";
    const note = document.getElementById("overview-error");
    if (note) note.textContent = t("開始日期要早於結束日期。");
    return;
  }
  overviewState.error = "";
  overviewState.start = start;
  overviewState.end = end;
  overviewState.preset = preset;
  renderMain();
  refreshChrome();
}

function tierSentence(profile) {
  if (profile?.tier === "高級") return t("你是高級會員。買過三次，作品 9 折，而且免運。");
  if (profile?.tier === "一般會員") return t("你是一般會員。在社群分享商品後，下次免運。");
  return t("你是一般顧客，沒有會員優惠。");
}

function renderEditor(profile) {
  return `<div class="page">
    ${crumbs([{ href: "/", label: "Home" }, { label: t("Outfit") }])}
    <h1 class="page-title">${t("Outfit")}</h1>
    ${configBanner()}
    <p class="account-copy">${t("你是內容編輯，負責 Outfit，也可以買東西。不能改商品、存貨或別人的訂單，也不能看總覽或其他人的資料。")}</p>
    <p class="fine">${t("登入身分：")}${esc(profile.email || "")}${t("，內容編輯。")}</p>
    <p class="form-note fine" id="admin-note" role="status"></p>
    <div id="outfit-desk">${outfitEditor()}</div>
    <section class="account-section"><h2>${t("我的訂單")}</h2><div id="my-orders"><p class="fine">${t("讀取中。")}</p></div></section>
    ${logoutButton()}
  </div>`;
}

async function loadOutfitDesk() {
  const box = document.getElementById("outfit-desk");
  if (!box) return;
  const outfits = await auth.listOutfits();
  if (!document.getElementById("outfit-desk")) return;
  if (outfits.ok) uploadedOutfits = outfits.rows;
  box.innerHTML = outfitEditor();
}

function refreshOutfitDesk() {
  if (isStaffProfile()) loadAdminLists();
  else if (isContentEditor()) loadOutfitDesk();
}

function renderCustomer(profile) {
  return `<div class="page">
    ${crumbs([{ href: "/", label: "Home" }, { label: t("帳戶") }])}
    <h1 class="page-title">${t("帳戶")}</h1>
    ${configBanner()}
    <p class="account-copy">${t("這是你自己的帳戶。角色是顧客。")}${tierSentence(profile)}${lang === "en" ? " " : ""}${t("這裡不會列出其他人。")}</p>
    ${profileDl(profile, t("顧客"))}
    ${profile?.role === "customer" ? `<section class="account-section"><h2>${t("申請角色")}</h2><p class="fine">${t("可以申請成為內容編輯或管理者。送出後仍是顧客，直到最高管理者核准。被拒絕後可以再申請。")}</p><p class="form-note fine" id="apply-note" role="status"></p><div id="admin-apply"><p class="fine">${t("讀取中。")}</p></div></section>` : ""}
    <section class="account-section"><h2>${t("我的訂單")}</h2><div id="my-orders"><p class="fine">${t("讀取中。")}</p></div></section>
    ${logoutButton()}
  </div>`;
}

function renderSignedInWithoutProfile() {
  return `<div class="page">
    ${crumbs([{ href: "/", label: "Home" }, { label: t("帳戶") }])}
    <h1 class="page-title">${t("帳戶")}</h1>
    ${configBanner()}
    <p class="account-copy">${t("已登入。註冊後就是顧客，不用驗證信箱，也不用等管理者核准。")}</p>
    ${logoutButton()}
  </div>`;
}

function renderAccount() {
  if (!authReady) {
    document.title = t("帳戶 — BiJulia");
    return `<div class="page"><p class="fine">${t("讀取中。")}</p></div>`;
  }
  const profile = auth.getProfile();
  const session = auth.getSession();
  if (auth.isRecovering() || accountView() === "reset") {
    document.title = t("重設密碼 — BiJulia");
    return renderLogin();
  }
  if (isStaffProfile(profile)) {
    if (params().get("view") === "overview") {
      document.title = t("營運數據 — BiJulia");
      return renderOverview(profile);
    }
    document.title = t("核准訂單 — BiJulia");
    return renderAdmin(profile);
  }
  if (isContentEditor(profile)) {
    document.title = t("Outfit — BiJulia");
    return renderEditor(profile);
  }
  if (profile?.role === "pending") {
    document.title = t("帳戶 — BiJulia");
    return renderCustomer(profile);
  }
  if (profile) {
    document.title = t("帳戶 — BiJulia");
    return renderCustomer(profile);
  }
  if (session) {
    document.title = t("帳戶 — BiJulia");
    return renderSignedInWithoutProfile();
  }
  const view = accountView();
  if (params().get("view") === "overview") {
    document.title = t("營運數據 — BiJulia");
    return renderOverview(null);
  }
  if (view === "admin") {
    document.title = t("核准訂單 — BiJulia");
    return renderAdmin(null);
  }
  if (view === "register") {
    document.title = t("註冊 — BiJulia");
    return renderRegister();
  }
  if (view === "forgot") {
    document.title = t("忘記密碼 — BiJulia");
    return renderLogin();
  }
  document.title = "Login — BiJulia";
  return renderLogin();
}

let adminLoad = 0;
let uploadedOutfits = [];
let adminOrders = [];
async function loadAdminLists() {
  const box = document.getElementById("admin-lists");
  if (!box) return;
  const token = ++adminLoad;
  const result = await auth.listProfiles();
  if (token !== adminLoad) return;
  const current = document.getElementById("admin-lists");
  if (!current) return;
  if (!result.ok) {
    const message = result.code === "unconfigured"
      ? t("沒有接上 Supabase，沒有讀取名單。")
      : (result.message || t("讀不到名單。"));
    current.innerHTML = `<p class="fine">${esc(message)}</p>`;
    return;
  }
  const orders = await auth.listOrders();
  if (token !== adminLoad) return;
  const customers = result.rows.filter((row) => row.role !== "super_admin");
  const orderRows = orders.ok ? orders.rows : [];
  adminOrders = orderRows;
  const waiting = orderRows.filter((row) => row.status === "pending");
  const approved = orderRows.filter((row) => row.status === "approved");
  const recorded = orderRows.filter((row) => row.status === "recorded");
  const orderNote = orders.ok
    ? ""
    : `<p class="fine">${esc(orders.message || t("讀不到訂單。"))}</p>`;
  const outfits = await auth.listOutfits();
  if (token !== adminLoad) return;
  if (outfits.ok) uploadedOutfits = outfits.rows;
  const activity = await auth.listActivity();
  if (token !== adminLoad) return;
  const applications = auth.getProfile()?.role === "super_admin"
    ? await auth.listAdminApplications()
    : { ok: true, rows: [] };
  if (token !== adminLoad) return;
  const people = new Map(result.rows.map((row) => [row.id, row]));
  const applicationSection = auth.getProfile()?.role === "super_admin"
    ? `<section class="account-section"><h2>${t("角色申請")}</h2><p class="fine">${t("只有最高管理者可以核准或拒絕。核准後申請人會變成所申請的角色。拒絕後角色不變。")}</p>${applications.ok ? applicationTable(applications.rows, people) : `<p class="fine">${esc(applications.message || t("讀不到申請。"))}</p>`}</section>`
    : "";
  current.innerHTML = `
    ${applicationSection}
    <section class="account-section"><h2>${t("待核准訂單")}</h2>${orderNote}${waiting.length ? "" : `<p class="fine">${t("目前沒有待核准的訂單。")}</p>`}${ordersTable(waiting, "approve")}</section>
    <section class="account-section"><h2>${t("已核准訂單")}</h2>${ordersTable(approved, "notice")}</section>
    <section class="account-section"><h2>${t("訂單紀錄")}</h2>${ordersTable(recorded, "record")}</section>
    <section class="account-section"><h2>${t("匯出訂單")}</h2>
      <form class="overview-filter" id="csv-export">
        <label>${t("開始日期")}<input name="start" type="date"></label>
        <label>${t("結束日期")}<input name="end" type="date"></label>
        <label>${t("訂單狀態")}<select name="status">
          <option value="all">${t("全部")}</option>
          <option value="pending">${t("待審核")}</option>
          <option value="approved">${t("已核准")}</option>
          <option value="recorded">${t("訂單紀錄")}</option>
        </select></label>
        <button class="btn" type="submit">${t("匯出 CSV")}</button>
      </form>
    </section>
    <section class="account-section"><h2>${t("操作紀錄")}</h2><div id="activity-log"><p class="fine">${t("讀取中。")}</p></div></section>
    <section class="account-section"><h2>${t("顧客")}</h2><p class="fine">${t("直接改會員等級。一般顧客沒有優惠。一般會員是在社群分享商品後，下次免運。買過三次會變成高級，作品 9 折，而且免運。")}</p><p class="fine">${auth.getProfile()?.role === "super_admin" ? t("只有最高管理者可以改角色。顧客可以改成內容編輯或管理者。管理者不能改角色，也不能變成最高管理者。") : t("你是管理者，可以處理訂單和商品。不能改別人的角色。")}</p>${peopleTable(customers)}</section>
    <section class="account-section"><h2>${t("存貨")}</h2><p class="fine">${t("改數量後按儲存。0 就是售完。貼紙要分顏色填。按編輯，作品會出現在下面的新商品，可以改完再儲存。下架後商店不再顯示。")}</p>${stockTable()}</section>
    <section class="account-section" id="catalog-editor"><h2>${t("新商品")}</h2>
      <p class="fine" id="catalog-editing"></p>
      <form class="account-form" id="catalog-form">
        <input name="slug" type="hidden" value="">
        <p class="fine">${t("寫其中一種語言，另一種會自動翻譯。翻譯後可以再改。")}</p>
        <div class="bilingual">
          <label class="field"><span>${t("中文名稱")}</span><input name="name_zh" type="text" data-copy="name" data-lang="zh"></label>
          <label class="field"><span>${t("英文名稱")}</span><input name="name_en" type="text" data-copy="name" data-lang="en"></label>
        </div>
        <p class="fine" id="catalog-translate" role="status"></p>
        <label class="field"><span>${t("價格（NT$）")}</span><input name="price" type="number" min="0" step="1" required></label>
        <label class="field"><span>${t("分類")}</span>
          <select name="category">
            <option value="necklace">Necklace</option>
            <option value="sticker">Sticker</option>
          </select>
        </label>
        <label class="field"><span>${t("存貨")}</span><input name="stock" type="number" min="0" step="1" value="1" required></label>
        <div class="bilingual">
          <label class="field"><span>${t("中文說明")}</span><textarea name="description_zh" rows="3" data-copy="description" data-lang="zh"></textarea></label>
          <label class="field"><span>${t("英文說明")}</span><textarea name="description_en" rows="3" data-copy="description" data-lang="en"></textarea></label>
        </div>
        <label class="field"><span>${t("照片")}</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required></label>
        <div class="catalog-actions">
          <button class="btn" type="submit">${t("上傳")}</button>
          <button class="btn" type="button" data-set-listed hidden>${t("下架")}</button>
        </div>
      </form>
    </section>
    ${outfitEditor()}
  `;
  const activityBox = document.getElementById("activity-log");
  if (activityBox) activityBox.innerHTML = activityTable(activity.ok ? activity.rows : []);
}

function outfitEditor() {
  const options = products.map((product) => `<option value="${esc(product.slug)}">${esc(product.name)}</option>`).join("");
  const rows = uploadedOutfits.map((row) => `<tr>
      <td>${row.image ? `<img class="photo outfit-admin-thumb" src="${esc(row.image)}" alt="">` : ""}</td>
      <td>${esc(row.name || "—")}</td>
      <td><button class="btn" type="button" data-set-outfit="${esc(row.id || "")}" data-outfit-listed="${row.listed === false ? "1" : "0"}">${row.listed === false ? t("上架") : t("下架")}</button></td>
    </tr>`).join("");
  const table = uploadedOutfits.length
    ? `<div class="account-table-wrap"><table class="account-table"><thead><tr><th>${t("照片")}</th><th>${t("名稱")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
    : "";
  return `<section class="account-section" id="outfit-editor"><h2>${t("上架 Outfit")}</h2>
    <p class="fine">${t("內容編輯和管理者可以加穿搭照。上架後會出現在 Outfit。")}</p>
    <form class="account-form" id="outfit-form">
      <label class="field"><span>${t("名稱")}</span><input name="name" type="text" required></label>
      <label class="field"><span>${t("連結作品")}</span>
        <select name="slug">
          <option value="">${t("不連結")}</option>
          ${options}
        </select>
      </label>
      <label class="field"><span>${t("照片")}</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required></label>
      <button class="btn" type="submit">${t("上架")}</button>
    </form>
    ${table}
  </section>`;
}

function ordersTable(rows, mode) {
  const actionHead = mode === "record" ? "" : `<th>${mode === "approve" ? t("核准") : t("確認信")}</th>`;
  const head = `<tr><th>${t("時間")}</th><th>${t("姓名 / 電話")}</th><th>Gmail / 7-11</th><th>${t("作品")}</th><th>${t("合計")}</th>${actionHead}</tr>`;
  const body = rows.length
    ? rows.map((row) => `<tr>
        <td>${formatWhen(row.created_at)}</td>
        <td>${esc(row.name || "—")} / ${esc(row.phone || "—")}</td>
        <td>${esc(row.gmail || "—")} / ${esc(row.store || "—")}</td>
        <td>${esc(orderItems(row.items))}</td>
        <td>${ntd(Number(row.total) || 0)}<br><span class="fine">${esc(row.payment_status === "confirmed" ? t("已確認匯款") : t("尚未確認匯款"))}</span></td>
        ${mode === "approve"
          ? `<td><button class="btn" type="button" data-approve-order="${esc(row.id || "")}">${t("核准")}</button></td>`
          : mode === "notice"
            ? `<td><div class="stock-actions"><button class="btn" type="button" data-open-gmail="${esc(row.id || "")}">${t("開啟 Gmail 寄送確認信")}</button><button class="btn" type="button" data-archive-order="${esc(row.id || "")}">${t("已寄出，放入訂單紀錄")}</button></div></td>`
            : ""}
      </tr>`).join("")
    : `<tr><td colspan="${mode === "record" ? 5 : 6}">${t("沒有訂單")}</td></tr>`;
  return `<div class="account-table-wrap"><table class="account-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function stockValue(known, amount, soldOut) {
  if (known) return amount;
  return soldOut ? 0 : "";
}

function stockState(product) {
  let state;
  if (product.colors && product.colors.some((color) => Number.isInteger(color.stock))) {
    state = product.colors.map((color) => (
      color.stock === 0 ? tx(`${color.name} 售完`, `${color.name} sold out`) : tx(`${color.name} 可賣 ${color.stock}`, `${color.name}, ${color.stock} in stock`)
    )).join(" · ");
  } else {
    const known = Number.isInteger(product.stock);
    state = known ? (product.stock === 0 ? t("售完") : tx(`可賣 ${product.stock}`, `${product.stock} in stock`)) : (product.soldOut ? t("售完") : t("可賣"));
  }
  return product.unlisted ? tx(`已下架 · ${state}`, `Unlisted · ${state}`) : state;
}

function stockFields(product) {
  if (product.colors && product.colors.length) {
    const fields = product.colors.map((color) => {
      const known = Number.isInteger(color.stock);
      const value = stockValue(known, color.stock, Boolean(color.soldOut));
      return `<label>${esc(color.name)} <input class="stock-input" type="number" min="0" step="1" value="${value}" data-color-stock="${esc(color.id)}" aria-label="${esc(color.name)} ${t("存貨")}"></label>`;
    }).join("");
    return `<div class="stock-colors">${fields}</div>`;
  }
  const known = Number.isInteger(product.stock);
  const value = stockValue(known, product.stock, Boolean(product.soldOut));
  return `<input class="stock-input" type="number" min="0" step="1" value="${value}" aria-label="${esc(product.name)} ${t("存貨")}">`;
}

function stockTable() {
  const head = `<tr><th>${t("作品")}</th><th>${t("現在")}</th><th>${t("存貨")}</th><th></th></tr>`;
  const body = products.map((product) => `<tr data-stock-row="${esc(product.slug)}">
      <td>${esc(product.name)}</td>
      <td>${esc(stockState(product))}</td>
      <td>${stockFields(product)}</td>
      <td><div class="stock-actions">
        <button class="btn" type="button" data-edit-product="${esc(product.slug)}">${t("編輯")}</button>
        <button class="btn" type="button" data-save-stock="${esc(product.slug)}">${t("儲存")}</button>
        <button class="btn" type="button" data-set-listed="${esc(product.slug)}" data-listed="${product.unlisted ? "1" : "0"}">${product.unlisted ? t("上架") : t("下架")}</button>
      </div></td>
    </tr>`).join("");
  return `<div class="account-table-wrap"><table class="account-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function wholeCount(value) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function colorCounts(product, raw) {
  if (!product.colors || !product.colors.length) return null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const counts = {};
  for (const color of product.colors) {
    const count = wholeCount(raw[color.id]);
    if (count === null) return null;
    counts[color.id] = count;
  }
  return counts;
}

function applyColorStock(product, counts) {
  let total = 0;
  for (const color of product.colors) {
    const count = counts[color.id];
    color.stock = count;
    color.soldOut = count === 0;
    total += count;
  }
  product.colorStock = counts;
  product.stock = total;
  product.soldOut = total === 0;
  if (total > 0) product.maxQty = Math.max(...product.colors.filter((color) => color.stock > 0).map((color) => color.stock));
}

function clearColorStock(product) {
  if (!product.colors) return;
  delete product.colorStock;
  for (const color of product.colors) {
    delete color.stock;
    delete color.soldOut;
  }
}

function applyCatalogFields(product, row) {
  if (row.name) product.name = row.name;
  if (typeof row.name_zh === "string") product.nameZh = row.name_zh;
  if (typeof row.name_en === "string") product.nameEn = row.name_en;
  if (row.price !== null && row.price !== undefined && row.price !== "") {
    const price = Math.round(Number(row.price));
    if (Number.isInteger(price) && price >= 0) product.price = price;
  }
  if (typeof row.description === "string" && row.description) product.description = row.description;
  if (typeof row.description_zh === "string") product.descriptionZh = row.description_zh;
  if (typeof row.description_en === "string") product.descriptionEn = row.description_en;
  if (row.category === "necklace" || row.category === "sticker") product.category = row.category;
  if (row.image && row.image !== product.image) {
    const rest = (product.images || []).filter((src) => src !== row.image && src !== product.image);
    product.image = row.image;
    product.images = [row.image, ...rest];
  }
  if (row.listed === false) product.unlisted = true;
  else if (row.listed === true) product.unlisted = false;
}

function applyCatalog(rows) {
  if (!Array.isArray(rows)) return;
  for (const row of rows) {
    const stock = Math.max(0, Math.round(Number(row.stock) || 0));
    const existing = products.find((item) => item.slug === row.slug);
    if (existing) {
    const counts = colorCounts(existing, row.color_stock);
    if (counts) {
      applyColorStock(existing, counts);
    } else if (row.stock !== null && row.stock !== undefined && row.stock !== "") {
      const stock = Math.max(0, Math.round(Number(row.stock) || 0));
      clearColorStock(existing);
      existing.stock = stock;
      existing.soldOut = stock === 0;
      if (existing.colors && stock === 0) {
        for (const color of existing.colors) color.soldOut = true;
      }
      if (stock > 0) existing.maxQty = stock;
    }
    applyCatalogFields(existing, row);
    continue;
    }
    if (!row.name || !row.image) continue;
    products.push({
      slug: row.slug,
      name: row.name,
      price: Number(row.price) || 0,
      currency: row.currency || "TWD",
      category: row.category === "sticker" ? "sticker" : "necklace",
      collection: "",
      isNew: false,
      isBestSeller: false,
      soldOut: stock === 0,
      stock,
      maxQty: Math.max(stock, 1),
      image: row.image,
      images: [row.image],
      length: "",
      materials: "",
      description: row.description || "",
      nameZh: row.name_zh || "",
      nameEn: row.name_en || "",
      descriptionZh: row.description_zh || "",
      descriptionEn: row.description_en || "",
      details: "",
      uploaded: true,
      unlisted: row.listed === false,
    });
  }
}

function paymentWords(status) {
  return status === "confirmed" ? t("已確認匯款") : t("尚未確認匯款");
}

function activityLabel(action) {
  const labels = {
    product_created: t("新增商品"),
    product_updated: t("修改商品"),
    product_removed: t("下架商品"),
    inventory_updated: t("更新存貨"),
    order_created: t("建立訂單"),
    payment_confirmed: t("確認匯款"),
    order_approved: t("核准訂單"),
    confirmation_marked_sent: t("確認信已手動確認寄出"),
    order_completed: t("完成訂單"),
    role_updated: t("變更角色"),
    admin_application_submitted: t("送出管理者申請"),
    admin_application_approved: t("核准管理者申請"),
    admin_application_rejected: t("拒絕管理者申請"),
  };
  return labels[action] || action;
}

function activityDetail(detail) {
  if (!detail || typeof detail !== "object") return "—";
  const parts = [];
  if (detail.before != null) parts.push(`${t("之前")} ${JSON.stringify(detail.before)}`);
  if (detail.after != null) parts.push(`${t("之後")} ${JSON.stringify(detail.after)}`);
  if (detail.method === "gmail_manual") parts.push(t("Gmail 手動寄送"));
  if (detail.api_verified === false) parts.push(t("管理者手動確認，不是 API 驗證"));
  if (detail.result) parts.push(`${t("結果")} ${detail.result}`);
  return parts.length ? parts.join(" · ") : "—";
}

function activityTable(rows) {
  if (!rows.length) return `<p class="fine">${t("還沒有操作紀錄。執行 profiles.sql 之後，新的操作才會記在這裡。")}</p>`;
  const body = rows.map((row) => `<tr>
    <td>${esc(taipeiStamp(row.created_at))}</td>
    <td>${esc(row.actor_role || "—")}</td>
    <td>${esc(activityLabel(row.action))}</td>
    <td>${esc(row.target_table || "")} ${esc(row.target_id || "")}</td>
    <td>${esc(activityDetail(row.detail))}</td>
  </tr>`).join("");
  return `<div class="account-table-wrap"><table class="account-table"><thead><tr><th>${t("時間")}</th><th>${t("角色")}</th><th>${t("操作")}</th><th>${t("對象")}</th><th>${t("前後與結果")}</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function applicationStatus(status) {
  if (status === "approved") return t("已核准");
  if (status === "rejected") return t("已拒絕");
  return t("待審核");
}

function requestedRoleLabel(role) {
  return role === "content_editor" ? roleLabel("content_editor") : roleLabel("administrator");
}

function applicationTable(rows, people) {
  if (!rows.length) return `<p class="fine">${t("目前沒有角色申請。")}</p>`;
  const body = rows.map((row) => {
    const person = people.get(row.applicant_id) || {};
    const pending = row.status === "pending";
    return `<tr>
      <td>${esc(taipeiStamp(row.created_at))}</td>
      <td>${esc(person.email || row.applicant_id || "—")}</td>
      <td>${esc(requestedRoleLabel(row.requested_role))}</td>
      <td>${esc(applicationStatus(row.status))}</td>
      <td>${pending
        ? `<button class="btn" type="button" data-review-application="${esc(row.id || "")}" data-decision="approved">${t("核准")}</button>
           <button class="btn" type="button" data-review-application="${esc(row.id || "")}" data-decision="rejected">${t("拒絕")}</button>`
        : esc(row.reviewed_at ? taipeiStamp(row.reviewed_at) : "—")}</td>
    </tr>`;
  }).join("");
  return `<div class="account-table-wrap"><table class="account-table"><thead><tr><th>${t("時間")}</th><th>${t("申請人")}</th><th>${t("申請的角色")}</th><th>${t("狀態")}</th><th>${t("審核")}</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

async function loadAdminApply() {
  const box = document.getElementById("admin-apply");
  if (!box) return;
  const result = await auth.listMyAdminApplication();
  const current = document.getElementById("admin-apply");
  if (!current) return;
  if (!result.ok) {
    current.innerHTML = `<p class="fine">${esc(result.message || t("讀不到申請。"))}</p>`;
    return;
  }
  const row = result.row;
  if (row?.status === "pending") {
    current.innerHTML = `<p class="fine">${esc(tx(`申請審核中。你申請的是${requestedRoleLabel(row.requested_role)}。你現在仍是顧客。`, `Your application for ${requestedRoleLabel(row.requested_role)} is waiting for review. You are still a customer.`))}</p>`;
    return;
  }
  const note = row?.status === "rejected"
    ? `<p class="fine">${t("上次申請沒有通過。可以再送一次。")}</p>`
    : "";
  current.innerHTML = `${note}<div class="stock-actions"><button class="btn" type="button" data-apply-admin data-apply-role="content_editor">${t("申請成為內容編輯")}</button><button class="btn" type="button" data-apply-admin data-apply-role="administrator">${t("申請成為管理者")}</button></div>`;
}

async function sendAdminApply(button) {
  const note = document.getElementById("apply-note");
  if (button) button.disabled = true;
  if (note) note.textContent = t("送出中。");
  const result = await auth.applyAdminApplication(button?.getAttribute("data-apply-role") || "");
  if (note) note.textContent = result.ok ? t("申請已送出。你現在仍是顧客。") : (result.message || t("申請沒有送出。"));
  await loadAdminApply();
}

async function reviewApplication(button) {
  const id = button.getAttribute("data-review-application") || "";
  const decision = button.getAttribute("data-decision") || "";
  const note = document.getElementById("admin-note");
  button.disabled = true;
  if (note) note.textContent = t("送出中。");
  const result = await auth.reviewAdminApplication(id, decision);
  if (note) {
    note.textContent = result.ok
      ? (decision === "approved" ? t("已核准這筆申請。") : t("已拒絕這筆申請。"))
      : (result.message || t("沒有審核成。"));
  }
  if (result.ok) loadAdminLists();
  else button.disabled = false;
}

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportOrdersCsv(form) {
  const data = new FormData(form);
  const start = String(data.get("start") || "");
  const end = String(data.get("end") || "");
  const status = String(data.get("status") || "all");
  const rows = adminOrders.filter((row) => {
    if (status !== "all" && row.status !== status) return false;
    const day = taipeiDay(row.created_at);
    if (start && day < start) return false;
    if (end && day > end) return false;
    return true;
  });
  const header = ["order_id", "date", "status", "payment_status", "items", "shipping_twd", "total_twd"];
  const lines = [header.join(",")];
  rows.forEach((row) => {
    const items = Array.isArray(row.items) ? row.items.map((item) => `${item.name || ""} x ${item.qty || 1}`).join("; ") : "";
    lines.push([
      row.id,
      taipeiStamp(row.created_at),
      row.status,
      row.payment_status === "confirmed" ? "confirmed" : "unpaid",
      items,
      row.shipping,
      row.total,
    ].map(csvCell).join(","));
  });
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "bijulia-orders.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

async function loadMyOrders() {
  const box = document.getElementById("my-orders");
  if (!box) return;
  const result = await auth.listMyOrders();
  const current = document.getElementById("my-orders");
  if (!current) return;
  if (!result.ok) {
    current.innerHTML = `<p class="fine">${t("讀不到訂單。")}</p>`;
    return;
  }
  if (!result.rows.length) {
    current.innerHTML = `<p class="fine">${t("還沒有訂單。")}</p>`;
    return;
  }
  const body = result.rows.map((row) => `<tr>
    <td>${esc(taipeiStamp(row.created_at))}</td>
    <td>${esc(orderItems(row.items))}</td>
    <td>${ntd(Number(row.shipping) || 0)}</td>
    <td>${ntd(Number(row.total) || 0)}</td>
    <td>${esc(row.status === "recorded" ? t("訂單紀錄") : row.status === "approved" ? t("已核准") : t("待審核"))}</td>
    <td>${esc(paymentWords(row.payment_status))}</td>
  </tr>`).join("");
  current.innerHTML = `<div class="account-table-wrap"><table class="account-table"><thead><tr><th>${t("時間")}</th><th>${t("作品")}</th><th>${t("運費")}</th><th>${t("合計")}</th><th>${t("訂單狀態")}</th><th>${t("匯款")}</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function orderItems(items) {
  if (!Array.isArray(items) || !items.length) return "—";
  return items.map((item) => `${item.name || t("作品")} × ${item.qty || 1}`).join(tx("、", ", "));
}

function orderById(id) {
  return adminOrders.find((row) => String(row.id) === String(id)) || null;
}

function splitStore(store) {
  const text = String(store || "").trim();
  const start = text.indexOf("（");
  const end = text.lastIndexOf("）");
  if (start > 0 && end > start) {
    return { name: text.slice(0, start), address: text.slice(start + 1, end) };
  }
  return { name: text, address: "" };
}

function orderGoods(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  return items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
}

function buildOrderConfirmUrl(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const goods = orderGoods(order);
  const shipping = Number(order?.shipping) || 0;
  const total = Number(order?.total) || 0;
  const discount = Math.max(0, goods + shipping - total);
  const store = splitStore(order?.store);
  const paid = order?.payment_status === "confirmed" || order?.status === "approved" || order?.status === "recorded";
  const name = String(order?.name || "").trim() || (lang === "en" ? "customer" : "顧客");
  const itemLines = items.flatMap((item) => (
    lang === "en"
      ? [`Product Name: ${item.name || ""}`, `Quantity: ${Number(item.qty) || 0}`]
      : [`作品：${item.name || ""}`, `數量：${Number(item.qty) || 0}`]
  ));
  const body = (lang === "en"
    ? [
        `Dear ${name},`,
        "",
        "Thank you for shopping with BiJulia.",
        "",
        "Your payment has been confirmed, and your order has been approved.",
        "",
        "Order Details",
        `Customer Email: ${order?.gmail || ""}`,
        `Customer Name: ${order?.name || ""}`,
        `Order Number: ${order?.id || ""}`,
        ...itemLines,
        `Subtotal: ${ntd(goods)}`,
        `Membership Discount: ${ntd(discount)}`,
        `Shipping Fee: ${ntd(shipping)}`,
        `Total Amount: ${ntd(total)}`,
        `Payment Status: ${paid ? "Payment confirmed" : "Payment not confirmed"}`,
        `7-ELEVEN Store Name: ${store.name}`,
        `Store Address: ${store.address}`,
        "",
        "Your order will be prepared for pickup.",
        "",
        "Thank you for supporting BiJulia.",
        "",
        "BiJulia Studio",
      ]
    : [
        `${name} 你好，`,
        "",
        "謝謝你在 BiJulia 選了一件作品。",
        "",
        "匯款已確認，這筆訂單已核准。",
        "",
        "訂單內容",
        `顧客 Gmail：${order?.gmail || ""}`,
        `顧客姓名：${order?.name || ""}`,
        `訂單編號：${order?.id || ""}`,
        ...itemLines,
        `小計：${ntd(goods)}`,
        `會員折扣：${ntd(discount)}`,
        `運費：${ntd(shipping)}`,
        `合計：${ntd(total)}`,
        `匯款狀態：${paid ? "已確認匯款" : "尚未確認匯款"}`,
        `7-ELEVEN 門市：${store.name}`,
        `門市地址：${store.address}`,
        "",
        "作品會準備寄往你選的門市。",
        "",
        "謝謝你支持 BiJulia。",
        "",
        "BiJulia Studio",
      ]).join("\n");
  const query = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: String(order?.gmail || "").trim(),
    su: lang === "en" ? "BiJulia — Your Order Has Been Confirmed!" : "BiJulia — 你的訂單已確認",
    body,
  });
  return `https://mail.google.com/mail/?${query.toString()}`;
}

function openOrderGmail(order) {
  const gmail = String(order?.gmail || "").trim();
  if (!/@gmail\.com$/i.test(gmail)) return false;
  window.open(buildOrderConfirmUrl(order), "_blank", "noopener");
  return true;
}

async function approveOrderRow(button) {
  const note = document.getElementById("admin-note");
  button.disabled = true;
  const result = await auth.approveOrder(button.dataset.approveOrder);
  if (!result.ok) {
    if (note) {
      note.textContent = result.code === "unconfigured"
        ? t("沒有接上 Supabase，訂單沒有核准。")
        : (result.message || t("沒有核准。"));
    }
    button.disabled = false;
    return;
  }
  const opened = openOrderGmail(result.order);
  if (note) {
    note.textContent = opened
      ? t("訂單已核准。Gmail 已打開。請寄出確認信後，再按「已寄出，放入訂單紀錄」。打開 Gmail 不代表已經寄出。")
      : t("訂單已核准。這筆訂單留在已核准。請打開 Gmail 寄確認信，寄出後再放入訂單紀錄。");
  }
  await loadAdminLists();
}

function openApprovedGmail(button) {
  const note = document.getElementById("admin-note");
  const order = orderById(button.dataset.openGmail);
  if (!order || order.status !== "approved") {
    if (note) note.textContent = t("這筆訂單還沒核准，沒有打開 Gmail。");
    return;
  }
  if (!openOrderGmail(order)) {
    if (note) note.textContent = t("顧客沒有 Gmail，沒有打開確認信。");
    return;
  }
  if (note) note.textContent = t("Gmail 已打開。請按寄出。打開 Gmail 不代表已經寄出，訂單仍留在已核准。");
}

async function archiveApprovedOrder(button) {
  const note = document.getElementById("admin-note");
  button.disabled = true;
  const recorded = await auth.markConfirmationSent(button.dataset.archiveOrder);
  if (!recorded.ok) {
    if (note) note.textContent = recorded.message || t("沒有改成訂單紀錄。這筆訂單可能還沒核准。");
    button.disabled = false;
    return;
  }
  if (note) note.textContent = t("已手動確認寄出。這筆訂單已放進訂單紀錄。這不是 API 驗證寄送成功。");
  await loadAdminLists();
}

async function saveAccountRole(button) {
  const note = document.getElementById("admin-note");
  const requested = button.getAttribute("data-role-value");
  const next = requested === "administrator" || requested === "content_editor" ? requested : "customer";
  const row = button.closest("tr");
  const choices = row ? [...row.querySelectorAll("[data-set-role]")] : [button];
  choices.forEach((el) => { el.disabled = true; });
  const result = await auth.setAccountRole(button.getAttribute("data-set-role"), next);
  if (!result.ok) {
    choices.forEach((el) => { el.disabled = el.classList.contains("is-on"); });
    if (note) note.textContent = result.message || t("角色沒有改成。");
    return;
  }
  choices.forEach((el) => {
    const on = el.getAttribute("data-role-value") === next;
    el.classList.toggle("is-on", on);
    el.disabled = on;
  });
  if (note) {
    note.textContent = next === "administrator"
      ? t("已改成管理者。可以核准訂單和改商品，不能改角色。")
      : next === "content_editor"
        ? t("已改成內容編輯。負責 Outfit，也可以買東西，不能管商品和別人的訂單。")
        : t("已改回顧客。不能進入後台。");
  }
}

async function saveMemberTier(button) {
  const note = document.getElementById("admin-note");
  const next = button.getAttribute("data-tier-value");
  const tier = next === "高級" || next === "一般會員" ? next : "一般顧客";
  const row = button.closest("tr");
  const choices = row ? [...row.querySelectorAll("[data-set-tier]")] : [button];
  choices.forEach((el) => { el.disabled = true; });
  const result = await auth.setMemberTier(button.getAttribute("data-set-tier"), tier);
  if (!result.ok) {
    choices.forEach((el) => { el.disabled = el.classList.contains("is-on"); });
    if (note) note.textContent = result.message || t("會員等級沒有改成。");
    return;
  }
  choices.forEach((el) => {
    const on = el.getAttribute("data-tier-value") === tier;
    el.classList.toggle("is-on", on);
    el.disabled = on;
  });
  if (note) {
    note.textContent = tier === "高級"
      ? t("已改成高級會員。作品 9 折，而且免運。")
      : tier === "一般會員"
        ? t("已改成一般會員。在社群分享商品後，下次免運。")
        : t("已改成一般顧客。沒有會員優惠。");
  }
}

function renderNotFound() {
  document.title = "Page not found — BiJulia";
  return `
    <div class="page">
      <div class="empty">
        <h1>This page has wandered off</h1>
        <p class="fine">${t("你要的那一件也許換了名字，或是路徑打錯了。")}</p>
        <a class="btn" href="/shop/">Back to the shop</a>
      </div>
    </div>
  `;
}

function renderMain() {
  const root = document.getElementById("app");
  const views = {
    home: renderHome,
    shop: renderShop,
    collections: renderCollections,
    collection: renderCollection,
    product: renderProduct,
    cart: renderCart,
    checkout: renderCheckout,
    outfit: renderOutfit,
    about: renderAbout,
    care: renderCare,
    account: renderAccount,
    "not-found": renderNotFound,
  };
  const titles = {
    home: "BiJulia",
    shop: "Shop — BiJulia",
    collections: "Collections — BiJulia",
    cart: "Your Bag — BiJulia",
    checkout: "Request an Order — BiJulia",
    outfit: "About — BiJulia",
    about: "About — BiJulia",
    care: "Customer Care — BiJulia",
    account: t("帳戶 — BiJulia"),
  };
  if (titles[page]) document.title = titles[page];
  if (!root) return;
  root.innerHTML = (views[page] || renderNotFound)();
  const video = root.querySelector("video");
  if (video) {
    video.muted = true;
    video.play().catch(() => {});
  }
  if (page === "account" && isStaffProfile()) {
    loadAdminLists();
    loadOverview();
  }
  if (page === "account" && auth.getProfile()) loadMyOrders();
  if (page === "account" && auth.getProfile()?.role === "customer") loadAdminApply();
  if (page === "account" && isContentEditor()) loadOutfitDesk();
  syncAccountLogin();
  if (page === "checkout") {
    loadSeven().then(() => paintStoreList()).catch(() => paintStoreList());
    loadCalendar().then(() => paintHolidayNotice()).catch(() => paintHolidayNotice());
  }
  if (page === "account" && document.getElementById("account-auth")) setAuthMode(authPageMode());
  if (page === "about") loadPlace(lang);
}

function drawerHtml() {
  const items = store.getCart();
  const body = document.getElementById("drawer-body");
  const foot = document.getElementById("drawer-foot");
  if (!items.length) {
    body.innerHTML = `<div class="empty"><h2><img class="empty-bag-mark" src="/images/your-bag-empty.png" alt="Your bag is empty"></h2><p class="fine">${t("一條項鍊或一枚貝殼，可以先放在這裡。")}</p></div>`;
    foot.innerHTML = `<a class="btn btn-fill" href="/shop/">Shop the atelier</a>`;
    return;
  }
  const sums = totals();
  body.innerHTML = items.map((item) => line(item, true)).join("");
  foot.innerHTML = `
    ${discountRow(sums)}
    <div class="summary-row"><span>Total</span><span>${dueText(sums)}</span></div>
    ${sums.basis ? `<p class="fine">${esc(shippingNote(sums.basis))}</p>` : ""}
    <a class="btn btn-fill is-mark" href="/cart/"><img class="view-bag-mark" src="/images/view-bag.png" alt="View bag"></a>
  `;
}

function accountLinksHtml() {
  const profile = auth.getProfile();
  const here = currentPath().startsWith("/account");
  if (profile || auth.getSession()) {
    const label = profile?.role === "super_admin"
      ? tx("最高管理者", "Super Admin")
      : profile?.role === "administrator"
        ? tx("管理者", "Administrator")
        : profile?.role === "content_editor"
          ? tx("內容編輯", "Content Editor")
          : t("帳戶");
    return `<a href="/account/"${here ? ' aria-current="page"' : ""}>${label}</a>`;
  }
  const view = accountView();
  const loginOn = here && view === "login" ? ' aria-current="page"' : "";
  const registerOn = here && view === "register" ? ' aria-current="page"' : "";
  return `<a href="/account/"${loginOn}>Login</a><a href="/account/?view=register"${registerOn}>${t("註冊")}</a>`;
}

function refreshAccountChrome() {
  const html = accountLinksHtml();
  document.querySelectorAll("[data-account-links]").forEach((slot) => {
    slot.innerHTML = html;
  });
  const headerLogin = document.querySelector("[data-header-login]");
  if (headerLogin) {
    const profile = auth.getProfile();
    const here = currentPath().startsWith("/account");
    if (profile || auth.getSession()) {
      headerLogin.textContent = profile?.role === "super_admin"
        ? "Super Admin"
        : profile?.role === "administrator"
          ? "Administrator"
          : profile?.role === "content_editor"
            ? "Content Editor"
            : "Account";
      headerLogin.href = "/account/";
    } else {
      headerLogin.textContent = "Login";
      headerLogin.href = "/account/";
    }
    if (here) headerLogin.setAttribute("aria-current", "page");
    else headerLogin.removeAttribute("aria-current");
  }
  const menuLogout = document.querySelector(".menu-logout");
  if (menuLogout) menuLogout.hidden = !(auth.getProfile() || auth.getSession());
  syncLoginTriggers();
}

function refreshChrome() {
  const cartN = store.cartCount();
  document.querySelectorAll("[data-cart-count]").forEach((node) => {
    node.textContent = String(cartN);
    node.hidden = cartN === 0;
  });
  const bagBtn = document.querySelector("[data-open-drawer]");
  if (bagBtn) bagBtn.setAttribute("aria-label", bagLabel(cartN));
  drawerHtml();
  refreshAccountChrome();
}

function applyOverlay() {
  document.body.classList.toggle("lock", ui.drawer || ui.search || ui.menu || loginUi.open);
  document.querySelector(".scrim").classList.toggle("is-on", ui.drawer);
  document.querySelector(".scrim").hidden = false;
  const drawer = document.getElementById("drawer");
  const search = document.getElementById("search");
  const menu = document.getElementById("mobile-nav");
  drawer.classList.toggle("is-open", ui.drawer);
  drawer.setAttribute("aria-hidden", String(!ui.drawer));
  search.classList.toggle("is-open", ui.search);
  search.setAttribute("aria-hidden", String(!ui.search));
  menu.classList.toggle("is-open", ui.menu);
  menu.setAttribute("aria-hidden", String(!ui.menu));
  if (ui.search) {
    renderSearch(document.getElementById("q").value || "");
    document.getElementById("q").focus();
  }
}

function openOverlay(name) {
  ui.drawer = name === "drawer";
  ui.search = name === "search";
  ui.menu = name === "menu";
  if (ui.drawer) drawerHtml();
  applyOverlay();
}

function closeOverlays() {
  ui.drawer = false;
  ui.search = false;
  ui.menu = false;
  applyOverlay();
}

function syncLoginTriggers() {
  const signedIn = !!(auth.getProfile() || auth.getSession());
  document.querySelectorAll("[data-header-login]").forEach((el) => {
    if (signedIn) {
      el.removeAttribute("aria-haspopup");
      el.removeAttribute("aria-controls");
      el.removeAttribute("aria-expanded");
      return;
    }
    el.setAttribute("aria-haspopup", "dialog");
    el.setAttribute("aria-controls", "login-dialog");
    el.setAttribute("aria-expanded", String(loginUi.open && loginUi.opener === el));
  });
}

function loginFocusables() {
  const panel = document.querySelector("#login-dialog .login-panel");
  if (!panel) return [];
  return [...panel.querySelectorAll("button, a[href], input, textarea, select")].filter((el) => !el.disabled && !el.closest("[hidden]"));
}

function authRoot() {
  return document.getElementById("login-dialog") || document.getElementById("account-auth");
}

function setAuthMode(mode) {
  const root = authRoot();
  if (!root) return;
  const next = mode === "register" || mode === "forgot" || mode === "reset" ? mode : "login";
  const loginForm = root.querySelector("#login-form");
  const registerForm = root.querySelector("#register-form");
  const forgotForm = root.querySelector("#forgot-form");
  const resetForm = root.querySelector("#reset-form");
  const title = root.querySelector("#login-dialog-title");
  const close = root.querySelector("button[data-close-login]");
  if (loginForm) loginForm.hidden = next !== "login";
  if (registerForm) registerForm.hidden = next !== "register";
  if (forgotForm) forgotForm.hidden = next !== "forgot";
  if (resetForm) resetForm.hidden = next !== "reset";
  if (title) {
    title.textContent = next === "register"
      ? t("註冊")
      : next === "forgot"
        ? t("忘記密碼")
        : next === "reset"
          ? t("重設密碼")
          : "Login";
  }
  if (close) {
    close.setAttribute("aria-label", next === "register" ? t("關閉註冊") : next === "forgot" || next === "reset" ? t("關閉重設密碼") : t("關閉登入"));
  }
  loginUi.mode = next;
  if (next === "reset" && resetForm && !auth.getSession()) {
    const note = resetForm.querySelector("#reset-note");
    if (note) note.textContent = t("重設連結已失效。請再寄一次。");
  }
}

function openLoginDialog(opener, mode) {
  const root = document.getElementById("login-dialog");
  if (!root) {
    if (page === "account") setAuthMode(mode);
    return;
  }
  const trigger = opener || document.querySelector("[data-header-login]");
  if (!loginUi.open) {
    loginUi.returnMenu = !!(trigger && trigger.closest("#mobile-nav") && ui.menu);
    if (ui.drawer || ui.search || ui.menu) closeOverlays();
  }
  loginUi.open = true;
  loginUi.opener = trigger || null;
  root.hidden = false;
  setAuthMode(mode);
  const form = root.querySelector(authFormSelector());
  const button = form && form.querySelector("button[type=submit]");
  if (button) button.disabled = false;
  applyOverlay();
  syncLoginTriggers();
  const field = form && form.querySelector("input");
  if (field) field.focus();
}

function closeLoginDialog(options = {}) {
  if (!loginUi.open) return;
  const restore = options.restore !== false;
  const opener = loginUi.opener;
  const returnMenu = loginUi.returnMenu && restore;
  loginUi.open = false;
  loginUi.opener = null;
  loginUi.returnMenu = false;
  const root = document.getElementById("login-dialog");
  if (root) root.hidden = true;
  if (page === "account" && ["login", "register", "forgot", "reset"].includes(accountView()) && !auth.getProfile() && !auth.getSession()) {
    loginUi.dismissedOnAccount = accountView();
  }
  applyOverlay();
  syncLoginTriggers();
  if (returnMenu) openOverlay("menu");
  if (restore && opener && opener.focus) {
    opener.focus();
    return;
  }
  if (root && root.contains(document.activeElement)) {
    const fallback = document.querySelector("[data-header-login]");
    if (fallback) fallback.focus();
  }
}

function syncAccountLogin() {
  if (!authReady) return;
  if (page !== "account") return;
  if (!document.getElementById("account-auth")) return;
  if (auth.getProfile() && !auth.isRecovering() && accountView() !== "reset") return;
  setAuthMode(authPageMode());
}

function trapLoginTab(event) {
  const panel = document.querySelector("#login-dialog .login-panel");
  if (!panel) return;
  const items = loginFocusables();
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!panel.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
    return;
  }
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function searchPool(query) {
  const text = query.trim().toLowerCase();
  if (!text) return { label: t("工作室的新品"), list: products.filter((item) => item.isNew && !item.unlisted).slice(0, 4) };
  const list = products.filter((item) => {
    if (item.unlisted) return false;
    const collection = collectionBySlug(item.collection);
    const hay = [item.name, item.nameZh, item.nameEn, item.description, item.descriptionZh, item.descriptionEn, item.details, item.materials, item.category, collection ? collection.name : ""]
      .join(" ")
      .toLowerCase();
    return hay.includes(text);
  });
  return { label: list.length ? t("作品") : t("沒有這個名字的作品"), list };
}

function renderSearch(query) {
  const { label, list } = searchPool(query);
  const box = document.getElementById("search-results");
  const rows = list.map((item) => {
    const shown = productCopy(item);
    return `
    <a class="search-hit" href="${productHref(shown)}">
      <img src="${shown.image}" alt="" class="${fitClass(shown)}">
      <strong class="${shown.category === "necklace" ? "is-taipei" : ""}">${esc(shown.name)}</strong>
      <span>${page === "shop" || page === "product" ? stickerPrice(shown) : priceText(shown)}</span>
    </a>
  `;
  }).join("");
  const empty = query.trim() && !list.length ? `<p class="fine">${t("試試玫瑰、珍珠、蕾絲或貝殼。")}</p>` : "";
  box.innerHTML = `<p class="search-label">${esc(label)}</p>${rows}${empty}`;
}

function orderSnapshot(data) {
  const items = store.getCart().map((item) => {
    const product = productBySlug(item.slug);
    if (!product) return null;
    const tone = colorById(product, item.color);
    return {
      slug: product.slug,
      name: tone ? `${product.name} (${tone.name})` : product.name,
      qty: item.qty,
      price: product.price * item.qty,
      currency: product.currency,
      category: product.category || "",
      color: item.color || "",
    };
  }).filter(Boolean);
  const sums = totals();
  return {
    at: new Date().toISOString(),
    name: data.name,
    phone: data.phone,
    gmail: data.gmail,
    store: data.store,
    items,
    shipping: sums.ship,
    total: sums.due,
  };
}

function buildRestockUrl(product, gmail) {
  const body = (lang === "en"
    ? [
        `Please tell me when ${product.name} is back.`,
        "Please write to this Gmail when it's back.",
        "",
        `Piece: ${product.name}`,
        `Gmail: ${gmail}`,
      ]
    : [
        `請在 ${product.name} 補貨時通知我。`,
        t("補貨後請寄到這個 Gmail。"),
        "",
        `作品：${product.name}`,
        `Gmail：${gmail}`,
      ]).join("\n");
  const query = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: `${site.email},${gmail}`,
    su: lang === "en" ? "BiJulia restock note" : t("BiJulia 補貨通知"),
    body,
  });
  return `https://mail.google.com/mail/?${query.toString()}`;
}

function onClick(event) {
  const langButton = event.target.closest("[data-set-lang]");
  if (langButton) {
    event.preventDefault();
    setLang(langButton.getAttribute("data-set-lang") || "zh");
    rebuildPage();
    return;
  }
  const tierButton = event.target.closest("[data-set-tier]");
  if (tierButton) {
    event.preventDefault();
    saveMemberTier(tierButton);
    return;
  }
  const roleButton = event.target.closest("[data-set-role]");
  if (roleButton) {
    event.preventDefault();
    saveAccountRole(roleButton);
    return;
  }
  const applyButton = event.target.closest("[data-apply-admin]");
  if (applyButton) {
    event.preventDefault();
    sendAdminApply(applyButton);
    return;
  }
  const reviewButton = event.target.closest("[data-review-application]");
  if (reviewButton) {
    event.preventDefault();
    reviewApplication(reviewButton);
    return;
  }
  const stockButton = event.target.closest("[data-save-stock]");
  if (stockButton) {
    event.preventDefault();
    saveStockRow(stockButton);
    return;
  }
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) {
    event.preventDefault();
    editProduct(editButton.getAttribute("data-edit-product") || "");
    return;
  }
  const listedButton = event.target.closest("[data-set-listed]");
  if (listedButton && listedButton.closest("#catalog-form, [data-stock-row]")) {
    event.preventDefault();
    setListedRow(listedButton);
    return;
  }
  const outfitButton = event.target.closest("[data-set-outfit]");
  if (outfitButton) {
    event.preventDefault();
    setOutfitRow(outfitButton);
    return;
  }
  const approveOrder = event.target.closest("[data-approve-order]");
  if (approveOrder) {
    event.preventDefault();
    approveOrderRow(approveOrder);
    return;
  }
  const gmailButton = event.target.closest("[data-open-gmail]");
  if (gmailButton) {
    event.preventDefault();
    openApprovedGmail(gmailButton);
    return;
  }
  const archiveButton = event.target.closest("[data-archive-order]");
  if (archiveButton) {
    event.preventDefault();
    archiveApprovedOrder(archiveButton);
    return;
  }
  const overviewButton = event.target.closest("[data-overview]");
  if (overviewButton) {
    event.preventDefault();
    const action = overviewButton.getAttribute("data-overview");
    if (action === "refresh") {
      loadOverview();
      return;
    }
    if (action === "reset") {
      overviewState.preset = "month";
      applyOverviewDates(presetRange("month").start, presetRange("month").end, "month");
      return;
    }
    const range = presetRange(action);
    applyOverviewDates(range.start, range.end, action);
    return;
  }
  if (event.target.closest("[data-logout]")) {
    event.preventDefault();
    auth.logoutAccount().then(() => {
      location.href = "/account/";
    });
    return;
  }
  const colorBtn = event.target.closest(".color-option");
  if (colorBtn) {
    const group = colorBtn.closest(".color-options");
    group.querySelectorAll(".color-option").forEach((btn) => {
      const on = btn === colorBtn;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
    const preview = document.querySelector("[data-color-preview]");
    if (preview && colorBtn.dataset.image) {
      preview.src = colorBtn.dataset.image;
      const name = colorBtn.querySelector("span")?.textContent || "";
      const title = document.querySelector(".pdp h1")?.textContent || "";
      preview.alt = `${title}, ${name}`;
    }
    syncColorBuy(colorBtn);
    return;
  }
  const add = event.target.closest("[data-add]");
  if (add) {
    event.preventDefault();
    const product = productBySlug(add.dataset.add);
    if (!product || product.soldOut || product.unlisted) return;
    const scope = add.closest(".pdp");
    const input = scope ? scope.querySelector("[data-qty-input]") : null;
    const qty = input ? Number(input.value) : 1;
    const selected = scope ? scope.querySelector(".color-option.is-on") : null;
    const colorId = selected ? selected.dataset.color || "" : "";
    const tone = colorById(product, colorId);
    if (tone && tone.soldOut) return;
    const max = buyLimit(product, colorId);
    if (max <= 0) return;
    store.addToCart(product.slug, qty, max, colorId);
    openOverlay("drawer");
    return;
  }
  const lineStep = event.target.closest("[data-line-step]");
  if (lineStep) {
    const product = productBySlug(lineStep.dataset.slug);
    const color = lineStep.dataset.color || "";
    const current = store.getCart().find((item) => item.slug === lineStep.dataset.slug && (item.color || "") === color);
    const step = Number(lineStep.dataset.lineStep);
    const tone = product ? colorById(product, color) : null;
    if (product && product.soldOut && step > 0) return;
    if (tone && tone.soldOut && step > 0) return;
    const max = product ? buyLimit(product, color) : 5;
    if (step > 0 && max <= 0) return;
    store.setQty(lineStep.dataset.slug, (current ? current.qty : 1) + step, max, color);
    return;
  }
  const qtyStep = event.target.closest("[data-qty-step]");
  if (qtyStep) {
    const wrap = qtyStep.parentElement;
    const input = wrap.querySelector("[data-qty-input]");
    const max = Number(wrap.dataset.max || 5);
    const next = Math.max(1, Math.min(max, Number(input.value) + Number(qtyStep.dataset.qtyStep)));
    input.value = String(next);
    return;
  }
  const remove = event.target.closest("[data-remove]");
  if (remove) {
    store.removeFromCart(remove.dataset.remove, remove.dataset.color || "");
    return;
  }
  const filter = event.target.closest("[data-filter]");
  if (filter && page === "shop") {
    const url = new URL(location.href);
    const value = filter.dataset.filter;
    if (value === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", value);
    history.pushState({}, "", url);
    renderMain();
    refreshChrome();
    return;
  }
  const togglePassword = event.target.closest("[data-toggle-password]");
  if (togglePassword) {
    event.preventDefault();
    const input = togglePassword.parentElement && togglePassword.parentElement.querySelector("input");
    if (!input) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    togglePassword.setAttribute("aria-pressed", String(show));
    togglePassword.textContent = show ? t("隱藏") : t("顯示");
    return;
  }
  const showRegister = event.target.closest("[data-open-register]");
  if (showRegister && !auth.getProfile() && !auth.getSession() && page !== "account") {
    event.preventDefault();
    openLoginDialog(loginUi.open ? loginUi.opener : showRegister, "register");
    return;
  }
  const showForgot = event.target.closest("[data-open-forgot]");
  if (showForgot && !auth.getProfile() && !auth.getSession() && page !== "account") {
    event.preventDefault();
    openLoginDialog(loginUi.open ? loginUi.opener : showForgot, "forgot");
    return;
  }
  const showLogin = event.target.closest("[data-show-login]");
  if (showLogin && !auth.getProfile() && !auth.getSession() && page !== "account") {
    event.preventDefault();
    openLoginDialog(loginUi.open ? loginUi.opener : showLogin, "login");
    return;
  }
  const loginTrigger = event.target.closest("[data-header-login]");
  if (loginTrigger && (auth.getProfile() || auth.getSession())) {
    event.preventDefault();
    if (!(currentPath().startsWith("/account") && !location.search)) location.href = "/account/";
    return;
  }
  if (loginTrigger && !auth.getProfile() && !auth.getSession()) {
    event.preventDefault();
    if (page === "account") {
      setAuthMode("login");
      return;
    }
    openLoginDialog(loginTrigger, "login");
    return;
  }
  if (event.target.closest("[data-close-login]")) {
    event.preventDefault();
    closeLoginDialog();
    return;
  }
  if (event.target.closest("[data-open-drawer]")) { openOverlay("drawer"); return; }
  if (event.target.closest("[data-open-search]")) { openOverlay("search"); return; }
  if (event.target.closest("[data-open-menu]")) { openOverlay("menu"); return; }
  if (event.target.closest("[data-close-overlay]")) closeOverlays();
}

function syncColorBuy(colorBtn) {
  const pdp = colorBtn.closest(".pdp");
  if (!pdp) return;
  const product = productBySlug(slug);
  if (!product || product.soldOut || !product.colors) return;
  const tone = colorById(product, colorBtn.dataset.color || "");
  const sold = Boolean(tone && tone.soldOut);
  const qty = pdp.querySelector(".pdp-info .qty");
  if (qty) {
    qty.hidden = sold;
    if (!sold) {
      const cap = Math.max(buyLimit(product, tone && tone.id), 1);
      qty.dataset.max = String(cap);
      const input = qty.querySelector("[data-qty-input]");
      if (input) {
        const current = Number(input.value);
        input.value = String(Math.max(1, Math.min(cap, Number.isFinite(current) && current > 0 ? current : 1)));
      }
    }
  }
  const button = pdp.querySelector(".pdp-info > .btn.btn-fill");
  if (!button) return;
  button.classList.toggle("is-sold", sold);
  button.disabled = sold;
  if (sold) {
    button.removeAttribute("data-add");
    button.innerHTML = `<img class="sold-out-mark" src="/images/sold-out.png" alt="Sold out">`;
    return;
  }
  button.setAttribute("data-add", product.slug);
  button.textContent = "Add to bag";
}

async function saveStockRow(button) {
  const slug = button.getAttribute("data-save-stock") || "";
  const product = productBySlug(slug);
  const row = button.closest("[data-stock-row]");
  const note = document.getElementById("admin-note");
  const reject = () => {
    if (note) note.textContent = t("存貨要是 0 或更大的整數。");
  };
  if (!product || !row) {
    reject();
    return;
  }
  let payload;
  let summary;
  if (product.colors && product.colors.length) {
    const colorStock = {};
    for (const color of product.colors) {
      const input = row.querySelector(`[data-color-stock="${color.id}"]`);
      const raw = String(input && input.value || "").trim();
      if (!/^\d+$/.test(raw)) {
        reject();
        return;
      }
      colorStock[color.id] = Number(raw);
    }
    payload = colorStock;
    summary = product.colors.map((color) => `${color.name} ${colorStock[color.id]}`).join("、");
  } else {
    const input = row.querySelector("input");
    const raw = String(input && input.value || "").trim();
    const stock = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(stock)) {
      reject();
      return;
    }
    payload = stock;
    summary = String(stock);
  }
  button.disabled = true;
  const result = await auth.saveStock(product, payload);
  button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("存貨沒有存起來。");
    return;
  }
  const applied = { slug: product.slug, name: product.name, image: product.image };
  if (payload && typeof payload === "object") {
    applied.color_stock = payload;
    applied.stock = product.colors.reduce((sum, color) => sum + payload[color.id], 0);
  } else {
    applied.stock = payload;
  }
  applyCatalog([applied]);
  if (note) note.textContent = tx(`${product.name} 的存貨已改成 ${summary}。`, `${product.name} stock is now ${summary}.`);
  loadAdminLists();
}

async function completeCatalogCopy(form) {
  const pairs = [
    ["name_zh", "name_en"],
    ["description_zh", "description_en"],
  ];
  for (const [zhName, enName] of pairs) {
    const zh = form.elements[zhName];
    const en = form.elements[enName];
    if (!zh || !en) continue;
    try {
      if (zh.value.trim() && !en.value.trim()) {
        en.value = await translateText(zh.value, "zh-TW", "en");
        en.dataset.auto = "1";
      } else if (en.value.trim() && !zh.value.trim()) {
        zh.value = await translateText(en.value, "en", "zh-TW");
        zh.dataset.auto = "1";
      }
    } catch {
      /* 一邊沒翻成，仍可先存已寫的語言。 */
    }
  }
}

function catalogCopy(form) {
  const nameZh = String(form.elements.name_zh?.value || "").trim();
  const nameEn = String(form.elements.name_en?.value || "").trim();
  const descriptionZh = String(form.elements.description_zh?.value || "").trim();
  const descriptionEn = String(form.elements.description_en?.value || "").trim();
  return {
    nameZh,
    nameEn,
    descriptionZh,
    descriptionEn,
    name: nameEn || nameZh,
    description: descriptionZh || descriptionEn,
  };
}

function markCopyManual(field) {
  if (field) field.dataset.auto = "";
}

const copyTranslate = { timer: 0, seq: 0 };

function scheduleCatalogTranslate(field) {
  const form = field?.form;
  if (!form || form.id !== "catalog-form" || !field.dataset.copy) return;
  markCopyManual(field);
  const otherLang = field.dataset.lang === "zh" ? "en" : "zh";
  const other = form.querySelector(`[data-copy="${field.dataset.copy}"][data-lang="${otherLang}"]`);
  if (!other) return;
  if (other.value.trim() && other.dataset.auto !== "1") return;
  window.clearTimeout(copyTranslate.timer);
  const source = field.value;
  const seq = ++copyTranslate.seq;
  const note = document.getElementById("catalog-translate");
  if (!source.trim()) {
    if (other.dataset.auto === "1") other.value = "";
    if (note) note.textContent = "";
    return;
  }
  if (note) note.textContent = t("翻譯中。");
  copyTranslate.timer = window.setTimeout(async () => {
    try {
      const translated = await translateText(source, field.dataset.lang === "zh" ? "zh-TW" : "en", otherLang === "zh" ? "zh-TW" : "en");
      if (seq !== copyTranslate.seq) return;
      if (other.value.trim() && other.dataset.auto !== "1") return;
      other.value = translated;
      other.dataset.auto = "1";
      if (note) note.textContent = "";
    } catch {
      if (seq !== copyTranslate.seq) return;
      if (note) note.textContent = t("翻譯沒有完成，可以自己填另一種語言。");
    }
  }, 450);
}

function editProduct(slug) {
  const product = productBySlug(slug);
  const form = document.getElementById("catalog-form");
  const note = document.getElementById("catalog-editing");
  if (!product || !form) return;
  const english = productEnglishCopy(product.slug);
  form.elements.slug.value = product.slug;
  form.elements.name_zh.value = product.nameZh || "";
  form.elements.name_en.value = product.nameEn || product.name || "";
  form.elements.name_zh.dataset.auto = "";
  form.elements.name_en.dataset.auto = "";
  form.elements.price.value = String(Math.max(0, Math.round(Number(product.price) || 0)));
  form.elements.category.value = product.category === "sticker" ? "sticker" : "necklace";
  const counted = product.colors && product.colors.some((color) => Number.isInteger(color.stock));
  if (counted) form.elements.stock.value = String(product.colors.reduce((sum, color) => sum + color.stock, 0));
  else if (Number.isInteger(product.stock)) form.elements.stock.value = String(product.stock);
  else if (product.soldOut) form.elements.stock.value = "0";
  else form.elements.stock.value = "";
  form.elements.description_zh.value = product.descriptionZh || product.description || "";
  form.elements.description_en.value = product.descriptionEn || english?.description || "";
  form.elements.description_zh.dataset.auto = "";
  form.elements.description_en.dataset.auto = "";
  form.elements.photo.required = false;
  const submit = form.querySelector("[type=submit]");
  if (submit) submit.textContent = t("儲存");
  const unlist = form.querySelector("[data-set-listed]");
  if (unlist) {
    unlist.hidden = false;
    unlist.setAttribute("data-set-listed", product.slug);
    unlist.setAttribute("data-listed", product.unlisted ? "1" : "0");
    unlist.textContent = product.unlisted ? t("上架") : t("下架");
  }
  if (note) {
    note.textContent = counted
      ? tx(`正在編輯 ${product.name}。不換照片就留空。顏色存貨請在上面的表格改。`, `Editing ${product.name}. Leave the photo empty to keep it. Change color stock in the table above.`)
      : tx(`正在編輯 ${product.name}。不換照片就留空。`, `Editing ${product.name}. Leave the photo empty to keep it.`);
  }
  const editor = document.getElementById("catalog-editor");
  if (editor) editor.scrollIntoView({ block: "center" });
}

async function saveEditedProduct(form) {
  const note = document.getElementById("admin-note");
  await completeCatalogCopy(form);
  const data = new FormData(form);
  const product = productBySlug(String(data.get("slug") || "").trim());
  const copy = catalogCopy(form);
  const name = copy.name;
  const price = Number(data.get("price"));
  const stock = Number(data.get("stock"));
  const category = data.get("category") === "sticker" ? "sticker" : "necklace";
  const description = copy.description;
  const file = data.get("photo");
  if (!product || !name || !Number.isInteger(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
    if (note) note.textContent = t("請填名稱、價格和存貨。價格和存貨都要是整數。");
    return;
  }
  if (file && file.size > 8 * 1024 * 1024) {
    if (note) note.textContent = t("照片要小於 8MB。");
    return;
  }
  const button = form.querySelector("[type=submit]");
  if (button) button.disabled = true;
  const result = await auth.updateProduct({
    product,
    name,
    nameZh: copy.nameZh,
    nameEn: copy.nameEn,
    price,
    stock,
    category,
    description,
    descriptionZh: copy.descriptionZh,
    descriptionEn: copy.descriptionEn,
    file: file && file.size ? file : null,
  });
  if (button) button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("商品沒有存起來。");
    return;
  }
  applyCatalog([result.row]);
  if (note) note.textContent = tx(`${name} 已儲存。`, `${name} is saved.`);
  loadAdminLists();
}

async function setListedRow(button) {
  const note = document.getElementById("admin-note");
  const product = productBySlug(button.getAttribute("data-set-listed") || "");
  const listed = button.getAttribute("data-listed") === "1";
  if (!product) return;
  button.disabled = true;
  const result = await auth.setProductListed(product, listed);
  button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("沒有改成。");
    return;
  }
  applyCatalog([result.row]);
  if (note) note.textContent = listed ? tx(`${product.name} 已上架。`, `${product.name} is listed.`) : tx(`${product.name} 已下架。`, `${product.name} is unlisted.`);
  loadAdminLists();
}

async function uploadOutfit(form) {
  const note = document.getElementById("admin-note");
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const slug = String(data.get("slug") || "").trim();
  const file = data.get("photo");
  if (!name) {
    if (note) note.textContent = t("請填穿搭名稱。");
    return;
  }
  if (!file || !file.size) {
    if (note) note.textContent = t("請選一張穿搭照片。");
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    if (note) note.textContent = t("照片要小於 8MB。");
    return;
  }
  const button = form.querySelector("[type=submit]");
  if (button) button.disabled = true;
  const result = await auth.createOutfit({ name, slug, file });
  if (button) button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("穿搭沒有上架。");
    return;
  }
  if (result.row) uploadedOutfits = uploadedOutfits.concat(result.row);
  form.reset();
  if (note) note.textContent = tx(`${name} 已上架到 Outfit。`, `${name} is now in Outfits.`);
  refreshOutfitDesk();
}

async function setOutfitRow(button) {
  const note = document.getElementById("admin-note");
  const id = button.getAttribute("data-set-outfit") || "";
  const listed = button.getAttribute("data-outfit-listed") === "1";
  const current = uploadedOutfits.find((row) => row.id === id);
  if (!id) return;
  button.disabled = true;
  const result = await auth.setOutfitListed(id, listed);
  button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("沒有改成。");
    return;
  }
  const name = (result.row && result.row.name) || (current && current.name) || t("這張穿搭");
  if (note) note.textContent = listed ? tx(`${name} 已上架。`, `${name} is listed.`) : tx(`${name} 已從 Outfit 拿下。`, `${name} was taken off Outfits.`);
  refreshOutfitDesk();
}

async function uploadProduct(form) {
  const note = document.getElementById("admin-note");
  await completeCatalogCopy(form);
  const data = new FormData(form);
  const copy = catalogCopy(form);
  const name = copy.name;
  const price = Number(data.get("price"));
  const stock = Number(data.get("stock"));
  const category = data.get("category") === "sticker" ? "sticker" : "necklace";
  const description = copy.description;
  const file = data.get("photo");
  if (!name || !Number.isInteger(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
    if (note) note.textContent = t("請填名稱、價格和存貨。價格和存貨都要是整數。");
    return;
  }
  if (!file || !file.size) {
    if (note) note.textContent = t("請選一張照片。");
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    if (note) note.textContent = t("照片要小於 8MB。");
    return;
  }
  const button = form.querySelector("button");
  if (button) button.disabled = true;
  const result = await auth.createProduct({
    name,
    nameZh: copy.nameZh,
    nameEn: copy.nameEn,
    price,
    stock,
    category,
    description,
    descriptionZh: copy.descriptionZh,
    descriptionEn: copy.descriptionEn,
    file,
    taken: products.map((item) => item.slug),
  });
  if (button) button.disabled = false;
  if (!result.ok) {
    if (note) note.textContent = result.message || t("商品沒有上傳。");
    return;
  }
  applyCatalog([result.row]);
  form.reset();
  form.querySelectorAll("[data-copy]").forEach((field) => { field.dataset.auto = ""; });
  const translateNote = document.getElementById("catalog-translate");
  if (translateNote) translateNote.textContent = "";
  if (note) note.textContent = tx(`${name} 已上傳。`, `${name} is uploaded.`);
  loadAdminLists();
}

async function onSubmit(event) {
  if (event.target.id === "overview-filter") {
    event.preventDefault();
    const data = new FormData(event.target);
    applyOverviewDates(String(data.get("start") || ""), String(data.get("end") || ""), "custom");
    return;
  }
  if (event.target.id === "catalog-form") {
    event.preventDefault();
    const slug = String(new FormData(event.target).get("slug") || "").trim();
    if (slug) saveEditedProduct(event.target);
    else uploadProduct(event.target);
    return;
  }
  if (event.target.id === "outfit-form") {
    event.preventDefault();
    uploadOutfit(event.target);
    return;
  }
  if (event.target.id === "search-form") {
    event.preventDefault();
    return;
  }
  if (event.target.id === "letter-form") {
    event.preventDefault();
    const input = event.target.querySelector("input");
    const note = document.getElementById("letter-note");
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      note.textContent = t("請留下有效的電子郵件。");
      return;
    }
    try { localStorage.setItem("bijulia-letter", email); } catch { /* ignore */ }
    note.textContent = t("謝謝。在訂閱名單接上之前，這個地址只留在這台瀏覽器裡。");
    input.value = "";
    return;
  }
  if (event.target.id === "restock") {
    event.preventDefault();
    const gmail = String(new FormData(event.target).get("gmail") || "").trim();
    const note = event.target.querySelector(".form-note");
    if (!/@gmail\.com$/i.test(gmail)) {
      note.textContent = t("請留下 Gmail。");
      return;
    }
    const product = productBySlug(slug);
    if (!product) return;
    window.open(buildRestockUrl(product, gmail), "_blank", "noopener");
    note.textContent = t("Gmail 已打開。請按寄出，補貨後才會寄到這個地址。");
    return;
  }
  if (event.target.id === "csv-export") {
    event.preventDefault();
    exportOrdersCsv(event.target);
    return;
  }
  if (event.target.id === "request-form") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const note = event.target.querySelector(".form-note");
    const phone = String(data.phone || "").replace(/\D/g, "");
    if (!/^09\d{8}$/.test(phone)) {
      note.textContent = t("電話要是 09 開頭的十個數字。");
      return;
    }
    data.phone = phone;
    const gmail = String(data.gmail || "").trim();
    if (!/@gmail\.com$/i.test(gmail)) {
      note.textContent = t("請留下 Gmail。");
      return;
    }
    data.gmail = gmail;
    if (!String(data.name || "").trim()) {
      note.textContent = t("請留下姓名。");
      return;
    }
    if (!sevenValues || !sevenValues.has(String(data.store || ""))) {
      note.textContent = sevenStores
        ? t("請從清單選一間 7-ELEVEN。")
        : t("門市清單沒有載入。");
      return;
    }
    if (!event.target.dataset.token) event.target.dataset.token = crypto.randomUUID();
    const order = orderSnapshot(data);
    order.clientToken = event.target.dataset.token;
    const button = event.target.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    note.textContent = t("送出中。");
    const result = await auth.placeOrder(order);
    if (!result.ok) {
      note.textContent = result.code === "unconfigured"
        ? t("沒有接上 Supabase，訂單沒有送出。")
        : (result.message || t("訂單沒有送出。"));
      if (button) button.disabled = false;
      return;
    }
    store.clearCart();
    location.href = "/checkout/?sent=1";
    return;
  }
  if (event.target.id === "login-form") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const note = document.getElementById("login-note");
    const button = event.target.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    if (note) note.textContent = t("送出中。");
    const result = await auth.loginAccount(data.email, data.password);
    if (!result.ok) {
      if (note) {
        note.textContent = result.code === "unconfigured"
          ? t("沒有接上 Supabase，無法登入。")
          : (result.message || t("沒有登入。"));
      }
      if (button) button.disabled = false;
      return;
    }
    closeLoginDialog({ restore: false });
    return;
  }
  if (event.target.id === "register-form") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const note = document.getElementById("register-note");
    const phone = String(data.phone || "").replace(/\D/g, "");
    if (!String(data.name || "").trim()) {
      note.textContent = t("請留下姓名。");
      return;
    }
    if (!/^09\d{8}$/.test(phone)) {
      note.textContent = t("電話要是 09 開頭的十個數字。");
      return;
    }
    const email = String(data.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      note.textContent = t("請留下有效的電子郵件。");
      return;
    }
    paintPasswordHints(event.target);
    if (!passwordReady(data.password)) {
      note.textContent = t("密碼至少要六個字。");
      return;
    }
    if (data.password !== data.confirm) {
      note.textContent = t("兩次密碼不一樣。");
      return;
    }
    const button = event.target.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    note.textContent = t("送出中。");
    const result = await auth.registerAccount({
      name: String(data.name).trim(),
      phone,
      email,
      address: "",
      password: String(data.password),
    });
    if (!result.ok) {
      note.textContent = result.code === "unconfigured"
        ? t("沒有接上 Supabase，帳號沒有建立。")
        : (result.message || t("沒有完成註冊。"));
      if (button) button.disabled = false;
      return;
    }
    if (result.needsVerification) {
      event.target.reset();
      note.textContent = t("帳號已記下，但這個專案仍要求驗證信，所以現在還不能登入。");
      if (button) button.disabled = false;
      return;
    }
    note.textContent = t("已註冊並登入。不用驗證信箱，也不用等管理者核准。");
    return;
  }
  if (event.target.id === "forgot-form") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const note = document.getElementById("forgot-note");
    const email = String(data.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      note.textContent = t("請留下有效的電子郵件。");
      return;
    }
    const button = event.target.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    note.textContent = t("送出中。");
    const result = await auth.requestPasswordReset(email);
    if (button) button.disabled = false;
    note.textContent = result.ok
      ? t("如果這個信箱有帳號，重設密碼的信已經寄出。")
      : (result.message || t("重設信沒有寄出。"));
    return;
  }
  if (event.target.id === "reset-form") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const note = document.getElementById("reset-note");
    paintPasswordHints(event.target);
    if (!passwordReady(data.password)) {
      note.textContent = t("密碼至少要六個字。");
      return;
    }
    if (data.password !== data.confirm) {
      note.textContent = t("兩次密碼不一樣。");
      return;
    }
    const button = event.target.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    note.textContent = t("送出中。");
    const result = await auth.updatePassword(String(data.password));
    if (!result.ok) {
      note.textContent = result.message || t("密碼沒有改成。");
      if (button) button.disabled = false;
      return;
    }
    note.textContent = t("密碼已改好。");
  }
}

function onChange(event) {
  if (event.target.matches("[data-currency]")) {
    setCurrency(event.target.value);
    return;
  }
  if (event.target.id === "overview-start" || event.target.id === "overview-end") {
    const start = document.getElementById("overview-start")?.value || "";
    const end = document.getElementById("overview-end")?.value || "";
    applyOverviewDates(start, end, "custom");
    return;
  }
  if (!event.target.matches("[data-sort]")) return;
  const url = new URL(location.href);
  const value = event.target.value;
  if (value === "featured") url.searchParams.delete("sort");
  else url.searchParams.set("sort", value);
  history.pushState({}, "", url);
  renderMain();
  refreshChrome();
}

function onInput(event) {
  if (event.target.id === "store-search") {
    sevenPick.query = event.target.value;
    const selectedName = sevenPick.value ? sevenPick.value.slice(0, sevenPick.value.indexOf("（")) : "";
    if (sevenPick.query !== selectedName) clearStorePick();
    sevenOpen = storeQueryKey(sevenPick.query).length > 0;
    sevenActive = 0;
    if (!sevenStores && sevenOpen) {
      loadSeven().then(() => paintStoreList()).catch(() => paintStoreList());
    }
    paintStoreList();
    return;
  }
  if (event.target.id === "q") renderSearch(event.target.value);
  if (event.target.closest("#catalog-form") && event.target.matches("[data-copy]")) scheduleCatalogTranslate(event.target);
  if (event.target.closest("#register-form, #reset-form") && (event.target.name === "password" || event.target.name === "confirm")) {
    paintPasswordHints(event.target.form);
  }
  if (event.target.matches("[data-qty-input]")) {
    const max = Number(event.target.parentElement.dataset.max || 5);
    let value = Math.round(Number(event.target.value));
    if (!Number.isFinite(value) || value < 1) value = 1;
    event.target.value = String(Math.min(max, value));
  }
}

function onKey(event) {
  if (event.target.id === "store-search") {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!storeQueryKey(sevenPick.query)) return;
      if (!sevenOpen) {
        event.preventDefault();
        sevenOpen = true;
        sevenActive = event.key === "ArrowUp" ? -1 : 0;
        const finish = () => {
          const count = Math.min(12, searchSeven(sevenPick.query).length);
          if (sevenActive < 0) sevenActive = Math.max(0, count - 1);
          paintStoreList();
        };
        if (!sevenStores) loadSeven().then(finish).catch(finish);
        else finish();
        return;
      }
      if (!sevenHits.length) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      sevenActive = (sevenActive + step + sevenHits.length) % sevenHits.length;
      paintStoreList();
      return;
    }
    if (event.key === "Enter" && sevenOpen && sevenHits.length && !event.isComposing) {
      event.preventDefault();
      chooseStore(sevenHits[sevenActive] ?? sevenHits[0]);
      return;
    }
    if (event.key === "Escape" && sevenOpen) {
      event.preventDefault();
      sevenOpen = false;
      paintStoreList();
      return;
    }
  }
  if (loginUi.open && event.key === "Tab") {
    trapLoginTab(event);
    return;
  }
  if (event.key === "Escape") {
    if (loginUi.open) {
      event.preventDefault();
      closeLoginDialog();
      return;
    }
    closeOverlays();
  }
}

function bindLooks() {
  const marquee = document.querySelector(".look-marquee");
  if (!marquee || marquee.dataset.bound) return;
  const track = marquee.querySelector(".look-track");
  const set = marquee.querySelector(".look-set");
  if (!track || !set) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  marquee.dataset.bound = "1";
  let offset = 0;
  let paused = false;
  let slide = null;
  const speed = 0.4;
  function limit() {
    return set.getBoundingClientRect().width;
  }
  function draw() {
    const span = limit();
    if (span > 0) offset = ((offset % span) + span) % span;
    track.style.transform = `translateX(${-offset}px)`;
  }
  function frame(now) {
    if (slide) {
      const t = Math.min(1, (now - slide.start) / 480);
      const eased = 1 - Math.pow(1 - t, 3);
      offset = slide.from + (slide.to - slide.from) * eased;
      if (t >= 1) slide = null;
    } else if (!paused) {
      offset += speed;
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  marquee.addEventListener("mouseenter", () => { paused = true; });
  marquee.addEventListener("mouseleave", () => { paused = false; });
  function nudge(dir) {
    const card = marquee.querySelector(".look");
    const distance = (card ? card.getBoundingClientRect().width : 280) + 20;
    slide = { from: offset, to: offset + dir * distance, start: performance.now() };
  }
  marquee.querySelector(".look-next").addEventListener("click", () => nudge(1));
  marquee.querySelector(".look-prev").addEventListener("click", () => nudge(-1));
}

function bindColorSwipes() {
  document.querySelectorAll(".color-swipe").forEach((scroller) => {
    if (scroller.dataset.bound) return;
    scroller.dataset.bound = "1";
    let dragging = false;
    let moved = false;
    let startX = 0;
    let scrollLeft = 0;
    scroller.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      dragging = true;
      moved = false;
      startX = event.clientX;
      scrollLeft = scroller.scrollLeft;
      scroller.setPointerCapture(event.pointerId);
    });
    scroller.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const dx = event.clientX - startX;
      if (Math.abs(dx) > 6) moved = true;
      scroller.scrollLeft = scrollLeft - dx;
    });
    function release() {
      if (!dragging) return;
      dragging = false;
      const width = scroller.clientWidth || 1;
      const index = Math.round(scroller.scrollLeft / width);
      scroller.scrollTo({ left: index * width, behavior: "smooth" });
    }
    scroller.addEventListener("pointerup", release);
    scroller.addEventListener("pointercancel", release);
    scroller.addEventListener("click", (event) => {
      if (!moved) return;
      event.preventDefault();
      event.stopPropagation();
      moved = false;
    }, true);
  });
}

function rebuildPage() {
  ui.drawer = false;
  ui.search = false;
  ui.menu = false;
  loginUi.open = false;
  [...document.body.children].forEach((node) => {
    if (node.tagName === "SCRIPT" || node.tagName === "NOSCRIPT") return;
    node.remove();
  });
  document.body.insertAdjacentHTML("afterbegin", shell());
  renderMain();
  bindLooks();
  bindColorSwipes();
  refreshChrome();
  applyOverlay();
}

function boot() {
  setLang(lang);
  onFx(() => {
    if (page !== "shop" && !(page === "product" && currencyCode() !== "TWD")) return;
    renderMain();
    bindColorSwipes();
  });
  startFx(page);
  onPlace(() => refreshConsignment());
  onCalendar(() => paintHolidayNotice());
  document.body.insertAdjacentHTML("afterbegin", shell());
  renderMain();
  bindLooks();
  bindColorSwipes();
  refreshChrome();
  applyOverlay();
  if (location.hash) {
    const target = document.querySelector(location.hash);
    if (target) target.scrollIntoView();
  }
  document.addEventListener("click", onClick);
  document.addEventListener("pointerdown", (event) => {
    const option = event.target.closest("[data-store]");
    if (option) {
      event.preventDefault();
      chooseStore(Number(option.dataset.store));
      return;
    }
    if (sevenOpen && !event.target.closest(".store-field")) {
      sevenOpen = false;
      paintStoreList();
    }
  });
  document.addEventListener("submit", onSubmit);
  document.addEventListener("change", onChange);
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", onKey);
  document.addEventListener("focusin", (event) => {
    if (!loginUi.open) return;
    const panel = document.querySelector("#login-dialog .login-panel");
    if (panel && !panel.contains(event.target)) {
      const form = panel.querySelector(authFormSelector());
      const field = form && form.querySelector("input");
      (field || panel).focus();
    }
  });
  window.addEventListener("popstate", () => {
    renderMain();
    bindColorSwipes();
    refreshChrome();
  });
  const cartSync = { id: "", quiet: false, timer: 0 };
  function mergeCarts(local, remote) {
    const map = new Map();
    [...remote, ...local].forEach((item) => {
      if (!item || typeof item.slug !== "string") return;
      const qty = Math.round(Number(item.qty));
      if (!qty || qty < 1) return;
      const color = item.color || "";
      const key = `${item.slug}|${color}`;
      const prev = map.get(key);
      if (!prev || qty > prev.qty) map.set(key, color ? { slug: item.slug, qty, color } : { slug: item.slug, qty });
    });
    return [...map.values()];
  }
  async function pullCart() {
    const profile = auth.getProfile();
    if (!profile?.id || cartSync.id === profile.id) return;
    cartSync.id = profile.id;
    const remote = await auth.loadCart();
    if (!remote.ok) return;
    const local = store.getCart();
    const merged = mergeCarts(local, remote.items);
    if (!merged.length && local.length) return;
    cartSync.quiet = true;
    store.replaceCart(merged);
    cartSync.quiet = false;
    if (remote.items.length || store.getCart().length) auth.saveCart(store.getCart());
  }
  store.subscribe(() => {
    if (page === "cart" || page === "checkout") renderMain();
    refreshChrome();
    if (cartSync.quiet || !auth.getProfile()?.id) return;
    clearTimeout(cartSync.timer);
    cartSync.timer = setTimeout(() => auth.saveCart(store.getCart()), 400);
  });
  auth.onChange(() => {
    authReady = true;
    if (auth.isRecovering()) {
      if (page !== "account") history.replaceState({}, "", "/account/?view=reset");
      openLoginDialog(document.querySelector("[data-header-login]"), "reset");
    } else if ((auth.getProfile() || auth.getSession()) && loginUi.open) closeLoginDialog({ restore: false });
    if (!auth.getProfile()) cartSync.id = "";
    else pullCart();
    if (page === "account" || page === "cart" || page === "checkout") renderMain();
    refreshChrome();
  });
  auth.init();
  auth.listCatalog().then((result) => {
    if (!result.ok || !result.rows.length) return;
    applyCatalog(result.rows);
    renderMain();
    bindLooks();
    bindColorSwipes();
    refreshChrome();
  });
  auth.listOutfits().then((result) => {
    if (!result.ok) return;
    uploadedOutfits = result.rows;
    if (page !== "outfit") return;
    renderMain();
    refreshChrome();
  });
}

boot();
