"""Handlers for /start and /help commands."""

from telegram import Update
from telegram.ext import ContextTypes

WELCOME_TEXT = (
    "<b>🤖 Welcome to Pagga Bot</b>\n\n"
    "Your AI-powered business assistant team, right in Telegram.\n\n"
    "<b>What you can do:</b>\n"
    "• 📊 Generate and view financial reports\n"
    "• 💬 Chat with specialized AI agents\n"
    "• 🤝 Watch agents collaborate on tasks\n"
    "• 🏢 Get help with company formation\n\n"
    "This bot is linked to your company via API key.\n\n"
    "Type /help to see all available commands."
)

HELP_TEXT = (
    "<b>📚 Pagga Bot — All Commands</b>\n\n"

    "<b>📊 Reports Management</b>\n"
    "/reports [type] — List recent reports\n"
    "   Example: /reports income_statement\n"
    "/report &lt;id&gt; — View a specific report\n"
    "   Example: /report abc123\n"
    "/generate &lt;slug&gt; [period] — Generate a report\n"
    "   Example: /generate income_statement Q1 2024\n"
    "/templates — List all available report templates\n"
    "/schedules — View your report schedules\n\n"

    "<b>💬 Agent Chat</b>\n"
    "/ask &lt;question&gt; — Chat with Pagga AI agents\n"
    "   Example: /ask What's my cash flow trend?\n\n"

    "<b>🤖 Multi-Agent Workspace</b>\n"
    "<i>Watch AI agents collaborate on complex tasks</i>\n\n"
    "/workspace — Meet your AI team\n"
    "   Shows: 💰 CFO, ⚖️ Legal, ⚙️ Ops, 📊 Intelligence\n\n"
    "/discuss &lt;topic&gt; — Start agent discussion\n"
    "   Example: /discuss quarterly financial planning\n"
    "   Agents will discuss the topic and provide insights\n\n"
    "/form_company — Company formation workflow\n"
    "   Legal, CFO, and Ops agents collaborate\n"
    "   to guide you through incorporation\n\n"
    "/generate_report &lt;type&gt; — Collaborative report\n"
    "   Example: /generate_report income_statement\n"
    "   Agents work together to generate reports\n\n"
    "/agent_status — Check what agents are doing\n"
    "   See current activities of all AI agents\n\n"

    "<b>ℹ️ Help</b>\n"
    "/help — Show this message\n"
    "/start — Welcome screen\n\n"

    "<i>💡 Tip: Use multi-agent commands in group chats\n"
    "to see agents collaborate in real-time!</i>"
)


async def start_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(WELCOME_TEXT, parse_mode="HTML")


async def help_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(HELP_TEXT, parse_mode="HTML")
