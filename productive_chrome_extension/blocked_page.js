const parameters = new URLSearchParams(location.search);
const site = parameters.get("site") || "This site is blocked during focus time.";
const category = parameters.get("category") || "restricted site";
document.getElementById("blocked-site").textContent = `Blocked: ${site}`;
document.getElementById("blocked-category").textContent = `This site was blocked as ${category}. Take a moment and return to what you meant to do.`;
document.getElementById("close-tab").addEventListener("click", () => {
  chrome.tabs.getCurrent((tab) => { if (tab) chrome.tabs.remove(tab.id); });
});
