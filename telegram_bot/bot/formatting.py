"""Utilities for formatting Pagga data for Telegram display."""

MAX_LENGTH = 4096


def split_message(text: str, max_length: int = MAX_LENGTH) -> list[str]:
    """Split a long message into chunks that fit Telegram's limit.

    Tries to split at paragraph boundaries, then newlines, then spaces.
    """
    if len(text) <= max_length:
        return [text]

    chunks: list[str] = []
    while text:
        if len(text) <= max_length:
            chunks.append(text)
            break

        split_at = max_length
        # Try paragraph break
        idx = text.rfind("\n\n", 0, max_length)
        if idx > max_length // 2:
            split_at = idx + 2
        else:
            # Try single newline
            idx = text.rfind("\n", 0, max_length)
            if idx > max_length // 2:
                split_at = idx + 1
            else:
                # Try space
                idx = text.rfind(" ", 0, max_length)
                if idx > max_length // 2:
                    split_at = idx + 1

        chunks.append(text[:split_at])
        text = text[split_at:]

    return chunks


def escape_html(text: str) -> str:
    """Escape HTML special characters for Telegram HTML mode."""
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def format_report_item(report: dict) -> str:
    """Format a single report for list display (HTML mode)."""
    title = report.get("title", "Untitled")
    status = report.get("status", "draft")
    period = report.get("period_label", "")
    created = report.get("created_at", "")[:10]
    report_id = report.get("id", "")

    status_icon = {"draft": "[Draft]", "published": "[Published]", "archived": "[Archived]"}.get(
        status, "[?]"
    )

    lines = [
        f"{status_icon} <b>{escape_html(title)}</b>",
        f"  Type: {report.get('type', 'N/A')} | {status}",
    ]
    if period:
        lines.append(f"  Period: {period}")
    lines.append(f"  Created: {created}")
    lines.append(f"  ID: <code>{report_id[:8]}...</code>")
    return "\n".join(lines)


def format_template_item(template: dict) -> str:
    """Format a template for display (HTML mode)."""
    name = template.get("name", "Untitled")
    slug = template.get("slug", "")
    category = template.get("category", "")
    desc = template.get("description", "")[:100]
    return (
        f"<b>{escape_html(name)}</b> (<code>{slug}</code>)\n"
        f"  Category: {category}\n"
        f"  {escape_html(desc)}"
    )


def format_schedule_item(schedule: dict) -> str:
    """Format a schedule for display (HTML mode)."""
    freq = schedule.get("frequency", "?")
    enabled = "Active" if schedule.get("enabled") else "Paused"
    next_run = schedule.get("next_run_at", "")[:16]
    template = schedule.get("template", {})
    template_name = template.get("name", "Unknown template") if template else "Unknown"
    status_label = "[ON]" if schedule.get("enabled") else "[OFF]"
    return (
        f"{status_label} <b>{escape_html(template_name)}</b>\n"
        f"  Frequency: {freq} | {enabled}\n"
        f"  Next run: {next_run}"
    )
