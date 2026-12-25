# Productive Chrome extension

Productive is a native Windows app. The Chrome extension reports active tab changes and redirects selected distracting websites to its bundled “Don't get distracted!” page.

The extension redirects Reddit, Instagram, Snapchat, Discord, and recognizable adult, gambling, drug, and alcohol domains or URL patterns. Broad categories cannot be exhaustively identified from a URL alone. The block screen works even while the Productive desktop app is closed.

Productive records a website origin and tab title for focus statistics. It does not read page text. The Today and Total timers identify each page by a one-way code of its title, not the title itself. When a restricted site is redirected, its original domain and title are not stored or sent to Dream. Productive is only told that a block happened, which costs XP during a study session.

## Load or reload in Chrome

1. Run Productive with `python reflection_app.py`.
2. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked**, then select the `productive_chrome_extension` folder inside the Productive project.
4. If the extension was already loaded, click **Reload** on its card so Chrome applies the new navigation permission.

The extension needs access to browser tabs and web navigation to track tab changes and redirect blocked sites. Productive also monitors the foreground Windows app name locally; the extension is needed for individual Chrome tabs.
