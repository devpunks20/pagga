#!/usr/bin/env python3
"""
Convert all incorporation text templates to .docx format.

This script converts all .txt template files to properly formatted .docx files
that can be processed by the Go backend's document generation service.

Requirements:
    pip install python-docx

Usage:
    python3 convert_all.py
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

        # Center-align and bold if it's a title
        if (para_text.strip().isupper() or
            'CERTIFICATE OF INCORPORATION' in para_text or
            'BYLAWS' in para_text or
            'ACTION BY WRITTEN CONSENT' in para_text or
            'FORM SS-4' in para_text or
            '{{COMPANY_NAME}}' in para_text and len(para_text.strip()) < 50):
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for run in p.runs:
                run.bold = True

        # Bold section headers (ARTICLE, Section, RESOLVED)
        if para_text.strip().startswith(('ARTICLE', 'Section', 'RESOLVED', 'IN WITNESS WHEREOF')):
            for run in p.runs:
                run.bold = True

    # Save the document
    doc.save(docx_file)
    print(f"✅ Created: {docx_file}")

def main():
    """Convert all text templates to .docx format."""

    # Get the current directory
    script_dir = os.path.dirname(os.path.abspath(__file__))

    # Find all .txt files that are templates
    template_files = []
    for filename in os.listdir(script_dir):
        if filename.endswith('.txt') and not filename.startswith('convert'):
            template_files.append(filename[:-4])  # Remove .txt extension

    if not template_files:
        print("⚠️  No .txt template files found!")
        return

    print(f"🚀 Converting {len(template_files)} incorporation templates to .docx format...\n")

    for template in sorted(template_files):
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
    print("\n📝 Templates created:")
    for template in sorted(template_files):
        print(f"   • {template}.docx")

    print("\n📋 Next steps:")
    print("1. Review the generated .docx files")
    print("2. Verify all {{PLACEHOLDER}} variables are present")
    print("3. The Go service will replace placeholders when generating documents")
    print("4. Rebuild the Docker container to deploy updates:")
    print("   cd /Users/eugene/Desktop/pagga")
    print("   docker-compose build pagga_backend && docker-compose up -d pagga_backend")
    print("\nThe backend document generation service is ready to use!")

if __name__ == '__main__':
    main()
