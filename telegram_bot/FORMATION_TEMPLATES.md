# Formation Document Templates

This document describes the legal templates used by the Pagga Telegram Bot for company incorporation.

## Overview

The bot's Legal Agent (Marcus) uses professionally-drafted Delaware C-Corp formation templates located in:
```
/Users/eugene/Desktop/pagga/pagga_backend/internal/templates/incorporation/delaware/
```

All templates are available in both text (`.txt`) and Microsoft Word (`.docx`) formats for maximum compatibility.

---

## Delaware C-Corporation Templates

### 1. Certificate of Incorporation
**Files:** `01_certificate_of_incorporation.txt` / `01_certificate_of_incorporation.docx`

**Purpose:** Primary formation document filed with Delaware Secretary of State

**Contents:**
- **Article I:** Corporate Name
- **Article II:** Registered Agent (Pagga Registered Agent, Dover, DE)
- **Article III:** Purpose Clause (any lawful business activity)
- **Article IV:** Authorized Shares (typically 10,000,000 shares, $0.0001 par value)
- **Article V:** Incorporator Information
- **Article VI:** Board of Directors Powers
- **Article VII:** Director Liability Limitation (DGCL protection)
- **Article VIII:** Indemnification Provisions
- **Article IX:** Amendment Procedures

**Legal Basis:** Delaware General Corporation Law §102

**Key Variables:**
- `{{COMPANY_NAME}}` - Legal entity name
- `{{REGISTERED_AGENT_NAME}}` - Pagga Registered Agent
- `{{REGISTERED_AGENT_ADDRESS}}` - 850 New Burton Rd, Suite 201, Dover, DE 19904
- `{{AUTHORIZED_SHARES}}` - Total authorized shares
- `{{PAR_VALUE}}` - Par value per share
- `{{INCORPORATOR_NAME}}` - Name of incorporator
- `{{INCORPORATOR_ADDRESS}}` - Incorporator's mailing address
- `{{FILING_DATE}}` - Date of incorporation

---

### 2. Corporate Bylaws (Extended Version)
**Files:** `02_bylaws_v2.txt` / `02_bylaws_v2.docx`

**Purpose:** Internal governance rules for the corporation

**Contents:**
- **Article I:** Corporate Offices (Registered & Principal)
- **Article II:** Stockholders
  - Annual meetings
  - Special meetings
  - Notice requirements (10-60 days)
  - Quorum (majority of shares)
  - Action without meeting (written consent)
- **Article III:** Board of Directors
  - General powers
  - Number and qualifications
  - Regular and special meetings
  - Quorum requirements
  - Action without meeting
  - Director compensation
- **Article IV:** Officers
  - CEO, Secretary, Treasurer (required)
  - President, CFO, VPs (optional)
  - Appointment and removal
  - Authority and duties
- **Article V:** Stock Certificates and Transfers
  - Certificate requirements
  - Transfer procedures
  - Lost certificates
- **Article VI:** Fiscal Year
- **Article VII:** Indemnification
- **Article VIII:** Amendment Procedures

**Key Variables:**
- `{{COMPANY_NAME}}`
- `{{FILING_DATE}}`
- `{{REGISTERED_AGENT_ADDRESS}}`
- `{{REGISTERED_AGENT_NAME}}`
- `{{BUSINESS_ADDRESS}}` - Principal business address
- `{{FISCAL_YEAR_END}}` - Fiscal year end date

---

### 3. Incorporator Action by Written Consent
**Files:** `03_incorporator_consent.txt` / `03_incorporator_consent.docx`

**Purpose:** Initial organizational actions taken by incorporator (no meeting required)

**Resolutions:**
1. **Ratification** - Confirms Certificate of Incorporation filing
2. **Bylaws Adoption** - Adopts corporate bylaws
3. **Director Election** - Elects initial board of directors
4. **Officer Appointment** - Appoints CEO, Secretary, Treasurer
5. **Stock Authorization** - Authorizes common stock per certificate
6. **Stock Issuance** - Authorizes initial founder stock issuance
7. **Fiscal Year** - Sets fiscal year end date
8. **Bank Account** - Authorizes opening corporate bank accounts
9. **EIN Application** - Authorizes IRS Form SS-4 filing
10. **83(b) Elections** - Advises on tax election for restricted stock
11. **General Authorization** - Authorizes officers to execute all necessary documents

**Legal Basis:** Delaware General Corporation Law §108

**Key Variables:**
- `{{COMPANY_NAME}}`
- `{{FILING_DATE}}`
- `{{DIRECTOR_NAMES}}` - Newline-separated list of initial directors
- `{{CEO_NAME}}` - Chief Executive Officer
- `{{SECRETARY_NAME}}` - Corporate Secretary
- `{{TREASURER_NAME}}` - Treasurer
- `{{AUTHORIZED_SHARES}}`
- `{{PAR_VALUE}}`
- `{{FISCAL_YEAR_END}}`

---

### 4. IRS Form SS-4 EIN Application
**Files:** `04_ss4_ein_form.txt` / `04_ss4_ein_form.docx`

**Purpose:** Application guide for Federal Employer Identification Number (EIN)

**Contents:**
- Instructions for completing IRS Form SS-4
- Required information fields:
  - Legal business name
  - Trade name (if different)
  - Responsible party details
  - Principal business address
  - County and state of principal business
  - Business type (Corporation)
  - Reason for application (Started new business)
  - Business start date
  - Fiscal year end
  - Expected employees
  - Principal business activity (NAICS code)
  - Contact information

