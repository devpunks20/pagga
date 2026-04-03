"""Handler for /ask command — chat with Pagga agents."""

from telegram import Update
from telegram.ext import ContextTypes

from bot.formatting import split_message
from bot.pagga_client import PaggaClient, PaggaApiError


async def ask_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle /ask <question> — send a message to Pagga agents."""
    client: PaggaClient = context.bot_data["pagga_client"]
    args = context.args or []

    if not args:
        await update.message.reply_text(
            "Usage: /ask &lt;your question&gt;\n\n"
            "Example: /ask What is our current burn rate?",
            parse_mode="HTML",
        )
        return

    question = " ".join(args)

    # Show typing indicator while agent processes
    await update.message.chat.send_action("typing")

    try:
        data = await client.send_message(question)
    except PaggaApiError as e:
        await update.message.reply_text(f"Agent error: {e.message}")
        return

    response_text = data.get("response", "No response from agent.")
    agents_used = data.get("agents_used", [])
    metadata = data.get("metadata", {})

    # Build metadata footer
    footer_parts = []
    if agents_used:
        footer_parts.append(f"Agents: {', '.join(agents_used)}")
    exec_time = metadata.get("execution_time_ms")
    if exec_time:
        footer_parts.append(f"Time: {exec_time}ms")
    footer = "\n\n---\n" + " | ".join(footer_parts) if footer_parts else ""

    full_text = response_text + footer
    for chunk in split_message(full_text):
        await update.message.reply_text(chunk)
