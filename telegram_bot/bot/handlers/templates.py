"""Handler for /templates command with inline generate buttons."""

from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes

from bot.formatting import format_template_item, escape_html
from bot.pagga_client import PaggaClient, PaggaApiError


async def templates_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle /templates — list available report templates with generate buttons."""
    client: PaggaClient = context.bot_data["pagga_client"]

    try:
        data = await client.list_templates()
    except PaggaApiError as e:
        await update.message.reply_text(f"Failed to fetch templates: {e.message}")
        return

    templates = data.get("templates", [])
    if not templates:
        await update.message.reply_text("No templates available.")
        return

    text = "<b>Report Templates</b>\n\n"
    buttons = []
    for t in templates:
        text += format_template_item(t) + "\n\n"
        slug = t.get("slug", "")
        name = t.get("name", slug)[:20]
        buttons.append(
            [InlineKeyboardButton(f"Generate: {name}", callback_data=f"gt:{slug}")]
        )

    keyboard = InlineKeyboardMarkup(buttons)
    await update.message.reply_text(text, parse_mode="HTML", reply_markup=keyboard)


async def generate_template_callback(
    update: Update, context: ContextTypes.DEFAULT_TYPE
):
    """Handle inline 'Generate' button press from templates list."""
    query = update.callback_query
    await query.answer("Generating report... This may take up to 2 minutes.")

    client: PaggaClient = context.bot_data["pagga_client"]
    slug = query.data.split(":", 1)[1]

    try:
        data = await client.generate_report(slug)
    except PaggaApiError as e:
        await context.bot.send_message(
            query.message.chat_id, f"Report generation failed: {e.message}"
        )
        return

    report = data.get("report", {})
    title = report.get("title", "Report")
    report_id = report.get("id", "")

    await context.bot.send_message(
        query.message.chat_id,
        f"Report generated: <b>{escape_html(title)}</b>\n\n"
        f"Use /report {report_id} to view the full report.",
        parse_mode="HTML",
    )
