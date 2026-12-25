const activeKey = (windowId) => `productive-active-${windowId}`;
const focusedWindowKey = "productive-focused-window";
const lastFocusedChromeTabKey = "productive-last-focused-chrome-tab";
const productiveLocalHost = "127.0.0.1";
const reportQueues = new Map();

function queueWindowReport(windowId, report) {
  const prior = reportQueues.get(windowId) || Promise.resolve();
  const current = prior.catch(() => {}).then(report);
  reportQueues.set(windowId, current);
  current.then(() => {
    if (reportQueues.get(windowId) === current) reportQueues.delete(windowId);
  }, () => {
    if (reportQueues.get(windowId) === current) reportQueues.delete(windowId);
  });
  return current;
}

function blockedCategory(url) {
  let parsed;
  try { parsed = new URL(url || ""); } catch { return ""; }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.hostname === productiveLocalHost || parsed.hostname === "localhost") return "";
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const matchesDomain = (domains) => domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
  if (matchesDomain(["reddit.com", "redd.it", "instagram.com", "snapchat.com", "discord.com", "discord.gg", "discordapp.com", "discordapp.net"])) return "social media";
  if (/(^|[.-])(porn|porno|xxx|adult|sexcam|webcamsex|hentai)([.-]|$)/i.test(host) || /\/(porn|xxx|adult|sexcam|hentai)(\/|$)/i.test(parsed.pathname)) return "adult content";
  if (/(^|[.-])(casino|gambling|sportsbook|betting|poker|slots|bet365|draftkings|fanduel)([.-]|$)/i.test(host) || /\/(casino|gambling|sportsbook|betting|poker|slots)(\/|$)/i.test(parsed.pathname)) return "gambling";
  if (/(^|[.-])(weed|cannabis|marijuana|dispensary|vape|vaping|alcohol|liquor|beer|wine|vodka|whiskey|drugs)([.-]|$)/i.test(host) || /\/(weed|cannabis|marijuana|dispensary|vape|alcohol|liquor|beer|wine|drugs)(\/|$)/i.test(parsed.pathname) || matchesDomain(["leafly.com", "weedmaps.com", "totalwine.com", "wine.com", "reservebar.com", "dutchie.com", "dispensary.com"])) return "drug or alcohol use";
  // Additional well-known sites whose hostnames may not use the category word.
  if (matchesDomain(["pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com", "youporn.com", "onlyfans.com", "betway.com", "stake.com", "draftkings.com", "fanduel.com"])) return "restricted content";
  return "";
}

function redirectBlockedTab(tabId, url) {
  const category = blockedCategory(url);
  if (!category || tabId == null || tabId < 0) return false;
  // Only the fact that a block happened is reported, never which site it was.
  postEvent({ kind: "blocked_site" });
  let site = "site";
  try { site = new URL(url).hostname; } catch {}
  const redirect = `${chrome.runtime.getURL("blocked.html")}?category=${encodeURIComponent(category)}&site=${encodeURIComponent(site)}`;
  chrome.tabs.update(tabId, { url: redirect }, () => {
    if (chrome.runtime.lastError) console.warn("Productive could not redirect this tab:", chrome.runtime.lastError.message);
  });
  return true;
}

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0 || details.tabId < 0) return;
  redirectBlockedTab(details.tabId, details.url);
});

function domainOnly(url) {
  try {
    const parsed = new URL(url || "");
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.origin : "";
  } catch {
    return "";
  }
}

async function postEvent(event) {
  try {
    await fetch("http://127.0.0.1:8765/api/browser-tab", {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(event)
    });
  } catch {
    // Local tracking resumes when Productive is running and another tab event occurs.
  }
}

function checkpoint(state, now) {
  if (!state) return null;
  const elapsed = Math.max(0, now - (state.lastUpdate || state.since || now));
  const updated = { ...state, activeMs: state.activeMs || 0, backgroundMs: state.backgroundMs || 0 };
  if (updated.focused) updated.activeMs += elapsed;
  else updated.backgroundMs += elapsed;
  updated.lastUpdate = now;
  return updated;
}

async function setWindowFocus(windowId, focused) {
  if (windowId == null || windowId < 0) return;
  const key = activeKey(windowId);
  const saved = await chrome.storage.session.get(key);
  const state = checkpoint(saved[key], Date.now());
  if (!state) return;
  state.focused = focused;
  state.lastUpdate = Date.now();
  await chrome.storage.session.set({ [key]: state });
}

async function seedCurrentTabs() {
  const [allTabs, windows] = await Promise.all([
    chrome.tabs.query({}),
    chrome.windows.getAll()
  ]);
  const focusedWindow = windows.find((window) => window.focused)?.id;
  const now = Date.now();
  await chrome.storage.session.set({ [focusedWindowKey]: focusedWindow ?? -1 });
  for (const tab of allTabs) {
    if (redirectBlockedTab(tab.id, tab.url)) continue;
    if (!tab.active) continue;
    if (tab.windowId == null) continue;
    await chrome.storage.session.set({ [activeKey(tab.windowId)]: {
      tabId: tab.id, since: now, lastUpdate: now, activeMs: 0, backgroundMs: 0,
      focused: tab.windowId === focusedWindow, title: tab.title || "",
      url: domainOnly(tab.url), pendingSwitch: null
    } });
  }
}

