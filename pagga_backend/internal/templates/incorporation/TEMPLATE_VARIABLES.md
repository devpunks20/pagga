# Incorporation Template Variables

This document lists all variables used in the Delaware incorporation document templates. These variables are replaced during document generation by the incorporation service.

## Variable Reference

### Company Information

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{COMPANY_NAME}}` | Legal name of the corporation | "Acme Corporation" | All documents |
| `{{BUSINESS_ADDRESS}}` | Principal business address | "123 Main St, San Francisco, CA 94102" | Bylaws, EIN Form |
| `{{FILING_DATE}}` | Date of incorporation/filing | "February 13, 2026" | All documents |

### Capital Structure

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{AUTHORIZED_SHARES}}` | Total authorized shares of common stock | "10,000,000" | Certificate, Consent |
| `{{PAR_VALUE}}` | Par value per share | "$0.00001" | Certificate, Consent |

### Incorporator Details

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{INCORPORATOR_NAME}}` | Full name of the incorporator | "John Doe" | Certificate, Bylaws, Consent |
| `{{INCORPORATOR_ADDRESS}}` | Incorporator's full address | "456 Oak Ave, Austin, TX 78701" | Certificate |
| `{{INCORPORATOR_EMAIL}}` | Incorporator's email address | "john@example.com" | EIN Form |

### Directors

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{DIRECTOR_NAMES}}` | Newline-separated list of all directors | "John Doe\nJane Smith\nBob Johnson" | Incorporator Consent |

**Note**: The `{{DIRECTOR_NAMES}}` variable is generated from the directors array stored in the database. Each director name is placed on a new line in the document.

### Officers

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{CEO_NAME}}` | Chief Executive Officer name | "John Doe" | Consent, EIN Form |
| `{{SECRETARY_NAME}}` | Corporate Secretary name | "Jane Smith" | Consent |
| `{{TREASURER_NAME}}` | Treasurer name | "Bob Johnson" | Consent |

### Registered Agent

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{REGISTERED_AGENT_NAME}}` | Name of registered agent in Delaware | "Pagga Registered Agent LLC" | Certificate, Bylaws |
| `{{REGISTERED_AGENT_ADDRESS}}` | Registered agent's Delaware address | "1209 Orange Street, Wilmington, DE 19801" | Certificate, Bylaws |

**Note**: These are hard-coded in the service as Pagga acts as the registered agent.

