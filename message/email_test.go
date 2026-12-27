package message

import (
	"errors"
	"net"
	"os"
	"testing"
	"time"

	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
)

// 只接受连接、从不说话的服务器，例如把只支持隐式 TLS 的端口当成普通端口
func TestSMTPTimeout(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()

	previousConfig, previousTimeout := config.Content.Email, smtpTimeout
	defer func() { config.Content.Email, smtpTimeout = previousConfig, previousTimeout }()
	smtpTimeout = 100 * time.Millisecond
	config.Content.Email = common.PommentConfigEmail{
		Sender:   "noreply@example.com",
		SMTPHost: "127.0.0.1",
		SMTPPort: listener.Addr().(*net.TCPAddr).Port,
	}

	done := make(chan error, 1)
	go func() {
		done <- SendEmailSMTP(common.SendEmailContext{Recipient: "me@example.com", Subject: "s", Body: "b"})
	}()
	select {
	case err := <-done:
		if !errors.Is(err, os.ErrDeadlineExceeded) {
			t.Fatalf("got error %v, want a timeout", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("still waiting for a silent server")
	}
}