async function reportActiveTab(tab, navigation = false) {
  if (!tab || tab.id == null || tab.windowId == null) return;
  const key = activeKey(tab.windowId);
  const saved = await chrome.storage.session.get(key);
  const previous = saved[key];
  const now = Date.now();
  const changed = !previous || previous.tabId !== tab.id;
  const sampled = checkpoint(previous, now);
  const previousDwell = sampled ? Math.max(0, Math.floor((now - sampled.since) / 1000)) : 0;
  const pendingSwitch = changed && sampled ? {
    title: sampled.title || "", url: sampled.url || "", dwellSeconds: previousDwell,
    activeSeconds: Math.floor(sampled.activeMs / 1000),
    backgroundSeconds: Math.floor(sampled.backgroundMs / 1000)
  } : previous?.pendingSwitch || null;
  const next = {
    tabId: tab.id,
    since: changed ? now : previous.since,
    lastUpdate: now,
    activeMs: changed ? 0 : (sampled?.activeMs || 0),
    backgroundMs: changed ? 0 : (sampled?.backgroundMs || 0),
    focused: changed ? (sampled?.focused || false) : (sampled?.focused || false),
    title: tab.title || "",
    url: domainOnly(tab.url),
    pendingSwitch
  };
  await chrome.storage.session.set({ [key]: next });

  if (changed) {
    // A brand-new tab is often activated as "New Tab" before it receives a
    // real URL. Keep the previous-tab timing until its destination is known.
    if (sampled && next.url) {
      await postEvent({ kind: "tab_switch", title: next.title, url: next.url,
        previous_title: pendingSwitch.title, previous_url: pendingSwitch.url,
        dwell_seconds: pendingSwitch.dwellSeconds,
        active_seconds: pendingSwitch.activeSeconds,
        background_seconds: pendingSwitch.backgroundSeconds });
      next.pendingSwitch = null;
      await chrome.storage.session.set({ [key]: next });
    }
    return;
  }

  if (!navigation) return;
  const priorActive = Math.floor((sampled?.activeMs || 0) / 1000);
  const priorBackground = Math.floor((sampled?.backgroundMs || 0) / 1000);
  if (previous?.pendingSwitch) {
    if (!next.url) {
      await chrome.storage.session.set({ [key]: next });
      return;
    }
    await postEvent({ kind: "tab_switch", title: next.title, url: next.url,
      previous_title: previous.pendingSwitch.title, previous_url: previous.pendingSwitch.url,
      dwell_seconds: previous.pendingSwitch.dwellSeconds,
      active_seconds: previous.pendingSwitch.activeSeconds,
      background_seconds: previous.pendingSwitch.backgroundSeconds });
    next.pendingSwitch = null;
  } else {
    if (!next.url) return;
    await postEvent({ kind: "page_navigation", title: next.title, url: next.url,
      previous_title: previous?.title || "", previous_url: previous?.url || "",
      dwell_seconds: Math.max(0, Math.floor((now - (previous?.since || now)) / 1000)),
      active_seconds: priorActive, background_seconds: priorBackground });
  }
  next.since = now;
  next.lastUpdate = now;
  next.activeMs = 0;
  next.backgroundMs = 0;
  await chrome.storage.session.set({ [key]: next });
}

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  queueWindowReport(windowId, async () => {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (tab && !redirectBlockedTab(tab.id, tab.url)) await reportActiveTab(tab);
  }).catch(() => {});
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.active && tab.windowId != null) {
    queueWindowReport(tab.windowId, () => reportActiveTab(tab, true)).catch(() => {});
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  const stored = await chrome.storage.session.get(focusedWindowKey);
  const previousId = stored[focusedWindowKey];
  const now = Date.now();
  let previousTab = null;
  if (previousId != null && previousId >= 0 && previousId !== windowId) {
    const key = activeKey(previousId);
    const saved = await chrome.storage.session.get(key);
    const state = checkpoint(saved[key], now);
    if (state) {
      previousTab = { ...state, windowId: previousId };
      state.focused = false;
      state.lastUpdate = now;
      await chrome.storage.session.set({ [key]: state, [lastFocusedChromeTabKey]: previousTab });
    }
  }
  if (windowId >= 0) {
    await setWindowFocus(windowId, true);
    const activeTabs = await chrome.tabs.query({ active: true, windowId });
    const activeTab = activeTabs[0];
    const savedFocus = await chrome.storage.session.get(lastFocusedChromeTabKey);
    const fromTab = previousTab || savedFocus[lastFocusedChromeTabKey];
    if (activeTab && fromTab && !redirectBlockedTab(activeTab.id, activeTab.url)) {
      const activeSeconds = Math.floor((fromTab.activeMs || 0) / 1000);
      if (activeSeconds >= 20) {
        await postEvent({ kind: "window_switch", title: activeTab.title || "", url: activeTab.url || "",
          previous_title: fromTab.title || "", previous_url: fromTab.url || "",
          dwell_seconds: Math.max(0, Math.floor((now - (fromTab.since || now)) / 1000)),
          active_seconds: activeSeconds,
          background_seconds: Math.floor((fromTab.backgroundMs || 0) / 1000) });
        // This time is now reported, so start again from zero instead of sending it twice.
        const reportedKey = activeKey(fromTab.windowId);
        const reported = (await chrome.storage.session.get(reportedKey))[reportedKey];
        if (reported?.tabId === fromTab.tabId) {
          await chrome.storage.session.set({ [reportedKey]: { ...reported, activeMs: 0, backgroundMs: 0, since: now, lastUpdate: now } });
        }
      }
      await chrome.storage.session.remove(lastFocusedChromeTabKey);
    }
  }
  await chrome.storage.session.set({ [focusedWindowKey]: windowId >= 0 ? windowId : -1 });
});

chrome.tabs.onRemoved.addListener(async (tabId, info) => {
  const key = activeKey(info.windowId);
  const saved = await chrome.storage.session.get(key);
  if (saved[key]?.tabId === tabId) await chrome.storage.session.remove(key);
});

chrome.runtime.onInstalled.addListener(seedCurrentTabs);
chrome.runtime.onStartup.addListener(seedCurrentTabs);
