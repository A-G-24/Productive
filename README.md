# Productive

**A focus coach that asks why I drifted, then helps me get back.**

Productive is a Windows desktop app with a companion Chrome extension. I tell it what I'm working on, and it notices when I drift. Instead of only blocking me, Dream, its AI coach, notices and helps me reflect on why.

## What it does

- **Study sessions:** I name my task, pick what counts as on task, and can link the session to a goal.
- **Check-ins:** when I switch to something new, Dream decides whether it fits my task. If it does, nothing interrupts me. If it's off task, I'm sent to a short reflection about what pulled me away. The decision isn't left to me.
- **Dream:** an AI coach I can talk to when I'm stuck or distracted.
- **Breaks:** 30 focused minutes earn a break. Drifting for more than a minute loses it.
- **Daily rhythm:** a morning plan with my three most important tasks, and a Night Review.
- **Reflections and goals:** Dream checks that my answers and plans are real, so nonsense doesn't count.
- **Statistics, XP, levels and awards:** I can see where my time went and how I'm improving.
- **Site blocking:** the extension redirects Reddit, Instagram, Snapchat, Discord, and recognizable adult, gambling, drug and alcohol sites.

## How AI is used

Productive calls the **Google Gemini API** (default model `gemini-3.1-flash-lite`). OpenAI's API can be used instead. The AI:

- decides whether a tab or app fits my current task, and sorts unfamiliar ones into categories
- checks whether my introductory answers, plans, tasks, goals and reflections are real answers
- coaches me in conversation, and gives feedback on my Night Review

If the AI can't be reached, the app keeps working. Only clear distractions, such as YouTube, then bring up a check-in, and basic checks still refuse answers like "d".

## Set it up

You need Windows, Python 3 with Tkinter (included in the python.org installer), Google Chrome, and a Gemini API key. There are no Python packages to install. It was developed on Windows 11 with Python 3.14.

1. Get a key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Save it as a Windows user environment variable called `GEMINI_API_KEY`, then open a new terminal.
3. Download this project and start the app from its folder:

   ```powershell
   python reflection_app.py
   ```

4. In Chrome, open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the `productive_chrome_extension` folder.

### Try it with sample data

```powershell
python reflection_app.py --demo
```

Demo mode starts with the introductory questionnaire (choose **Continue** to skip it), then opens with two weeks of made-up history, the morning plan, an open Night Review, and a break ready in every session. It uses its own file, `demo.sqlite3`, which is rebuilt at every start, so real history is never touched. Close Productive first if it's already running.

Optional environment variables:

| Name | Purpose |
|---|---|
| `GEMINI_MODEL` | Use another Gemini model |
| `REFLECTION_AI_PROVIDER` | Set to `openai` to use OpenAI |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Key and model for OpenAI |

## Privacy

My history, goals, reflections and chats are stored in a SQLite file on my own computer. When Dream is needed, the relevant text is sent to the AI provider. That can include my task, what I wrote, activity summaries, and the title and domain of a tab. Page text is never read. Sites recognized as adult, gambling, drug or alcohol related are not sent to Dream.

## Files

| File | What it holds |
|---|---|
| `reflection_app.py` | Startup, database, AI calls, XP rules, pop-ups, and the local server the extension talks to |
| `productive_desktop.py` | The main window, its pages, study sessions and activity tracking |
| `demo_data.py` | Sample data for demo mode |
| `productive_chrome_extension/` | Tab tracking and the block page |

## Built with

Python, Tkinter, SQLite, JavaScript, the Chrome Extensions API (Manifest V3), and the Google Gemini API.
