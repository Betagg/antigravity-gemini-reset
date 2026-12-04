/* OpenPanel browser integration. Only the public client ID belongs here. */
(function () {
  "use strict";
  var clientId = document.currentScript && document.currentScript.dataset.openpanelClientId;
  if (!clientId || window.agyTrack) return;
  var production = location.hostname === "reset.example";
  var campaignKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"];
  var storageKey = "agy-attribution-v1";
  var sessionLength = 30 * 60 * 1000;
  var attribution = null;
  var memoryRecord = null;
  var engaged = false;
  var visibleSince = document.hidden ? null : Date.now();
  var visibleTime = 0;

  function privateUrl(value) {
    try {
      var url = new URL(value, location.origin);
      return /(?:^|\/)api(?:\/|$)/.test(url.pathname) ||
        /(?:^|\/)advertise\/manage(?:\/|$)/.test(url.pathname) ||
        ["session_id", "token", "secret", "email", "key"].some(function (key) { return url.searchParams.has(key); });
    } catch (_) { return true; }
  }

  function safeUrl(value, keepCampaign) {
    try {
      var url = new URL(value, location.origin);
      if (!/^https?:$/.test(url.protocol) || privateUrl(url.href)) return "";
      var clean = new URL(url.origin + url.pathname);
      if (keepCampaign) campaignKeys.forEach(function (key) {
        var value = url.searchParams.get(key);
        if (value) clean.searchParams.set(key, value.slice(0, 160));
      });
      return clean.href;
    } catch (_) { return ""; }
  }

  function readAttribution() {
    var now = Date.now();
    var url = new URL(location.href);
    var incoming = {};
    campaignKeys.forEach(function (key) {
      var value = url.searchParams.get(key);
      if (value) incoming[key] = value.slice(0, 160);
    });
    // Click IDs imply paid traffic, but their identifying values are never sent.
    if (!incoming.utm_source) {
      if (url.searchParams.has("gclid") || url.searchParams.has("gbraid") || url.searchParams.has("wbraid")) {
        incoming.utm_source = "google"; incoming.utm_medium = incoming.utm_medium || "cpc";
      } else if (url.searchParams.has("msclkid")) {
        incoming.utm_source = "bing"; incoming.utm_medium = incoming.utm_medium || "cpc";
      }
    }
    var stored = memoryRecord;
    if (!stored) {
      try { stored = JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) { /* Storage can be blocked. */ }
    }
    var valid = stored && typeof stored.lastSeen === "number" && now - stored.lastSeen < sessionLength && stored.properties;
    var hasCampaign = Object.keys(incoming).length > 0;
    var changedCampaign = hasCampaign && (!valid || campaignKeys.some(function (key) {
      return (stored.properties[key] || "") !== (incoming[key] || "");
    }));
    if (!attribution || !valid || changedCampaign) {
      if (valid && !changedCampaign) {
        attribution = stored.properties;
        engaged = stored.engaged === true;
      }
      else {
        var referrer = safeUrl(document.referrer, false);
        var external = referrer && new URL(referrer).hostname !== location.hostname;
        attribution = Object.assign({
          utm_source: external ? new URL(referrer).hostname : "direct",
          utm_medium: external ? "referral" : "none",
          utm_campaign: "", utm_content: "", utm_term: "", utm_id: "",
          landing_page: safeUrl(location.href, false),
          entry_referrer: external ? referrer : "",
        }, incoming);
        engaged = false;
        visibleTime = 0;
        visibleSince = document.hidden ? null : now;
      }
    }
    memoryRecord = { lastSeen: now, properties: attribution, engaged: engaged };
    try { sessionStorage.setItem(storageKey, JSON.stringify(memoryRecord)); } catch (_) { /* In-memory attribution still works. */ }
    return Object.assign({}, attribution, { language: document.documentElement.lang || "en" });
  }

  window.op = window.op || (function () {
    var queue = [];
    return new Proxy(function () { if (arguments.length) queue.push(Array.prototype.slice.call(arguments)); }, {
      get: function (target, key) {
        if (key === "q") return queue;
        if (key === "call" || key === "apply" || key === "bind") return target[key];
        return function () { queue.push([key].concat(Array.prototype.slice.call(arguments))); };
      },
      has: function (_, key) { return key === "q"; },
    });
  })();

  function filter(event) {
    if (!production || privateUrl(location.href) || event.type !== "track") return false;
    var properties = event.payload.properties || (event.payload.properties = {});
    Object.assign(properties, readAttribution());
    // The SDK supplies full URLs by default. Keep only public paths and UTM keys.
    if (properties.__path) properties.__path = safeUrl(properties.__path, true);
    if (properties.__referrer) properties.__referrer = safeUrl(properties.__referrer, false);
    return true;
  }

  window.op("init", {
    clientId: clientId,
    trackScreenViews: true,
    trackOutgoingLinks: false,
    trackAttributes: false,
    filter: filter,
  });
  window.op("setGlobalProperties", readAttribution());

  var allowedEvents = ["telegram_click", "email_subscribe_open", "email_subscribe_requested", "notifications_enabled", "prayer_accepted", "share_click", "sponsor_click", "checkout_started", "outbound_click", "engaged_visit", "ad_impression", "ad_click", "advertise_open", "advertise_contact"];
  window.agyTrack = function (name, properties) {
    try {
      if (!production || privateUrl(location.href) || allowedEvents.indexOf(name) === -1) return;
      window.op("track", name, Object.assign({}, readAttribution(), properties));
    } catch (_) { /* Analytics must never interrupt a user action. */ }
  };

  document.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) return;
    var target = event.target.closest("[data-analytics-event]");
    if (target) {
      var properties = {};
      ["placement", "plan", "product"].forEach(function (key) {
        if (target.dataset[key]) properties[key] = target.dataset[key].slice(0, 160);
      });
      window.agyTrack(target.dataset.analyticsEvent, properties);
      return;
    }
    var link = event.target.closest("a[href]");
    if (!link) return;
    if (link.hasAttribute("data-ad-slot")) return;
    var href = safeUrl(link.href, false);
    if (href && new URL(href).origin !== location.origin) {
      window.agyTrack("outbound_click", { destination: href });
    }
  });

  function updateEngagement() {
    var now = Date.now();
    if (visibleSince !== null) visibleTime += now - visibleSince;
    visibleSince = document.hidden ? null : now;
    if (!engaged && !document.hidden && visibleTime >= 30000) {
      engaged = true;
      window.agyTrack("engaged_visit", { visible_seconds: 30 });
    }
  }
  document.addEventListener("visibilitychange", updateEngagement);
  window.setInterval(updateEngagement, 1000);

  // Local previews exercise the integration without sending production events.
  if (production && !privateUrl(location.href)) {
    var script = document.createElement("script");
    script.src = "https://openpanel.dev/op1.js";
    script.async = true;
    document.head.appendChild(script);
  }
})();