### Financial & Tax

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{FISCAL_YEAR_END}}` | Last day of fiscal year | "December 31" | Consent, Bylaws, EIN Form |

### Electronic Signature

| Variable | Description | Example | Used In |
|----------|-------------|---------|---------|
| `{{SIGNATURE_NAME}}` | Typed name for electronic signature | "John Doe" | Consent (signature blocks) |
| `{{SIGNATURE_DATE}}` | Date when document was signed | "February 13, 2026" | Consent (signature blocks) |

---

## Document-Specific Variables

### Certificate of Incorporation
Uses: `COMPANY_NAME`, `REGISTERED_AGENT_NAME`, `REGISTERED_AGENT_ADDRESS`, `AUTHORIZED_SHARES`, `PAR_VALUE`, `INCORPORATOR_NAME`, `INCORPORATOR_ADDRESS`, `FILING_DATE`

### Bylaws
Uses: `COMPANY_NAME`, `REGISTERED_AGENT_NAME`, `REGISTERED_AGENT_ADDRESS`, `BUSINESS_ADDRESS`, `FISCAL_YEAR_END`, `INCORPORATOR_NAME`, `FILING_DATE`

### Incorporator Consent
Uses: `COMPANY_NAME`, `FILING_DATE`, `DIRECTOR_NAMES`, `CEO_NAME`, `SECRETARY_NAME`, `TREASURER_NAME`, `AUTHORIZED_SHARES`, `PAR_VALUE`, `FISCAL_YEAR_END`, `INCORPORATOR_NAME`, `SIGNATURE_NAME`, `SIGNATURE_DATE`

### SS-4 EIN Application Guide
Uses: `COMPANY_NAME`, `FILING_DATE`, `CEO_NAME`, `INCORPORATOR_EMAIL`, `FISCAL_YEAR_END`

---

## Variable Data Sources

Variables are populated from the `Incorporation` model in the database:

```go
type Incorporation struct {
    CompanyName          string         // {{COMPANY_NAME}}
    IncorporatorName     string         // {{INCORPORATOR_NAME}}
    IncorporatorAddress  string         // {{INCORPORATOR_ADDRESS}}
    IncorporatorEmail    string         // {{INCORPORATOR_EMAIL}}
    CEOName              string         // {{CEO_NAME}}
    SecretaryName        string         // {{SECRETARY_NAME}}
    TreasurerName        string         // {{TREASURER_NAME}}
    AuthorizedShares     string         // {{AUTHORIZED_SHARES}}
    ParValue             string         // {{PAR_VALUE}}
    FiscalYearEnd        string         // {{FISCAL_YEAR_END}}
    Directors            datatypes.JSON // Parsed to generate {{DIRECTOR_NAMES}}
    SignatureName        string         // {{SIGNATURE_NAME}}
    SignedAt             *time.Time     // Used to generate {{SIGNATURE_DATE}}
}
```

---

## Adding New Variables

To add a new variable to the template system:

1. **Add field to Incorporation model** (`models/incorporation.go`)
   ```go
   NewField string `json:"new_field" gorm:"type:varchar(255)"`
   ```

2. **Update buildVariableMap()** (`services/incorporation.go`)
   ```go
   vars["{{NEW_VARIABLE}}"] = inc.NewField
   ```

3. **Add to template .txt file**
   ```
   This is my new field: {{NEW_VARIABLE}}
   ```

4. **Regenerate .docx template**
   ```bash
   cd pagga_backend/internal/templates/incorporation/delaware
   python3 convert_all.py
   ```

5. **Update this documentation** with the new variable

---

## Variable Formatting Rules

### Date Variables
- Format: `"January 2, 2006"` (Go format string)
- Example: `"February 13, 2026"`
- Used for: `FILING_DATE`, `SIGNATURE_DATE`

### Currency Variables
- Format: `"$0.00001"` (with dollar sign and decimals)
- Example: `"$0.00001"`
- Used for: `PAR_VALUE`

### Number Variables
- Format: `"10,000,000"` (with comma separators)
- Example: `"10,000,000"`
- Used for: `AUTHORIZED_SHARES`

### Multi-line Variables
- Format: Newline-separated strings (`\n`)
- Example: `"John Doe\nJane Smith\nBob Johnson"`
- Used for: `DIRECTOR_NAMES`

---

## XML Escaping

When replacing variables in .docx files, special XML characters are escaped:

| Character | Escaped As | Example |
|-----------|------------|---------|
| `&` | `&amp;` | `Smith & Co` → `Smith &amp; Co` |
| `<` | `&lt;` | `< $100` → `&lt; $100` |
| `>` | `&gt;` | `> $100` → `&gt; $100` |
| `"` | `&quot;` | `"Legal Name"` → `&quot;Legal Name&quot;` |
| `'` | `&apos;` | `O'Brien` → `O&apos;Brien` |

This is handled automatically by the `escapeXML()` function in the service layer.

---

## Testing Variables

To test variable replacement:

1. **Create test incorporation:**
   ```bash
   curl -X POST http://localhost:8006/api/v1/partners/{partnerId}/incorporate \
     -H "Content-Type: application/json" \
     -d '{
       "companyName": "Test Corp Inc.",
       "incorporatorName": "John Test Doe",
       "incorporatorAddress": "123 Test St, Test City, TS 12345",
       "incorporatorEmail": "test@example.com",
       "authorizedShares": "5,000,000",
       "parValue": "$0.0001",
       "fiscalYearEnd": "June 30"
     }'
   ```

2. **Add directors and officers** (Step 2 of wizard)

3. **Sign and generate documents** (Step 3)

4. **Download and verify** all variables were replaced correctly in .docx files

---

## Common Issues

### Variable Not Replaced
**Problem**: Variable still shows as `{{VARIABLE_NAME}}` in generated document

**Solutions**:
- Check variable is in `buildVariableMap()` function
- Verify variable name spelling matches exactly (case-sensitive)
- Ensure .docx template was regenerated after editing .txt file
- Check Docker container has latest templates (`docker exec pagga_backend ls -lh /app/internal/templates/incorporation/delaware/`)

### Incorrect Formatting
**Problem**: Variable is replaced but format is wrong

**Solutions**:
- Check date format uses Go's format string: `"January 2, 2006"`
- Verify currency includes dollar sign: `"$0.00001"`
- For numbers, ensure comma separators: `"10,000,000"`

### XML Corruption
**Problem**: Document won't open or shows corruption error

**Solutions**:
- Ensure `escapeXML()` is called on all variable values
- Check for unescaped `&`, `<`, `>`, `"`, `'` characters
- Verify .docx ZIP structure is maintained (all files copied correctly)

---

## Maintenance Checklist

- [ ] All variables documented above
- [ ] Variable names match between templates and code
- [ ] XML escaping implemented for all replacements
- [ ] Date formatting uses consistent format
- [ ] Template .docx files regenerated after .txt changes
- [ ] Docker container includes latest templates
- [ ] Test documents generated successfully
- [ ] All variables replaced in generated documents

---

Generated for Pagga Incorporation Feature
Last Updated: February 13, 2026
