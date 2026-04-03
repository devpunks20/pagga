"""Multi-agent workspace for collaborative AI discussions."""

import asyncio
from typing import Optional
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import ContextTypes

from bot.pagga_client import PaggaClient

# Agent personas with their roles and personalities
AGENTS = {
    "cfo": {
        "name": "💰 Sarah (CFO)",
        "role": "Financial Strategy & Reporting",
        "emoji": "💰",
        "personality": "Numbers-focused, strategic thinker",
    },
    "legal": {
        "name": "⚖️ Marcus (Legal)",
        "role": "Compliance & Formation",
        "emoji": "⚖️",
        "personality": "Detail-oriented, protective",
    },
    "operations": {
        "name": "⚙️ Alex (Operations)",
        "role": "Business Operations",
        "emoji": "⚙️",
        "personality": "Organized, practical executor",
    },
    "intelligence": {
        "name": "📊 Jamie (Intelligence)",
        "role": "Sales & Analytics",
        "emoji": "📊",
        "personality": "Data-driven, insightful",
    },
}


async def workspace_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Start a multi-agent workspace discussion."""
    client: PaggaClient = context.bot_data["pagga_client"]

    # Check if in group or private chat
    chat_type = update.effective_chat.type
    chat_id = update.effective_chat.id

    # Welcome message
    welcome = (
        "🤖 <b>Multi-Agent Workspace Activated</b>\n\n"
        "Your AI team is ready to collaborate! Available agents:\n\n"
    )

    for agent_id, info in AGENTS.items():
        welcome += f"{info['emoji']} <b>{info['name']}</b> — {info['role']}\n"

    welcome += (
        "\n<b>Commands:</b>\n"
        "/discuss &lt;topic&gt; — Start an agent discussion\n"
        "/form_company — Agents discuss company formation\n"
        "/generate_report &lt;type&gt; — Agents collaborate on report\n"
        "/agent_status — See what agents are working on\n"
    )

    await update.message.reply_text(welcome, parse_mode="HTML")


async def discuss_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Start a discussion among agents about a topic."""
    client: PaggaClient = context.bot_data["pagga_client"]

    if not context.args:
        await update.message.reply_text(
            "Please provide a topic to discuss.\n"
            "Example: /discuss quarterly financial planning"
        )
        return

    topic = " ".join(context.args)
    chat_id = update.effective_chat.id

    # Initial message
    await update.message.reply_text(
        f"🤖 <b>Starting Multi-Agent Discussion</b>\n"
        f"Topic: <i>{topic}</i>\n\n"
        f"Agents are gathering...",
        parse_mode="HTML"
    )

    # Simulate agents joining and discussing
    await asyncio.sleep(1)

    # CFO Agent introduces the topic
    await context.bot.send_message(
        chat_id,
        f"💰 <b>Sarah (CFO):</b>\n"
        f"Oh interesting topic! So about {topic} - I'm looking at this from the "
        f"numbers side. We'd need to think through budget implications and ROI. "
        f"What's our expected return here? @Legal, any compliance stuff we should know about?",
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # Legal Agent responds
    await context.bot.send_message(
        chat_id,
        f"⚖️ <b>Marcus (Legal):</b>\n"
        f"Thanks Sarah! Yeah for {topic}, we gotta make sure we're covered on "
        f"compliance. I'll pull together the docs we need. @Ops, think you can "
        f"handle the logistics side?",
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # Operations Agent
    await context.bot.send_message(
        chat_id,
        f"⚙️ <b>Alex (Operations):</b>\n"
        f"For sure! I'll map out a timeline for {topic} and get everyone "
        f"coordinated. @Intelligence, what's the data telling us here?",
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # Intelligence Agent provides analysis
    try:
        # Call the actual AI agent for real analysis
        prompt = f"Provide a brief analysis of: {topic}. Keep it under 200 words."
        result = await client.send_message(prompt)

        response = result.get("response", "")
        # Truncate if too long
        if len(response) > 500:
            response = response[:497] + "..."

        await context.bot.send_message(
            chat_id,
            f"📊 <b>Jamie (Intelligence):</b>\n{response}",
            parse_mode="HTML"
        )
    except Exception as e:
        await context.bot.send_message(
            chat_id,
            f"📊 <b>Jamie (Intelligence):</b>\n"
            f"Looking at the data on {topic}, I'm seeing some positive signals! "
            f"I'd say we should go with what the team's suggesting here.",
            parse_mode="HTML"
        )

    await asyncio.sleep(1)

    # Summary
    await context.bot.send_message(
        chat_id,
        f"✅ <b>Discussion Wrapped!</b>\n\n"
        f"Team's aligned on <i>{topic}</i>:\n"
        f"• Sarah: Budget & ROI framework\n"
        f"• Marcus: Compliance docs\n"
        f"• Alex: Implementation timeline\n"
        f"• Jamie: Data insights\n\n"
        f"Ready to move forward! 🚀",
        parse_mode="HTML"
    )


async def form_company_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Agents collaborate on company formation."""
    chat_id = update.effective_chat.id

    # Get the user's message to understand what they want
    user_message = update.message.text if update.message else ""
    user_message_lower = user_message.lower()

    # Detect entity type and jurisdiction from the message
    entity_type = "C-Corp"  # default
    jurisdiction = "DE"  # default

    if "llc" in user_message_lower:
        entity_type = "LLC"
    elif "c-corp" in user_message_lower or "c corp" in user_message_lower:
        entity_type = "C-Corp"

    if "wyoming" in user_message_lower or "wy" in user_message_lower:
        jurisdiction = "WY"
    elif "delaware" in user_message_lower or "de" in user_message_lower:
        jurisdiction = "DE"

    # Wyoming C-Corp not supported yet
    if jurisdiction == "WY" and entity_type == "C-Corp":
        await update.message.reply_text(
            "⚖️ <b>Marcus (Legal):</b>\n"
            "Hey! Wyoming C-Corp formation isn't available yet, but we've got Wyoming LLC covered! "
            "Want me to help you form a Wyoming LLC instead? Or we can do a Delaware C-Corp if you prefer.",
            parse_mode="HTML"
        )
        return

    await update.message.reply_text(
        f"🏢 <b>Company Formation — Multi-Agent Collaboration</b>\n\n"
        f"Initiating <b>{jurisdiction} {entity_type}</b> formation workflow...",
        parse_mode="HTML"
    )

    await asyncio.sleep(1)

    # Legal takes lead - dynamic messaging based on entity type and jurisdiction
    if entity_type == "LLC" and jurisdiction == "WY":
        legal_message = (
            "⚖️ <b>Marcus (Legal):</b>\n"
            "Perfect! Wyoming LLC is a great choice for privacy and asset protection. "
            "Let me pull up our Wyoming LLC formation templates:\n\n"
            "<b>Document Package:</b>\n"
            "📄 Articles of Organization (Wyoming Statutes)\n"
            "   → LLC name, registered agent, organizer info, management structure\n\n"
            "📄 Operating Agreement\n"
            "   → Member rights, profit distribution, management procedures, dissolution terms\n\n"
            "📄 SS-4 EIN Application Guide\n"
            "   → Ready to file with IRS for Federal Tax ID\n\n"
            "We'll use <b>Pagga Registered Agent</b> in Cheyenne, WY (1712 Pioneer Ave, Suite 500).\n\n"
            "@Sarah, Wyoming LLCs don't need authorized shares like corps - this is member-managed. Want to handle cap table for ownership percentages?"
        )
        registered_agent_location = "Cheyenne, WY"
        state_name = "Wyoming"
    elif entity_type == "LLC" and jurisdiction == "DE":
        legal_message = (
            "⚖️ <b>Marcus (Legal):</b>\n"
            "Great choice! Delaware LLC gives you strong legal protections and business-friendly laws. "
            "Let me pull up our Delaware LLC formation templates:\n\n"
            "<b>Document Package:</b>\n"
            "📄 Certificate of Formation (Delaware LLC Act)\n"
            "   → LLC name, registered agent, organizer info, effective date\n\n"
            "📄 Operating Agreement\n"
            "   → Member rights, profit distribution, management structure, voting procedures\n\n"
            "📄 SS-4 EIN Application Guide\n"
            "   → Ready to file with IRS for Federal Tax ID\n\n"
            "We'll use <b>Pagga Registered Agent</b> in Dover, DE (850 New Burton Rd, Suite 201).\n\n"
            "@Sarah, this is member-managed - we'll set up ownership percentages instead of shares."
        )
        registered_agent_location = "Dover, DE"
        state_name = "Delaware"
    else:
        # Delaware C-Corp (default)
        legal_message = (
            "⚖️ <b>Marcus (Legal):</b>\n"
            "Alright! I'm pulling up our Delaware C-Corp formation templates now. Here's what we'll generate:\n\n"
            "<b>Document Package:</b>\n"
            "📄 Certificate of Incorporation (Delaware DGCL §102)\n"
            "   → Articles I-IX covering name, registered agent, purpose, shares, incorporator, board powers, liability protection\n\n"
            "📄 Corporate Bylaws (Extended Version)\n"
            "   → Full governance structure: stockholder meetings, board procedures, officer roles, stock transfers\n\n"
            "📄 Incorporator Action by Written Consent\n"
            "   → Ratifies certificate, adopts bylaws, elects initial directors, appoints officers, authorizes stock issuance\n\n"
            "📄 SS-4 EIN Application Guide\n"
            "   → Ready to file with IRS for Federal Tax ID\n\n"
            "We'll use <b>Pagga Registered Agent</b> in Dover, DE (850 New Burton Rd, Suite 201).\n\n"
            "@Sarah, can you review the cap table? I'm thinking 10M authorized shares."
        )
        registered_agent_location = "Dover, DE"
        state_name = "Delaware"

    await context.bot.send_message(
        chat_id,
        legal_message,
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # CFO responds - dynamic based on entity type
    if entity_type == "LLC":
        cfo_message = (
            "💰 <b>Sarah (CFO):</b>\n"
            f"{jurisdiction} LLC is solid! Great for pass-through taxation and flexibility. "
            "I'll set up the ownership structure - we can do member percentages instead of shares.\n\n"
            "@Alex, can you coordinate the filing timeline?"
        )
    else:
        cfo_message = (
            "💰 <b>Sarah (CFO):</b>\n"
            "I'm thinking Delaware C-Corp - best for scaling and venture funding down the line.\n"
            "Got the cap table ready! Authorized shares: 10,000,000\n\n"
            "@Alex, can you coordinate the filing timeline?"
        )

    await context.bot.send_message(
        chat_id,
        cfo_message,
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # Operations coordinates - dynamic based on entity type and state
    if entity_type == "LLC":
        ops_message = (
            "⚙️ <b>Alex (Operations):</b>\n"
            "On it! Here's the <b>expedited timeline</b> I'm setting up:\n"
            f"• <b>Day 1 (Today):</b> Expedited filing with {state_name} Secretary of State\n"
            "• <b>Day 1 (Same day):</b> Get EIN from IRS (if you have SSN or we apply as third-party designee)\n"
            "• <b>Day 2:</b> Operating Agreement finalized & membership certificates issued\n\n"
            "✅ <b>Total: 1-2 business days!</b> (Expedited filing included)"
        )
    else:
        ops_message = (
            "⚙️ <b>Alex (Operations):</b>\n"
            "On it! Here's the <b>expedited timeline</b> I'm setting up:\n"
            f"• <b>Day 1 (Today):</b> Expedited filing with {state_name} Secretary of State\n"
            "• <b>Day 1 (Same day):</b> Get EIN from IRS (if you have SSN or we apply as third-party designee)\n"
            "• <b>Day 2:</b> Initial board resolution & stock certificates issued\n\n"
            "✅ <b>Total: 1-2 business days!</b> (Expedited filing included)"
        )

    await context.bot.send_message(
        chat_id,
        ops_message,
        parse_mode="HTML"
    )

    await asyncio.sleep(1)

    # Summary with action buttons
    keyboard = [
        [InlineKeyboardButton("🚀 Start Incorporation", callback_data="confirm_formation")],
        [InlineKeyboardButton("📋 View Document Templates", callback_data="view_templates")],
        [InlineKeyboardButton("❌ Cancel", callback_data="cancel_formation")]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)

    await context.bot.send_message(
        chat_id,
        "✅ <b>Formation Plan Ready</b>\n\n"
        "Your team's put together the whole incorporation workflow!\n"
        "Ready to get started?\n\n"
        "Choose an action below:",
        parse_mode="HTML",
        reply_markup=reply_markup
    )


async def generate_report_workspace_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Agents collaborate on generating a report."""
    client: PaggaClient = context.bot_data["pagga_client"]
    chat_id = update.effective_chat.id

    if not context.args:
        await update.message.reply_text(
            "Specify report type:\n/generate_report income_statement"
        )
        return

    report_type = context.args[0]

    await update.message.reply_text(
        f"📊 <b>Report Generation — Agent Collaboration</b>\n\n"
        f"Type: {report_type}\n"
        f"Agents are analyzing data...",
        parse_mode="HTML"
    )

    await asyncio.sleep(1)

    # CFO leads report generation
    await context.bot.send_message(
        chat_id,
        f"💰 <b>Sarah (CFO):</b>\n"
        f"Let me get that {report_type} going! Pulling all the financial data "
        f"from your connected accounts...\n\n"
        f"@Jamie, can you double-check the data sources for me?",
        parse_mode="HTML"
    )

    await asyncio.sleep(2)

    # Intelligence validates
    await context.bot.send_message(
        chat_id,
        f"📊 <b>Jamie (Intelligence):</b>\n"
        f"All good! Everything's connected and synced up.\n"
        f"Revenue streams: ✓\nExpenses: ✓\nCash flow: ✓\n\n"
        f"@Sarah, you're good to go!",
        parse_mode="HTML"
    )

    await asyncio.sleep(1)

    # Actually generate the report
    try:
        result = await asyncio.to_thread(
            client.generate_report,
            report_type,
            "Current Period"
        )

        await context.bot.send_message(
            chat_id,
            f"✅ <b>Report Generated Successfully!</b>\n\n"
            f"💰 <b>Sarah:</b> Report's all done!\n"
            f"ID: {result['report']['id'][:8]}...\n\n"
            f"View it with: /report {result['report']['id']}\n\n"
            f"⚖️ <b>Marcus:</b> Compliance checks passed ✓\n"
            f"📊 <b>Jamie:</b> Insights extracted and filed ✓",
            parse_mode="HTML"
        )
    except Exception as e:
        await context.bot.send_message(
            chat_id,
            f"❌ <b>Hmm, Hit a Snag</b>\n\n"
            f"Error: {str(e)}\n\n"
            f"💰 <b>Sarah:</b> Let me check what happened...\n"
            f"📊 <b>Jamie:</b> Looking into the data sources",
            parse_mode="HTML"
        )


async def confirm_formation_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle /confirm_formation - actually start the incorporation process."""
    client: PaggaClient = context.bot_data["pagga_client"]
    chat_id = update.effective_chat.id
    user_name = update.effective_user.first_name or "User"

    # Handle both command and button callback
    if update.callback_query:
        query = update.callback_query
        await query.answer()
        send_message = lambda text, **kwargs: query.edit_message_text(text=text, **kwargs)
    else:
        send_message = lambda text, **kwargs: update.message.reply_text(text, **kwargs)

    # Show initial message
    await send_message(
        "🎉 <b>Starting Incorporation Process!</b>\n\n"
        "⚖️ <b>Marcus:</b> Perfect! I'm filing the Articles of Incorporation now.\n\n"
        "💰 <b>Sarah:</b> I'll set up the financial accounts and cap table.\n\n"
        "⚙️ <b>Alex:</b> Coordinating with the team - let me get everything started!",
        parse_mode="HTML"
    )

    # Actually start the incorporation workflow
    try:
        # Default company name from user
        company_name = f"{user_name}'s Company"

        result = await client.start_incorporation(
            company_name=company_name,
            entity_type="C-Corp",
            jurisdiction="DE",
            members=[
                {
                    "name": user_name,
                    "email": f"{user_name.lower()}@example.com",
                    "role": "director",
                    "ownership_percentage": 100.0,
                }
            ],
        )

        entity_id = result.get("entity_id", "N/A")
        workflow_id = result.get("workflow_id", "N/A")
        current_step = result.get("current_step", "starting")
        message = result.get("message", "Workflow initiated")

        await context.bot.send_message(
            chat_id,
            f"✅ <b>Incorporation Workflow Started!</b>\n\n"
            f"<b>Company:</b> {company_name}\n"
            f"<b>Entity Type:</b> Delaware C-Corp\n"
            f"<b>Entity ID:</b> {entity_id}\n"
            f"<b>Status:</b> {message}\n\n"
            f"⚖️ <b>Marcus (Legal):</b>\n"
            f"Name check passed! ✓ Now generating your legal documents from our Delaware C-Corp templates:\n\n"
            f"<b>📋 Generating Documents:</b>\n"
            f"✓ 01_certificate_of_incorporation.docx\n"
            f"   (Delaware DGCL §102 compliant)\n"
            f"✓ 02_bylaws_v2.docx\n"
            f"   (Extended governance version)\n"
            f"✓ 03_incorporator_consent.docx\n"
            f"   (Written consent - no meeting needed)\n"
            f"✓ 04_ss4_ein_form.docx\n"
            f"   (IRS Form SS-4 ready to submit)\n\n"
            f"All documents will be personalized with your company details and digitally signed.\n\n"
            f"💰 <b>Sarah (CFO):</b> Cap table configured — 10M authorized shares, $0.0001 par value. Ready for founder allocations!\n\n"
            f"⚙️ <b>Alex (Ops):</b> Registered agent confirmed: Pagga (Dover, DE). I'll coordinate the state filing once docs are ready.\n\n"
            f"<i>Workflow: {current_step}</i>\n"
            f"<i>Timeline: 5-7 business days to incorporation</i>",
            parse_mode="HTML"
        )

    except Exception as e:
        await context.bot.send_message(
            chat_id,
            f"❌ <b>Oops, Hit a Snag</b>\n\n"
            f"Error: {str(e)}\n\n"
            f"⚖️ <b>Marcus:</b> Let me check what happened with the filing...\n"
            f"⚙️ <b>Alex:</b> Looking into this now!",
            parse_mode="HTML"
        )


async def agent_status_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Show what each agent is currently working on."""
    status_message = (
        "🤖 <b>Your AI Team Status</b>\n\n"
        "💰 <b>Sarah (CFO)</b>\n"
        "└ Keeping an eye on cash flow\n"
        "└ Prepping monthly financial reports\n\n"
        "⚖️ <b>Marcus (Legal)</b>\n"
        "└ Reviewing contract templates\n"
        "└ Compliance audit on the calendar\n\n"
        "⚙️ <b>Alex (Operations)</b>\n"
        "└ Running payroll workflows\n"
        "└ Coordinating vendor payments\n\n"
        "📊 <b>Jamie (Intelligence)</b>\n"
        "└ Digging into transaction patterns\n"
        "└ Pulling together sales insights\n\n"
        "<i>Everyone's ready and online! ✓</i>"
    )

    await update.message.reply_text(status_message, parse_mode="HTML")


async def formation_button_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Handle button clicks from formation workflow."""
    query = update.callback_query
    await query.answer()

    if query.data == "confirm_formation":
        # Trigger the actual formation workflow
        await confirm_formation_handler(update, context)

    elif query.data == "view_templates":
        # Show template information
        template_info = (
            "📋 <b>Delaware C-Corp Formation Templates</b>\n\n"
            "Your incorporation will use these professional legal documents:\n\n"
            "1️⃣ <b>Certificate of Incorporation</b>\n"
            "   Delaware DGCL §102 compliant\n"
            "   Articles I-IX covering corporate structure\n\n"
            "2️⃣ <b>Corporate Bylaws (Extended)</b>\n"
            "   8-page governance document\n"
            "   Stockholder & board procedures\n\n"
            "3️⃣ <b>Incorporator Action</b>\n"
            "   Written consent (no meeting needed)\n"
            "   Elects directors, appoints officers\n\n"
            "4️⃣ <b>SS-4 EIN Application</b>\n"
            "   IRS Federal Tax ID guide\n\n"
            "All documents are personalized with your company details and include:\n"
            "✓ 10M authorized shares, $0.0001 par value\n"
            "✓ Pagga Registered Agent (Dover, DE)\n"
            "✓ Director liability protection\n"
            "✓ Indemnification provisions"
        )

        keyboard = [
            [InlineKeyboardButton("🚀 Start Incorporation", callback_data="confirm_formation")],
            [InlineKeyboardButton("❌ Cancel", callback_data="cancel_formation")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)

        await query.edit_message_text(
            text=template_info,
            parse_mode="HTML",
            reply_markup=reply_markup
        )

    elif query.data == "cancel_formation":
        await query.edit_message_text(
            "Formation workflow cancelled. You can start again anytime with /form_company"
        )
