package handler

import (
	"crypto/sha256"
	"net/http"
	"net/http/httptest"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"testing"

	"go-backend/internal/auth"
)

func TestEnrollment(t *testing.T) {
	router, h, repo, secret := setupUsersTestRouter(t)
	const base = "/api/v1/node/enroll/"
	admin, err := auth.GenerateToken(1, "admin_user", 0, secret)
	if err != nil {
		t.Fatal(err)
	}
	if err = repo.UpsertConfig("ip", "https://panel.example.org/api/v1", 0); err != nil {
		t.Fatal(err)
	}
	const name = "香港 一号 · VPS"
	options := map[string]string{"name": name}
	if postJSON(t, router, "", base+"issue", options).Code == 0 {
		t.Fatal("anonymous issue")
	}
	for _, bad := range []string{"", "   ", "host\nname", strings.Repeat("长", 101)} {
		if postJSON(t, router, admin, base+"issue", map[string]string{"name": bad}).Code == 0 {
			t.Fatal("invalid name accepted")
		}
	}
	issue := func() (string, string) {
		t.Helper()
		r := postJSON(t, router, admin, base+"issue", options)
		if r.Code != 0 {
			t.Fatal(r.Msg)
		}
		data := r.Data.(map[string]interface{})
		cmd := data["command"].(string)
		match := regexp.MustCompile(`^wget -qO- 'https://panel[.]example[.]org/api/v1/node/enroll/install[.]sh' [|] FLYX_CODE=([A-Za-z0-9_-]{43}) sh$`).FindStringSubmatch(cmd)
		if len(match) != 2 || strings.Contains(cmd, name) || strings.Contains(cmd, admin) {
			t.Fatal("unexpected command")
		}
		return match[1], data["id"].(string)
	}
	reg := func(code, proof, ips string) *httptest.ResponseRecorder {
		form := url.Values{"code": {code}, "proof": {proof}, "name": {"test-vps"}, "addresses": {ips}}
		r := httptest.NewRequest("POST", base+"register", strings.NewReader(form.Encode()))
		r.Header.Set("Content-Type", "application/x-www-form-urlencoded")

		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		return w
	}
	code, id := issue()
	proof := randomToken(32)
	if reg(strings.Repeat("x", 43), proof, "1.1.1.1").Code != 403 || reg(code, proof, "127.0.0.1 10.0.0.1 ::1").Code != 400 {
		t.Fatal("invalid admission")
	}
	first := reg(code, proof, "2606:4700:4700::1111")
	if first.Code != 200 || len(first.Body.String()) != 32 {
		t.Fatalf("registration status %d", first.Code)
	}
	if first.Body.String() != reg(code, proof, "8.8.8.8").Body.String() {
		t.Fatal("retry changed identity")
	}
	node, err := repo.GetNodeBySecret(first.Body.String())
	if err != nil || node == nil || node.Name != name || node.ServerIP != "2606:4700:4700::1111" || node.ServerIPV4.Valid {
		t.Fatal("IPv6 only")
	}
	if reg(code, randomToken(32), "1.1.1.1").Code != 409 {
		t.Fatal("second server accepted")
	}
	postJSON(t, router, admin, base+"revoke", map[string]string{"id": id})
	code, id = issue()
	var wg sync.WaitGroup
	results := make(chan int, 10)
	for range 10 {
		wg.Add(1)
		go func() { defer wg.Done(); results <- reg(code, randomToken(32), "1.1.1.1 2606:4700:4700::1111").Code }()
	}
	wg.Wait()
	close(results)
	successes := 0
	for status := range results {
		if status == 200 {
			successes++
		} else if status != 409 {
			t.Fatal(status)
		}
	}
	if successes != 1 {
		t.Fatal("single use race", successes)
	}
	list := postJSON(t, router, admin, base+"list", nil).Data.([]interface{})
	item := list[0].(map[string]interface{})
	if len(item) != 4 || item["used"] != true || item["name"] != name {
		t.Fatal("list output")
	}
	postJSON(t, router, admin, base+"revoke", map[string]string{"id": id})
	if reg(code, proof, "1.1.1.1").Code != 403 {
		t.Fatal("revoked")
	}
	code, _ = issue()
	h.enrollment.grants[sha256.Sum256([]byte(code))].Expires = 1
	if reg(code, proof, "1.1.1.1").Code != 403 {
		t.Fatal("expired")
	}
	t.Setenv("FLYX_ENROLL_LOCAL", "1")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, base+"install.sh", nil))
	script := w.Body.String()
	if !strings.Contains(script, "\nensure_nftables\n") || !strings.Contains(script, "nft list tables") {
		t.Fatal("enrollment must install and probe nftables")
	}
	if strings.Contains(w.Body.String(), "curl") || !strings.Contains(w.Body.String(), "--post-file") || !strings.Contains(w.Body.String(), "https://panel.example.org/downloads/3.12.2/agent-") || strings.Contains(w.Body.String(), code) {
		t.Fatal("local agent script")
	}
}
