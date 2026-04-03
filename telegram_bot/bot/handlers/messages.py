"""Handler for general text messages in conversations."""

import asyncio
from typing import Optional
from telegram import Update
from telegram.ext import ContextTypes

from bot.pagga_client import PaggaClient


async def message_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle general text messages and respond intelligently."""
    message = update.message

    # Ignore messages from the bot itself
    if message.from_user.is_bot:
        return

    # Get message text
    text = message.text
    if not text:
        return

    # IMPORTANT: Ignore if this is a command (commands have their own handlers)
    if text.startswith('/'):
        return

    # Get chat info
    chat_type = update.effective_chat.type
    chat_id = update.effective_chat.id
    user_name = message.from_user.first_name or "User"

    client: PaggaClient = context.bot_data["pagga_client"]

    # Check for special triggers that start workflows (only for natural language, not commands)
    workflow = _detect_workflow_trigger(text)

    if workflow == "form_company":
        # Import here to avoid circular dependency
        from bot.handlers.workspace import form_company_handler
        await form_company_handler(update, context)
        return

    elif workflow == "generate_report":
        # Extract report type if mentioned
        report_type = _extract_report_type(text)
        if report_type:
            context.args = [report_type]
            from bot.handlers.workspace import generate_report_workspace_handler
            await generate_report_workspace_handler(update, context)
        else:
            await message.reply_text(
                "I can help generate a report! What type would you like?\n"
                "Examples: income_statement, balance_sheet, cash_flow"
            )
        return

    elif workflow == "discuss":
        # Extract topic from message
        topic = text
        context.args = topic.split()
        from bot.handlers.workspace import discuss_handler
        await discuss_handler(update, context)
        return

    # Otherwise, route to appropriate agent for Q&A
    try:
        # Show typing indicator (simulate human typing delay)
        await context.bot.send_chat_action(chat_id=chat_id, action="typing")

        # Add brief delay to feel more human
        import random
        await asyncio.sleep(random.uniform(0.5, 1.5))

        # Get conversation context from user data (last few messages)
        if 'conversation_history' not in context.user_data:
            context.user_data['conversation_history'] = []

        # Add current message to history
        context.user_data['conversation_history'].append(text)

        # Keep only last 5 messages for context
        context.user_data['conversation_history'] = context.user_data['conversation_history'][-5:]

        # Build conversation context
        recent_context = "\n".join([f"User: {msg}" for msg in context.user_data['conversation_history'][-3:]])

        # Create a natural, conversational context for the AI with memory
        conversational_prompt = (
            f"You're {user_name}'s AI assistant team at Pagga. "
            f"You help with company formation, finance, legal, and operations.\n\n"
            f"Recent conversation:\n{recent_context}\n\n"
            f"Remember: If they're asking about timelines or '2 days' type questions, "
            f"they're likely referring to company formation (LLC or C-Corp). "
            f"Pagga's standard is EXPEDITED filing - 1-2 business days total (expedited filing included in the price). "
            f"EIN can be same-day if they have SSN/ITIN, or we can apply as third-party designee.\n\n"
            f"Respond like a helpful colleague who UNDERSTANDS THE CONTEXT. Be specific and helpful. "
            f"Always emphasize the 1-2 day expedited timeline as Pagga's standard offering."
        )

        # Get response from AI agent
        result = await client.send_message(conversational_prompt)

        # Extract just the response text - not the whole JSON
        if isinstance(result, dict):
            # The response is nested in result.response.response
            if "response" in result and isinstance(result["response"], dict):
                response = result["response"].get("response", "Hey! Let me think about that...")
            else:
                response = result.get("response", "Hey! Let me think about that...")
        else:
            # If result is already a string, use it directly
            response = str(result)

        # Clean up any unicode escape sequences
        import re
        if isinstance(response, str):
            response = response.encode('utf-8').decode('unicode_escape') if '\\u' in response else response
        else:
            response = str(response)

        # Truncate if too long (Telegram has 4096 char limit)
        if len(response) > 3900:
            response = response[:3897] + "..."

        # Reply to the message with clean text only
        await message.reply_text(response)

    except Exception as e:
        # Even error messages should feel human
        import traceback
        error_detail = traceback.format_exc()
        print(f"Error in message handler: {error_detail}")
        await message.reply_text(
            f"Hmm, I hit a snag trying to process that.\n\n"
            f"Mind trying again? Or you can use /help to see what else I can do!"
        )


def _detect_workflow_trigger(text: str) -> Optional[str]:
    """Detect if message should trigger a specific workflow."""
    text_lower = text.lower()

    # Company formation triggers
    formation_triggers = [
        "incorporate", "incorporation", "form company", "form a company",
        "start a company", "create a company", "register company",
        "company formation", "setup company", "set up company",
        "llc", "c-corp", "delaware", "articles of incorporation"
    ]

    # Report generation triggers
    report_triggers = [
        "generate report", "create report", "make report",
        "prepare report", "run report", "build report"
    ]

    # Discussion triggers (only if explicitly asking for discussion/analysis)
    discuss_triggers = [
        "let's discuss", "discuss with agents", "analyze this",
        "what do agents think about", "agent discussion"
    ]

    # Check formation triggers
    for trigger in formation_triggers:
        if trigger in text_lower:
            return "form_company"

    # Check report triggers
    for trigger in report_triggers:
        if trigger in text_lower:
            return "generate_report"

    # Check discussion triggers
    for trigger in discuss_triggers:
        if trigger in text_lower:
            return "discuss"

    return None


def _extract_report_type(text: str) -> Optional[str]:
    """Extract report type from message."""
    text_lower = text.lower()

    # Common report types
    report_types = {
        "income statement": "income_statement",
        "income": "income_statement",
        "profit and loss": "income_statement",
        "p&l": "income_statement",
        "balance sheet": "balance_sheet",
        "balance": "balance_sheet",
        "cash flow": "cash_flow",
        "cashflow": "cash_flow",
        "cash": "cash_flow",
    }

    for keyword, slug in report_types.items():
        if keyword in text_lower:
            return slug

    return None


def _detect_agent_from_message(text: str) -> str:
    """Detect which agent should handle the message based on keywords."""
    text_lower = text.lower()

    # CFO Agent - financial keywords
    cfo_keywords = [
        "financial", "finance", "money", "revenue", "expense", "profit", "loss",
        "budget", "cash flow", "income", "statement", "balance sheet", "report",
        "accounting", "bookkeeping", "tax", "roi", "margin", "forecast"
    ]

    # Legal Agent - legal keywords
    legal_keywords = [
        "legal", "contract", "agreement", "formation", "incorporate", "llc",
        "c-corp", "compliance", "regulation", "terms", "lawsuit", "liability",
        "intellectual property", "trademark", "patent", "license"
    ]

    # Operations Agent - operations keywords
    ops_keywords = [
        "operation", "workflow", "process", "payroll", "employee", "hire",
        "vendor", "supplier", "logistics", "timeline", "project", "task",
        "implement", "coordinate", "manage", "schedule"
    ]

    # Intelligence Agent - analytics keywords
    intelligence_keywords = [
        "data", "analytics", "insight", "trend", "pattern", "analysis",
        "sales", "customer", "market", "metric", "kpi", "dashboard",
        "intelligence", "research", "statistics", "predict"
    ]

    # Count keyword matches
    scores = {
        "cfo": sum(1 for kw in cfo_keywords if kw in text_lower),
        "legal": sum(1 for kw in legal_keywords if kw in text_lower),
        "operations": sum(1 for kw in ops_keywords if kw in text_lower),
        "intelligence": sum(1 for kw in intelligence_keywords if kw in text_lower),
    }

    # Return agent with highest score, default to intelligence for general queries
    max_agent = max(scores.items(), key=lambda x: x[1])

    if max_agent[1] > 0:
        return max_agent[0]

    # Default to intelligence agent for general questions
    return "intelligence"