**Filing Methods:**
- Online (preferred): IRS.gov/EIN
- Phone: 1-800-829-4933
- Fax: Submit completed SS-4
- Mail: Internal Revenue Service (by state)

**Key Variables:**
- `{{COMPANY_NAME}}`
- `{{BUSINESS_ADDRESS}}`
- `{{FILING_DATE}}`
- `{{CEO_NAME}}` - Responsible party
- `{{FISCAL_YEAR_END}}`

---

## Template Processing Workflow

### 1. User Initiates Formation
When a user types `/form_company` or `/confirm_formation` in the Telegram bot:

```
User → Bot → Backend API → Formation Agent → Legal Agent → Template Engine
```

### 2. Document Generation Steps
1. **Load Template** - Read `.docx` file (ZIP archive with XML)
2. **Build Variable Map** - Extract data from incorporation request
3. **Replace Variables** - Find/replace all `{{VARIABLE}}` placeholders
4. **Escape XML** - Properly escape special characters (&, <, >, ", ')
5. **Generate DOCX** - Write output file to partner storage
6. **Create Record** - Store document metadata in database

### 3. Variable Replacement
Backend code replaces template variables with actual data:

```go
variables := map[string]string{
    "{{COMPANY_NAME}}": "Acme Corporation, Inc.",
    "{{AUTHORIZED_SHARES}}": "10,000,000",
    "{{PAR_VALUE}}": "$0.0001",
    "{{FILING_DATE}}": "February 22, 2026",
    // ... etc
}
```

### 4. Output Location
Generated documents are stored at:
```
{storageDir}/{partnerId}/incorporations/{incorporationId}/
```

---

## Bot Integration

### Marcus (Legal Agent) Messages

When users trigger `/form_company`, Marcus references the actual templates:

```
⚖️ Marcus (Legal):
Alright! I'm pulling up our Delaware C-Corp formation templates now. Here's what we'll generate:

📋 Document Package:
📄 Certificate of Incorporation (Delaware DGCL §102)
   → Articles I-IX covering name, registered agent, purpose, shares, incorporator, board powers, liability protection

📄 Corporate Bylaws (Extended Version)
   → Full governance structure: stockholder meetings, board procedures, officer roles, stock transfers

📄 Incorporator Action by Written Consent
   → Ratifies certificate, adopts bylaws, elects initial directors, appoints officers, authorizes stock issuance

📄 SS-4 EIN Application Guide
   → Ready to file with IRS for Federal Tax ID

We'll use Pagga Registered Agent in Dover, DE (850 New Burton Rd, Suite 201).
```

### Confirmation Message

After `/confirm_formation`:

```
✅ Incorporation Workflow Started!

⚖️ Marcus (Legal):
Name check passed! ✓ Now generating your legal documents from our Delaware C-Corp templates:

📋 Generating Documents:
✓ 01_certificate_of_incorporation.docx (Delaware DGCL §102 compliant)
✓ 02_bylaws_v2.docx (Extended governance version)
✓ 03_incorporator_consent.docx (Written consent - no meeting needed)
✓ 04_ss4_ein_form.docx (IRS Form SS-4 ready to submit)

All documents will be personalized with your company details and digitally signed.
```

---

## Template Maintenance

### Updating Templates

1. **Edit Text Version** - Modify `.txt` file with changes
2. **Run Converter** - Use `convert_all.py` to generate new `.docx`
3. **Test Variables** - Ensure all `{{VARIABLES}}` are properly replaced
4. **Review Output** - Check formatting in generated Word document

### Adding New Variables

1. Update template text files with new `{{VARIABLE_NAME}}`
2. Add variable to `TEMPLATE_VARIABLES.md` documentation
3. Update backend code to populate variable in `buildVariableMap()`
4. Test end-to-end generation

### Conversion Script
```bash
cd /Users/eugene/Desktop/pagga/pagga_backend/internal/templates/incorporation/delaware/
python3 convert_all.py
```

---

## Registered Agent Service

All incorporations use **Pagga Registered Agent**:

**Delaware Address:**
```
Pagga Registered Agent
850 New Burton Rd, Suite 201
Dover, DE 19904
```

**Wyoming Address:**
```
Pagga Registered Agent
1712 Pioneer Ave, Suite 500
Cheyenne, WY 82001
```

This is a built-in Pagga service included with all formations.

---

## Legal Compliance

All templates are:
- ✅ Delaware General Corporation Law (DGCL) compliant
- ✅ Include standard liability protections for directors
- ✅ Include indemnification provisions
- ✅ Suitable for venture-backed startups
- ✅ Compatible with 83(b) election for founder stock
- ✅ Support electronic signatures

---

## Future Enhancements

### Planned Template Additions:
- Delaware LLC (Certificate of Formation, Operating Agreement)
- Wyoming LLC (Articles of Organization, Operating Agreement)
- Board Consent (Initial Board Meeting alternative)
- Stock Purchase Agreement templates
- Founder Vesting Agreement templates
- Employee Stock Option Plan (ESOP) templates

### Additional States:
- Nevada incorporation templates
- California qualification documents
- Texas formation documents

---

## Support

For template questions or customization requests:
- Check `TEMPLATE_VARIABLES.md` for variable documentation
- Review formation_agent.go for workflow details
- Contact legal team for substantive changes

---

**Last Updated:** February 22, 2026
**Template Version:** 1.0 (Delaware C-Corp)
**Maintained By:** Pagga Legal Engineering Team
