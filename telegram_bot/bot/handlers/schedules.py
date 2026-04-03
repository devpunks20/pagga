"""Handler for /schedules command."""

from telegram import Update
from telegram.ext import ContextTypes

from bot.formatting import format_schedule_item
from bot.pagga_client import PaggaClient, PaggaApiError


async def schedules_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle /schedules — list active report schedules."""
    client: PaggaClient = context.bot_data["pagga_client"]

    try:
        data = await client.list_schedules()
    except PaggaApiError as e:
        await update.message.reply_text(f"Failed to fetch schedules: {e.message}")
        return

    schedules = data.get("schedules", [])
    if not schedules:
        await update.message.reply_text("No report schedules configured.")
        return

    text = "<b>Report Schedules</b>\n\n"
    text += "\n\n".join(format_schedule_item(s) for s in schedules)
    await update.message.reply_text(text, parse_mode="HTML")
