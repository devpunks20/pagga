#!/usr/bin/env python3
"""
Convert text templates to .docx format for incorporation document generation.

This script reads the .txt template files and converts them to .docx format
that can be processed by the Go backend's document generation service.

Requirements:
    pip install python-docx

Usage:
    python3 convert_to_docx.py
"""

from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
import os

def create_docx_from_text(text_file, docx_file):
    """Convert a text file to a .docx file with proper formatting."""

    # Read the text content
    with open(text_file, 'r', encoding='utf-8') as f:
        content = f.read()

    # Create a new Document
    doc = Document()

    # Set up document margins (1 inch all around - standard legal document)
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)

    # Split content into paragraphs
    paragraphs = content.split('\n')

    for para_text in paragraphs:
        if not para_text.strip():
            # Add empty paragraph for spacing
            doc.add_paragraph()
            continue

        # Add paragraph
        p = doc.add_paragraph(para_text)

        # Set font to Times New Roman 12pt (standard legal document)
        for run in p.runs:
            run.font.name = 'Times New Roman'
            run.font.size = Pt(12)

        # Center-align if it's a title (all caps lines or lines with specific keywords)
        if (para_text.strip().isupper() or
            'CERTIFICATE OF INCORPORATION' in para_text or
            'BYLAWS' in para_text or
            'UNANIMOUS WRITTEN CONSENT' in para_text or
            '{{COMPANY_NAME}}' in para_text and len(para_text.strip()) < 50):
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            # Make titles bold
            for run in p.runs:
                run.bold = True

    # Save the document
    doc.save(docx_file)
    print(f"✅ Created: {docx_file}")

def main():
    """Convert all text templates to .docx format."""

    # Get the current directory
    script_dir = os.path.dirname(os.path.abspath(__file__))

    # Define the template files
    templates = [
        '01_certificate_of_incorporation',
        '02_bylaws',
        '03_board_consent',
        '04_ss4_ein_application'
    ]

    print("🚀 Converting incorporation templates to .docx format...\n")

    for template in templates:
        text_file = os.path.join(script_dir, f"{template}.txt")
        docx_file = os.path.join(script_dir, f"{template}.docx")

        if not os.path.exists(text_file):
            print(f"⚠️  Warning: {text_file} not found, skipping...")
            continue

        try:
            create_docx_from_text(text_file, docx_file)
        except Exception as e:
            print(f"❌ Error converting {template}: {e}")

    print("\n✨ Conversion complete!")
    print("\n📝 Next steps:")
    print("1. Review the generated .docx files")
    print("2. Verify all {{PLACEHOLDER}} variables are present")
    print("3. Adjust formatting if needed (the Go service will preserve it)")
    print("4. Restart the backend Docker container to pick up the new templates")
    print("\nThe backend document generation service is now ready to use!")

if __name__ == '__main__':
    main()
