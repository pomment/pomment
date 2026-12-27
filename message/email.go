package message

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
	"net"
	"net/mail"
	"net/smtp"
	"net/url"
	"strconv"
	"time"

	"github.com/jordan-wright/email"
	"github.com/k3a/html2text"
	"github.com/mailgun/mailgun-go/v4"
)

func SendEmailMailgun(sendEmailContext common.SendEmailContext) (err error) {
	emailConfig := config.Content.Email
	mg := mailgun.NewMailgun(emailConfig.MailgunDomain, emailConfig.MailgunAPIKey)

	sender := emailConfig.Sender
	subject := sendEmailContext.Subject
	body := sendEmailContext.Body
	recipient := sendEmailContext.Recipient

	message := mailgun.NewMessage(sender, subject, html2text.HTML2Text(body), recipient)
	message.SetHTML(body)

	ctx, cancel := context.WithTimeout(context.Background(), time.Second*10)
	defer cancel()

	resp, id, err := mg.Send(ctx, message)

	if err != nil {
		return err
	}

	fmt.Printf("Email sent via Mailgun API. ID: %s Resp: %s\n", id, resp)
	return nil
}

// smtpTimeout 一次 SMTP 发信的总时限，从连接算到发完。端口或加密方式不对时，服务器可能一直不说话。
var smtpTimeout = time.Second * 30

func SendEmailSMTP(sendEmailContext common.SendEmailContext) (err error) {
	emailConfig := config.Content.Email
	e := email.NewEmail()
	e.From = emailConfig.Sender
	e.To = []string{sendEmailContext.Recipient}
	e.Subject = sendEmailContext.Subject
	e.Text = []byte(html2text.HTML2Text(sendEmailContext.Body))
	e.HTML = []byte(sendEmailContext.Body)
	raw, err := e.Bytes()
	if err != nil {
		return err
	}
	sender, err := mail.ParseAddress(emailConfig.Sender)
	if err != nil {
		return err
	}
	recipient, err := mail.ParseAddress(sendEmailContext.Recipient)
	if err != nil {
		return err
	}
	return sendSMTP(emailConfig, sender.Address, recipient.Address, raw)
}

// sendSMTP 和 smtp.SendMail 的流程一样，多了总时限
func sendSMTP(emailConfig common.PommentConfigEmail, from string, to string, raw []byte) error {
	host := emailConfig.SMTPHost
	deadline := time.Now().Add(smtpTimeout)
	dialer := net.Dialer{Deadline: deadline}
	conn, err := dialer.Dial("tcp", emailConfig.SMTPAddr())
	if err != nil {
		return err
	}
	defer conn.Close()
	if err = conn.SetDeadline(deadline); err != nil {
		return err
	}

	client, err := smtp.NewClient(conn, host)
	if err != nil {
		return err
	}
	// Extension 会忽略握手的错误，所以先单独握手
	if err = client.Hello("localhost"); err != nil {
		return err
	}
	if ok, _ := client.Extension("STARTTLS"); ok {
		if err = client.StartTLS(&tls.Config{ServerName: host}); err != nil {
			return err
		}
	}
	if ok, _ := client.Extension("AUTH"); !ok {
		return errors.New("smtp: server doesn't support AUTH")
	}
	if err = client.Auth(smtp.PlainAuth("", emailConfig.SMTPUsername, emailConfig.SMTPPassword, host)); err != nil {
		return err
	}
	if err = client.Mail(from); err != nil {
		return err
	}
	if err = client.Rcpt(to); err != nil {
		return err
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err = writer.Write(raw); err != nil {
		return err
	}
	if err = writer.Close(); err != nil {
		return err
	}
	return client.Quit()
}

func SendEmail(to string, post common.Post, parentPost common.Post, thread common.Thread) (err error) {
	fmt.Printf("Attempting to send email to %s\n", to)

	if !config.Content.Email.Enabled {
		return nil
	}
	return sendReplyEmail(to, post, parentPost, thread)
}

// SendTestEmail 用示例数据发送一封回复通知。没有开启邮件通知时也会发送，这样可以先测试再开启。
func SendTestEmail(to string) error {
	return sendReplyEmail(to,
		common.Post{Name: "Pomment", Content: "这是一封测试邮件。收到它，说明发信设置没有问题。"},
		common.Post{Name: "管理员"},
		common.Thread{Title: "发信测试", URL: config.Content.System.URL},
	)
}

// sendReplyEmail 渲染回复通知的模板并发送，不检查是否开启
func sendReplyEmail(to string, post common.Post, parentPost common.Post, thread common.Thread) (err error) {
	emailConfig := config.Content.Email
	template := config.Content.WebTemplate

	emailTemplateConfig := map[string]interface{}{
		"Post":       post,
		"ParentPost": parentPost,
		"Thread":     thread,
	}
	// 管理员评论没有 editKey，无法通过链接退订，此时模板变量不存在
	if parentPost.EditKey != "" {
		emailTemplateConfig["UnsubscribeURL"], err = url.JoinPath(config.Content.System.URL, "web", "unsubscribe",
			strconv.FormatInt(thread.ID, 10), strconv.FormatInt(parentPost.ID, 10), parentPost.EditKey)
		if err != nil {
			return err
		}
	}
	emailContent := common.SendEmailContext{
		Recipient: to,
		Subject:   template.EmailTitle.Render(emailTemplateConfig),
		Body:      template.EmailBody.Render(emailTemplateConfig),
	}
	switch emailConfig.Mode {
	case "mailgun":
		return SendEmailMailgun(emailContent)
	case "smtp":
		return SendEmailSMTP(emailContent)
	default:
		return fmt.Errorf("unknown email mode %q", emailConfig.Mode)
	}
}
