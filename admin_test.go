package pomment

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/auth"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
	"github.com/pomment/pomment/v2/utils"
	"golang.org/x/crypto/bcrypt"
)

// startServer 用示例配置和空数据库启动服务，路由挂载在 /api
func startServer(t *testing.T) *httptest.Server {
	t.Helper()
	dir := t.TempDir()
	if err := InitExampleConfig(dir); err != nil {
		t.Fatal(err)
	}
	if err := InitConfig(dir); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { dao.CloseDatabase() })

	gin.SetMode(gin.TestMode)
	engine := gin.New()
	InitStandaloneRoutes(engine, "/api")
	server := httptest.NewServer(engine)
	t.Cleanup(server.Close)
	return server
}

// adminJSON 以管理员身份发送请求，返回状态码和响应体
func adminJSON(t *testing.T, server *httptest.Server, method string, path string, body string) (int, []byte) {
	t.Helper()
	token, err := auth.GenerateToken("admin")
	if err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequest(method, server.URL+"/api/admin/"+path, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	data, err := io.ReadAll(res.Body)
	if err != nil {
		t.Fatal(err)
	}
	return res.StatusCode, data
}

// adminRequest 以管理员身份发送请求，返回状态码
func adminRequest(t *testing.T, server *httptest.Server, method string, path string, body string) int {
	t.Helper()
	status, _ := adminJSON(t, server, method, path, body)
	return status
}

func TestAdminLogin(t *testing.T) {
	server := startServer(t)
	// 模拟添加了路径前缀的反向代理
	proxy := httptest.NewServer(http.StripPrefix("/sub", server.Config.Handler))
	defer proxy.Close()

	hash, err := bcrypt.GenerateFromPassword([]byte("secret"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	config.Content.Admin.User = []common.PommentConfigAdminUser{{Name: "admin", Password: string(hash)}}
	config.Content.System.URL = proxy.URL + "/sub/api"

	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatal(err)
	}
	client := &http.Client{Jar: jar}
	const valid = `{"username":"admin","password":"secret"}`
	const invalid = `{"username":"admin","password":"wrong"}`

	for _, step := range []struct {
		name, method, path, body, header, value string
		want                                    int
	}{
		{"read before login", "GET", "thread/list", "", "", "", 403},
		{"wrong password", "POST", "login", invalid, "", "", 403},
		{"read after wrong password", "GET", "thread/list", "", "", "", 403},
		{"login from another subdomain", "POST", "login", valid, "Sec-Fetch-Site", "same-site", 403},
		{"login", "POST", "login", valid, "Sec-Fetch-Site", "same-origin", 200},
		{"read", "GET", "thread/list", "", "", "", 200},
		{"write", "POST", "thread/refresh", "", "Sec-Fetch-Site", "same-origin", 200},
		{"write behind basic auth", "POST", "thread/refresh", "", "Authorization", "Basic eDp5", 200},
		{"write from another subdomain", "POST", "thread/refresh", "", "Sec-Fetch-Site", "same-site", 403},
		{"write from another origin", "POST", "thread/refresh", "", "Origin", "https://evil.example", 403},
		{"invalid bearer token", "GET", "thread/list", "", "Authorization", "Bearer x", 403},
		{"logout", "POST", "logout", "", "Sec-Fetch-Site", "same-origin", 200},
		{"read after logout", "GET", "thread/list", "", "", "", 403},
	} {
		req, err := http.NewRequest(step.method, proxy.URL+"/sub/api/admin/"+step.path, strings.NewReader(step.body))
		if err != nil {
			t.Fatal(err)
		}
		if step.header != "" {
			req.Header.Set(step.header, step.value)
		}
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != step.want {
			t.Fatalf("%s: got status %d, want %d", step.name, res.StatusCode, step.want)
		}
	}

	config.Content.System.URL = "https://example.com"
	res, err := http.Post(server.URL+"/api/admin/login", "application/json", strings.NewReader(valid))
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	cookies := res.Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly || !cookies[0].Secure || cookies[0].SameSite != http.SameSiteStrictMode {
		t.Errorf("unexpected cookies: %v", cookies)
	}
}

func TestEditPost(t *testing.T) {
	server := startServer(t)
	_, err := dao.DB.Exec(`
INSERT INTO threads (id, slug, url, title) VALUES (7, 's', 'https://example.com/s/', 'Title');
INSERT INTO posts (id, thread_id, name, email, email_hashed, website, parent, content, hidden, by_admin,
  receive_email, edit_key, created_at, updated_at, orig_content, avatar, rating) VALUES
  (1, 7, 'Ann', 'ann@example.com', 'annhash', '', 0, 'c', 0, 0, 1, 'annkey', 1000, 1000, 'c', '', 0),
  (2, 7, 'Bob', 'bob@example.com', 'bobhash', 'https://bob.example/', 1, 'before', 0, 0, 1, 'bobkey', 2000, 2000, 'original', 'avatar', 0.9);`)
	if err != nil {
		t.Fatal(err)
	}

	for _, c := range []struct {
		name   string
		body   string
		change func(post *common.Post)
	}{
		{
			"all editable fields",
			`{"id":2,"name":"Rob","email":"bob@example.com","website":"https://bob.example/","content":"after","hidden":true,"receiveEmail":false,"byAdmin":true}`,
			func(post *common.Post) {
				post.Name, post.Content = "Rob", "after"
				post.Hidden, post.ReceiveEmail, post.ByAdmin = true, false, true
			},
		},
		{
			"omitted fields",
			`{"id":2,"hidden":false}`,
			func(post *common.Post) { post.Hidden = false },
		},
		{
			"new email and cleared website",
			`{"id":2,"email":"rob@example.com","website":""}`,
			func(post *common.Post) {
				post.Email, post.EmailHashed = "rob@example.com", utils.GetMailHash("rob@example.com")
				post.Website = ""
			},
		},
		{
			"fields that are not editable",
			`{"id":2,"emailHashed":"x","parent":0,"editKey":"","createdAt":1,"origContent":"","avatar":"","rating":0}`,
			func(post *common.Post) {},
		},
	} {
		want, err := model.GetPost(7, 2)
		if err != nil {
			t.Fatal(err)
		}
		c.change(&want)
		if status := adminRequest(t, server, http.MethodPut, "posts/7", c.body); status != http.StatusOK {
			t.Fatalf("%s: got status %d", c.name, status)
		}
		got, err := model.GetPost(7, 2)
		if err != nil {
			t.Fatal(err)
		}
		want.UpdatedAt = got.UpdatedAt
		if got != want {
			t.Errorf("%s:\n got %+v\nwant %+v", c.name, got, want)
		}
	}

	if status := adminRequest(t, server, http.MethodPut, "posts/8", `{"id":2,"name":"x"}`); status != http.StatusNotFound {
		t.Errorf("post in another thread: got status %d", status)
	}
	if status := adminRequest(t, server, http.MethodPut, "posts/7", `{"name":"x"}`); status != http.StatusBadRequest {
		t.Errorf("missing id: got status %d", status)
	}
}

func TestPostsList(t *testing.T) {
	server := startServer(t)
	_, err := dao.DB.Exec(`
INSERT INTO threads (id, slug, url, title) VALUES (7, 's', 'https://example.com/s/', 'Title'), (8, 's2', '', '');
INSERT INTO posts (id, thread_id, name, email, email_hashed, website, parent, content, hidden, by_admin,
  receive_email, edit_key, created_at, updated_at, orig_content, avatar, rating) VALUES
  (1, 7, 'Ann', 'ann@example.com', 'annhash', '', 0, 'first', 0, 0, 1, 'annkey', 1000, 1000, 'first', '', 0),
  (2, 7, 'Bob', 'bob@example.com', 'bobhash', '', 1, 'reply', 0, 0, 1, 'bobkey', 1000, 1000, 'reply', '', 0),
  (3, 7, 'Cid', 'cid@example.com', 'cidhash', '', 99, 'orphan', 1, 0, 1, 'cidkey', 2000, 2000, 'orphan', '', 0),
  (4, 8, 'Dan', 'dan@example.com', 'danhash', '', 1, 'other thread', 0, 0, 1, 'dankey', 1500, 1500, 'other thread', '', 0);`)
	if err != nil {
		t.Fatal(err)
	}

	// 1 和 2 在同一秒，靠 id 兜底；3 是隐藏评论，被回复的评论 99 不存在；
	// 4 回复的 1 在别的讨论里，不算回复
	for _, c := range []struct {
		name  string
		query string
		want  []int64
		total int64
	}{
		{"latest first", "", []int64{3, 4, 2, 1}, 4},
		{"earliest first", "?order=asc", []int64{1, 2, 4, 3}, 4},
		{"first page", "?limit=2", []int64{3, 4}, 4},
		{"second page", "?limit=2&offset=2", []int64{2, 1}, 4},
		{"page beyond the end", "?limit=2&offset=4", []int64{}, 4},
		{"from is inclusive", "?from=1500", []int64{3, 4}, 2},
		{"to is exclusive", "?to=1500", []int64{2, 1}, 2},
		{"hidden posts are included", "?from=2000", []int64{3}, 1},
	} {
		t.Run(c.name, func(t *testing.T) {
			status, body := adminJSON(t, server, http.MethodGet, "posts/list"+c.query, "")
			if status != http.StatusOK {
				t.Fatalf("got status %d: %s", status, body)
			}
			var res struct {
				Data struct {
					Total int64                `json:"total"`
					Posts []model.PostListItem `json:"posts"`
				} `json:"data"`
			}
			if err := json.Unmarshal(body, &res); err != nil {
				t.Fatal(err)
			}
			if res.Data.Total != c.total {
				t.Errorf("got total %d, want %d", res.Data.Total, c.total)
			}
			got := make([]int64, 0, len(res.Data.Posts))
			for _, post := range res.Data.Posts {
				got = append(got, post.ID)
			}
			if len(got) != len(c.want) {
				t.Fatalf("got posts %v, want %v", got, c.want)
			}
			for i := range got {
				if got[i] != c.want[i] {
					t.Fatalf("got posts %v, want %v", got, c.want)
				}
			}
		})
	}

	t.Run("fields", func(t *testing.T) {
		_, body := adminJSON(t, server, http.MethodGet, "posts/list?limit=100", "")
		var res struct {
			Data struct {
				Posts []model.PostListItem `json:"posts"`
			} `json:"data"`
		}
		if err := json.Unmarshal(body, &res); err != nil {
			t.Fatal(err)
		}
		byID := map[int64]model.PostListItem{}
		for _, post := range res.Data.Posts {
			byID[post.ID] = post
		}
		if len(byID) != 4 {
			t.Fatalf("got %d posts, want 4", len(byID))
		}
		// 评论本身的字段都要在
		if post := byID[1]; post.Name != "Ann" || post.Email != "ann@example.com" || post.Content != "first" ||
			post.EditKey != "annkey" || post.CreatedAt != 1000 || post.UpdatedAt != 1000 {
			t.Errorf("unexpected post: %+v", post)
		}
		if post := byID[4]; post.ThreadID != 8 || post.ThreadTitle != "" {
			t.Errorf("unexpected thread of post 4: %+v", post)
		}
		if post := byID[1]; post.ThreadID != 7 || post.ThreadTitle != "Title" {
			t.Errorf("unexpected thread of post 1: %+v", post)
		}
		if post := byID[2]; post.ParentName == nil || *post.ParentName != "Ann" {
			t.Errorf("unexpected parent of post 2: %v", post.ParentName)
		}
		// 被回复的评论在别的讨论里，链接指向本讨论里不存在的锚点，所以不算回复
		if post := byID[4]; post.ParentName != nil {
			t.Errorf("cross-thread parent: got parent name %q, want none", *post.ParentName)
		}
		for _, id := range []int64{1, 3} {
			if post := byID[id]; post.ParentName != nil {
				t.Errorf("post %d: got parent name %q, want none", id, *post.ParentName)
			}
		}
		if !byID[3].Hidden {
			t.Error("hidden post is not marked as hidden")
		}
	})

	t.Run("no result is an empty array", func(t *testing.T) {
		status, body := adminJSON(t, server, http.MethodGet, "posts/list?from=99999", "")
		if status != http.StatusOK {
			t.Fatalf("got status %d", status)
		}
		if !strings.Contains(string(body), `"posts":[]`) {
			t.Errorf("got %s, want an empty posts array", body)
		}
	})

	for _, query := range []string{"?limit=0", "?limit=101", "?limit=x", "?offset=-1", "?offset=x", "?order=up", "?from=x", "?to=1.5"} {
		if status, _ := adminJSON(t, server, http.MethodGet, "posts/list"+query, ""); status != http.StatusBadRequest {
			t.Errorf("%s: got status %d, want 400", query, status)
		}
	}

	res, err := http.Get(server.URL + "/api/admin/posts/list")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusForbidden {
		t.Errorf("without login: got status %d, want 403", res.StatusCode)
	}
}
