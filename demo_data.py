"""Sample data for demo mode (python reflection_app.py --demo). Nobody's real history is used or changed."""
from datetime import date, datetime, timedelta
import json
import sqlite3


def fill(core):
    """Fill the empty demo database with two weeks of made-up use."""
    today = date.today()
    def day(ago): return (today - timedelta(days=ago)).isoformat()
    def at(ago, clock): return f"{day(ago)}T{clock}:00"
    # The introductory questionnaire opens first; in demo mode Continue works with nothing filled in.
    # The morning window opens because today has no plan yet, and the Night Review is open all day.
    for name, value in {"onboarding_completed": "0", "night_review_time": "00:00", "wake_time": "00:00", "evening_reminder": "0",
                        "workflow_categories": json.dumps(["Work & school platforms", "Learning & reference"])}.items():
        core.save_setting(name, value)
    with sqlite3.connect(core.DB_PATH) as db:
        def add(table, **row): db.execute(f"INSERT INTO {table}({','.join(row)}) VALUES({','.join('?' * len(row))})", tuple(row.values()))
        def xp(ago, action, ref, points): add("xp_events", created_at=at(ago, "18:00"), day=day(ago), action=action, ref=f"demo {ref}", points=points)
        xp(14, "start", "start", 10); xp(14, "questionnaire", "questions", 10)
        # minutes per day: on task, off task, in sessions, outside sessions
        days = ((70, 24, 110, 150), (85, 20, 120, 130), (60, 22, 95, 160), (95, 18, 130, 120), (80, 21, 115, 140), (105, 15, 135, 95), (90, 17, 120, 110),
                (100, 14, 130, 100), (110, 12, 140, 90), (95, 13, 125, 105), (120, 9, 145, 80), (115, 10, 140, 85), (130, 7, 150, 70))
        tasks = (("Finish the history essay intro", "Calculus problem set", "Review biology notes"), ("Code the login page", "Read chapter 6", "Email my lab partner"),
                 ("Practice for the presentation", "Write the lab report", "Plan the weekend"))
        for index, (on, off, session, other) in enumerate(days):
            ago = len(days) - index
            add("study_time", day=day(ago), on_seconds=on * 60, off_seconds=off * 60, session_seconds=session * 60, other_seconds=other * 60)
            planned = tasks[index % 3]
            add("daily_plans", plan_date=day(ago), must_do_json=json.dumps(planned), accomplished_json=json.dumps(planned[:2]), achieved="I finished the hardest one first.",
                tomorrow_memory="Start with the hardest task.", created_at=at(ago, "08:00"), updated_at=at(ago, "21:30"))
            for action, points in (("daily_plan", 5), ("must_do", 20), ("night_review", 15), ("plan_and_review", 5), ("study_time", 10 * (on // 25))): xp(ago, action, f"{action} {ago}", points)
            xp(ago, "off_task", f"drift {ago}", -max(1, off // 3))
            for label, category, minutes in (("docs.google.com", "Work & school platforms", on // 2), ("khanacademy.org", "Learning & reference", on // 3), ("github.com", "Work & school platforms", on // 5),
                                             ("google.com", "AI & search tools", 14), ("youtube.com", "Streaming", off), ("instagram.com", "Social media", off // 2)):
                add("daily_summaries", summary_date=day(ago), category=category, activity_label=label, visits=4, active_seconds=minutes * 60)
            for hour, relevance, minutes in ((15, "on-task", on // 3), (16, "off-task", off // 2), (17, "on-task", on * 2 // 3)):
                on_task = relevance == "on-task"
                add("activity_visits", started_at=at(ago, f"{hour}:00"), ended_at=at(ago, f"{hour + minutes // 60}:{minutes % 60:02d}"), source="chrome", in_session=1, relevance=relevance,
                    domain="docs.google.com" if on_task else "youtube.com", category="Work & school platforms" if on_task else "Streaming", active_seconds=minutes * 60)
        for ago, category, trigger, feeling, avoided in (
                (6, "Social media", "history essay", "Instagram reels", "I'm avoiding… starting the intro because I don't have a thesis yet"),
                (4, "Streaming", "calculus problem set", "a gaming video", "If I kept working, I'd have to face… the chapter I skipped"),
                (2, "Social media", "lab report", "short videos", "I'm avoiding… the graph section because it feels confusing")):
            add("reflections", created_at=at(ago, "16:20"), category=category, trigger=trigger, feeling=feeling, next_step=avoided); xp(ago, "reflection", f"reflection {ago}", 10)
        for ago, reason, planned, taken in ((3, "Stretch and refill my water", 5, 285), (2, "Text my friend back", 5, 240), (1, "Snack and a short walk", 10, 590)):
            add("breaks", started_at=at(ago, "16:00"), ended_at=at(ago, "16:10"), reason=reason, planned_minutes=planned, taken_seconds=taken, on_time=1)
        goals = (("Finish my hackathon project", "Weekly", 4, "I will build for 60 minutes by finishing one feature for 5 times a week.", "The main features work", ""),
                 ("Get an A on my history essay", "Monthly", 18, "I will write for 30 minutes by doing one section for 4 times a week.", "The outline is done", ""),
                 ("Read two novels", "Monthly", -1, "I will read for 20 minutes by doing a chapter before bed for 5 times a week.", "", at(2, "20:00")))
        for title, timeframe, days_left, commitment, progress, completed in goals:
            add("goals", title=title, timeframe=timeframe, target_date=day(-days_left), commitment=commitment, progress=progress, completed_at=completed, created_at=at(12, "09:00"), updated_at=at(1, "19:00"))
        xp(12, "goal_saved", "goals", 30); xp(2, "goal_finished", "novels", 50)
        for number, (title, ago, message) in enumerate((("Goal · Get an A on my history essay", 5, "You said mornings feel easier. Which section could you start tomorrow?"),
                                                       ("Distraction reflection · Instagram", 2, "It sounds like the graph felt confusing. What is the smallest part you could try first?")), 2):
            add("conversations", id=number, title=title, mode="coach", created_at=at(ago, "17:00"))
            add("chat_messages", created_at=at(ago, "17:00"), role="user", message="I keep putting this off.", conversation_id=number)
            add("chat_messages", created_at=at(ago, "17:01"), role="assistant", message=message, conversation_id=number)
        add("night_reviews", review_date=day(1), stats_json="{}", feedback="You finished two of your three priorities and drifted less than the day before. Tomorrow, try starting with the hardest task.", created_at=at(1, "21:30"))
        # Level 5 gives a spare break in every session, so a break can be shown without waiting 30 minutes.
        total = db.execute("SELECT SUM(points) FROM xp_events").fetchone()[0]
        if total < 1100: xp(13, "study_time", "earlier focus", 1100 - total)
    core.settle_awards()  # earned now, so announcements do not cover the recording
