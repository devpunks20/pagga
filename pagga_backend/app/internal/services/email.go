package services

import (
	"bytes"
	"fmt"
	"html/template"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	gomail "gopkg.in/mail.v2"
)

// EmailSender defines interface for sending transactional emails.
type EmailSender interface {
	SendInvite(to, subject, body string) error
	SendSignatureRequest(to, recipientName, contractTitle, contractURL, contractType string) error
	SendContractCompleted(to, recipientName, contractTitle, contractURL string) error
	SendPartnerInvitation(to, inviterName, partnerName, actionURL string) error
}

type smtpEmailSender struct {
	cfg *config.Config
	log *logging.Logger
}

// NewEmailSender constructs SMTP-based EmailSender.
func NewEmailSender(cfg *config.Config, log *logging.Logger) EmailSender {
	return &smtpEmailSender{cfg: cfg, log: log}
}

func (s *smtpEmailSender) SendInvite(to, subject, body string) error {
	if s.cfg.AppConfig.SMTP.Host == "" {
		// Fallback to log-only behaviour if SMTP is not configured.
		s.log.Infof("SMTP not configured, skipping email to %s: %s", to, subject)
		return nil
	}

	m := gomail.NewMessage()
	m.SetHeader("From", s.cfg.AppConfig.SMTP.From)
	m.SetHeader("To", to)
	m.SetHeader("Subject", subject)
	m.SetBody("text/plain", body)

	port := 587
	fmt.Sscanf(s.cfg.AppConfig.SMTP.Port, "%d", &port)

	d := gomail.NewDialer(
		s.cfg.AppConfig.SMTP.Host,
		port,
		s.cfg.AppConfig.SMTP.Username,
		s.cfg.AppConfig.SMTP.Password,
	)

	if err := d.DialAndSend(m); err != nil {
		s.log.Errorf("failed to send email to %s: %v", to, err)
		return err
	}

	return nil
}

// SendSignatureRequest sends an email notification to a party to sign a contract
func (s *smtpEmailSender) SendSignatureRequest(to, recipientName, contractTitle, contractURL, contractType string) error {
	subject := fmt.Sprintf("Signature Required: %s", contractTitle)

	htmlTemplate := `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .container { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 10px; padding: 30px; color: white; }
        .content { background: white; color: #333; border-radius: 8px; padding: 30px; margin-top: 20px; }
        h1 { margin: 0 0 20px 0; font-size: 24px; }
        .button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
        .contract-details { background: #f7f7f7; padding: 15px; border-radius: 6px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>📝 Signature Required</h1>
        <div class="content">
            <p>Hello {{.RecipientName}},</p>
            <p>You have been requested to review and sign the following contract:</p>
            <div class="contract-details">
                <strong>Contract Type:</strong> {{.ContractType}}<br>
                <strong>Title:</strong> {{.ContractTitle}}
            </div>
            <p>To review and sign this contract, please click the button below:</p>
            <a href="{{.ContractURL}}" class="button">Review & Sign Contract</a>
            <p style="font-size: 14px; color: #666;">Or copy and paste this link into your browser:<br><a href="{{.ContractURL}}">{{.ContractURL}}</a></p>
            <p style="margin-top: 30px; font-size: 13px; color: #888;">This is an automated message from Pagga.</p>
        </div>
        <div style="text-align: center; margin-top: 30px; font-size: 12px; opacity: 0.8;"><p>Powered by <strong>Pagga</strong> - Legal Document Automation</p></div>
    </div>
</body>
</html>`

	tmpl, err := template.New("signature_request").Parse(htmlTemplate)
	if err != nil {
		s.log.Errorf("failed to parse email template: %v", err)
		return err
	}

	data := struct {
		RecipientName string
		ContractTitle string
		ContractURL   string
		ContractType  string
	}{
		RecipientName: recipientName,
		ContractTitle: contractTitle,
		ContractURL:   contractURL,
		ContractType:  contractType,
	}

	var body bytes.Buffer
	if err := tmpl.Execute(&body, data); err != nil {
		s.log.Errorf("failed to execute email template: %v", err)
		return err
	}

	return s.sendHTMLEmail(to, subject, body.String())
}

