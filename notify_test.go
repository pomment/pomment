package pomment

import (
	"io"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"net/textproto"
	"net/url"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/auth"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
)

func TestReplyNotification(t *testing.T) {
	dir := t.TempDir()
	if err := InitExampleConfig(dir); err != nil {
		t.Fatal(err)
	}
	if err := InitConfig(dir); err != nil {
		t.Fatal(err)
	}
	defer dao.CloseDatabase()

	gin.SetMode(gin.TestMode)
	engine := gin.New()
	InitStandaloneRoutes(engine, "/api")
	server := httptest.NewServer(engine)
	defer server.Close()

	port, messages := startSMTP(t)
	config.Content.System.URL = server.URL + "/api/"
	config.Content.Email.Enabled = true
	config.Content.Email.Mode = "smtp"
	config.Content.Email.SMTPHost = "127.0.0.1"
	config.Content.Email.SMTPPort = port

	const ann, admin, carol = 1, 2, 3
	_, err := dao.DB.Exec(`
INSERT INTO threads (id, slug, url, title) VALUES (7, 's', 'https://example.com/s/', 'Title');
INSERT INTO posts (id, thread_id, name, email, email_hashed, website, parent, content, hidden, by_admin,
  receive_email, edit_key, created_at, updated_at, orig_content, avatar, rating) VALUES
  (1, 7, 'Ann', 'ann@example.com', '', '', 0, 'c', 0, 0, 1, 'annkey', 1, 1, 'c', '', 0),
  (2, 7, 'Admin', 'admin@example.com', '', '', 0, 'c', 0, 1, 1, '', 1, 1, 'c', '', 0),
  (3, 7, 'Carol', 'carol@example.com', '', '', 0, 'c', 0, 0, 0, 'carolkey', 1, 1, 'c', '', 0);`)
	if err != nil {
		t.Fatal(err)
	}

	// 返回收到的 HTML 邮件，没有邮件时返回空字符串
	reply := func(parent int64, replierSubscribed bool) string {
		t.Helper()
		post := common.Post{ID: 10, Name: "Bob", Parent: parent, Content: "hello", ReceiveEmail: replierSubscribed}
		if err := model.SendNotifyEmail(post, common.Thread{ID: 7, URL: "https://example.com/s/", Title: "Title"}); err != nil {
			t.Fatal(err)
		}
		select {
		case raw := <-messages:
			return htmlPart(t, raw)
		default:
			return ""
		}
	}

	body := reply(ann, false)
	if !strings.Contains(body, "Hey Ann,") || !strings.Contains(body, "got a new reply from Bob:") {
		t.Fatalf("unexpected email: %q", body)
	}
	match := regexp.MustCompile(`href="([^"]+)">unsubscribe<`).FindStringSubmatch(body)
	if match == nil {
		t.Fatalf("no unsubscribe link: %q", body)
	}
	link := match[1]
	if want := server.URL + "/api/web/unsubscribe/7/1/annkey"; link != want {
		t.Fatalf("unsubscribe link: got %s, want %s", link, want)
	}

	expectOK := func(res *http.Response, err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != http.StatusOK {
			t.Fatalf("got status %d", res.StatusCode)
		}
	}
	expectOK(http.Get(link))
	if reply(ann, true) == "" {
		t.Error("opening the link unsubscribed without confirmation")
	}

	config.Content.Admin.User = []common.PommentConfigAdminUser{{Name: "admin"}}
	token, err := auth.GenerateToken("admin")
	if err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequest(http.MethodPost, server.URL+"/api/admin/posts/7",
		strings.NewReader(`{"name":"Boss","email":"boss@example.com","parent":1,"content":"hello"}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	expectOK(http.DefaultClient.Do(req))
	select {
	case raw := <-messages:
		body = htmlPart(t, raw)
		if !strings.Contains(body, "got a new reply from Boss:") || !strings.Contains(body, link) {
			t.Errorf("unexpected email for an admin reply: %q", body)
		}
	case <-time.After(5 * time.Second):
		t.Error("not notified about an admin reply")
	}
	expectOK(http.PostForm(link, url.Values{"userConfirmed": {"true"}}))
	if reply(ann, true) != "" {
		t.Error("still notified after unsubscribing")
	}

	if reply(carol, true) != "" {
		t.Error("notified without opting in")
	}

	body = reply(admin, false)
	if body == "" || strings.Contains(body, "unsubscribe") {
		t.Errorf("expected an email without an unsubscribe link, got %q", body)
	}

	err = model.SendNotifyEmail(common.Post{ID: 10, Name: "Boss", Parent: admin, ByAdmin: true}, common.Thread{ID: 7})
	if err != nil {
		t.Fatal(err)
	}
	if len(messages) != 0 {
		t.Error("notified about an admin reply to an admin comment")
	}
}

// startSMTP 启动测试用的 SMTP 服务。邮件在客户端收到成功响应之前就已写入 messages。
func startSMTP(t *testing.T) (port int, messages chan string) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { listener.Close() })

	messages = make(chan string, 10)
	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				return
			}
			serveSMTP(textproto.NewConn(conn), messages)
		}
	}()
	return listener.Addr().(*net.TCPAddr).Port, messages
}

func serveSMTP(conn *textproto.Conn, messages chan<- string) {
	defer conn.Close()
	conn.PrintfLine("220 test")
	for {
		line, err := conn.ReadLine()
		if err != nil {
			return
		}
		command, _, _ := strings.Cut(line, " ")
		switch command {
		case "EHLO":
			conn.PrintfLine("250-test")
			conn.PrintfLine("250 AUTH PLAIN")
		case "AUTH":
			conn.PrintfLine("235 ok")
		case "DATA":
			conn.PrintfLine("354 ok")
			data, err := conn.ReadDotBytes()
			if err != nil {
				return
			}
			messages <- string(data)
			conn.PrintfLine("250 ok")
		case "QUIT":
			conn.PrintfLine("221 ok")
			return
		default:
			conn.PrintfLine("250 ok")
		}
	}
}

func htmlPart(t *testing.T, raw string) string {
	t.Helper()
	message, err := mail.ReadMessage(strings.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	_, params, err := mime.ParseMediaType(message.Header.Get("Content-Type"))
	if err != nil {
		t.Fatal(err)
	}
	reader := multipart.NewReader(message.Body, params["boundary"])
	for {
		part, err := reader.NextPart()
		if err != nil {
			t.Fatal(err)
		}
		if !strings.HasPrefix(part.Header.Get("Content-Type"), "text/html") {
			continue
		}
		body, err := io.ReadAll(part)
		if err != nil {
			t.Fatal(err)
		}
		return string(body)
	}
}