// SendContractCompleted sends notification that contract is fully signed
func (s *smtpEmailSender) SendContractCompleted(to, recipientName, contractTitle, contractURL string) error {
	subject := fmt.Sprintf("Contract Completed: %s", contractTitle)

	htmlTemplate := `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .container { background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 10px; padding: 30px; color: white; }
        .content { background: white; color: #333; border-radius: 8px; padding: 30px; margin-top: 20px; }
        h1 { margin: 0 0 20px 0; font-size: 24px; }
        .button { display: inline-block; background: #10b981; color: white; padding: 14px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>✅ Contract Fully Executed</h1>
        <div class="content">
            <p>Hello {{.RecipientName}},</p>
            <p>Great news! The contract "<strong>{{.ContractTitle}}</strong>" has been signed by all parties and is now fully executed.</p>
            <p>You can download the signed contract at any time:</p>
            <a href="{{.ContractURL}}" class="button">View Contract</a>
            <p style="margin-top: 30px; font-size: 13px; color: #888;">This is an automated message from Pagga.</p>
        </div>
    </div>
</body>
</html>`

	tmpl, err := template.New("contract_completed").Parse(htmlTemplate)
	if err != nil {
		return err
	}

	data := struct {
		RecipientName string
		ContractTitle string
		ContractURL   string
	}{
		RecipientName: recipientName,
		ContractTitle: contractTitle,
		ContractURL:   contractURL,
	}

	var body bytes.Buffer
	if err := tmpl.Execute(&body, data); err != nil {
		return err
	}

	return s.sendHTMLEmail(to, subject, body.String())
}

// SendPartnerInvitation sends an HTML partner invitation email
func (s *smtpEmailSender) SendPartnerInvitation(to, inviterName, partnerName, actionURL string) error {
	subject := fmt.Sprintf("You've been invited to join %s on Pagga", partnerName)

	htmlTemplate := `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .container { background: linear-gradient(135deg, #6366f1 0%, #2DDAB1 100%); border-radius: 10px; padding: 30px; color: white; }
        .content { background: white; color: #333; border-radius: 8px; padding: 30px; margin-top: 20px; }
        h1 { margin: 0 0 20px 0; font-size: 24px; }
        .button { display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #2DDAB1 100%); color: white; padding: 14px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
        .footer { text-align: center; margin-top: 20px; font-size: 12px; opacity: 0.8; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🤝 Partner Invitation</h1>
        <div class="content">
            <p>You've been invited by <strong>{{.InviterName}}</strong> to join <strong>{{.PartnerName}}</strong> as a partner on Pagga.</p>
            <p>Pagga helps companies automate legal operations, manage finances, and streamline business relationships with AI-powered tools.</p>
            <p>Click the button below to accept the invitation and set up your company profile:</p>
            <a href="{{.ActionURL}}" class="button">Accept Invitation</a>
            <p style="font-size: 14px; color: #666;">Or paste this link: <a href="{{.ActionURL}}">{{.ActionURL}}</a></p>
            <p style="margin-top: 30px; font-size: 13px; color: #888;">This invitation was sent by Pagga on behalf of {{.InviterName}}. If you did not expect this, you can safely ignore this email.</p>
        </div>
        <div class="footer"><p>Powered by <strong>Pagga</strong> - AI-Powered Business Operations</p></div>
    </div>
</body>
</html>`

	tmpl, err := template.New("partner_invitation").Parse(htmlTemplate)
	if err != nil {
		s.log.Errorf("failed to parse partner invitation email template: %v", err)
		return err
	}

	data := struct {
		InviterName string
		PartnerName string
		ActionURL   string
	}{
		InviterName: inviterName,
		PartnerName: partnerName,
		ActionURL:   actionURL,
	}

	var body bytes.Buffer
	if err := tmpl.Execute(&body, data); err != nil {
		s.log.Errorf("failed to execute partner invitation email template: %v", err)
		return err
	}

	return s.sendHTMLEmail(to, subject, body.String())
}

// sendHTMLEmail sends an HTML email using SMTP
func (s *smtpEmailSender) sendHTMLEmail(to, subject, htmlBody string) error {
	if s.cfg.AppConfig.SMTP.Host == "" {
		// Fallback to log-only behaviour if SMTP is not configured.
		s.log.Infof("📧 Email notification (SMTP disabled): %s -> %s", subject, to)
		return nil
	}

	m := gomail.NewMessage()
	m.SetHeader("From", s.cfg.AppConfig.SMTP.From)
	m.SetHeader("To", to)
	m.SetHeader("Subject", subject)
	m.SetBody("text/html", htmlBody)

	port := 587
	fmt.Sscanf(s.cfg.AppConfig.SMTP.Port, "%d", &port)

	d := gomail.NewDialer(
		s.cfg.AppConfig.SMTP.Host,
		port,
		s.cfg.AppConfig.SMTP.Username,
		s.cfg.AppConfig.SMTP.Password,
	)

	if err := d.DialAndSend(m); err != nil {
		s.log.Errorf("failed to send email to %s: %v", to, err)
		return err
	}

	s.log.Infof("✅ Email sent successfully to %s", to)
	return nil
}
