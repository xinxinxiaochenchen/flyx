package handler

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

func TestSavedRealitySNI(t *testing.T) {
	router, db := setupConfigAccessTestRouter(t)
	admin := mustGenerateConfigAccessToken(t, 1, "admin_user", 0)
	post := func(token, body string, wantCode int, wantDomains ...string) {
		t.Helper()
		req := httptest.NewRequest(http.MethodPost, "/api/v1/inbound/reality-sni", strings.NewReader(body))
		req.Header.Set("Authorization", token)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		var out struct {
			Code int
			Data []string
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil || out.Code != wantCode ||
			(wantCode == 0 && (out.Data == nil || !slices.Equal(out.Data, wantDomains))) {
			t.Fatalf("%s: unexpected response %s", body, rec.Body.String())
		}
	}
	const list = `{"action":"list"}`
	post("", list, 401)
	post(admin, list, 0)
	if err := db.SaveRealitySNI(2, "a.example.org"); err != nil {
		t.Fatal(err)
	}
	post(admin, list, 0)
	post(admin, `{"action":"save","domain":" A.Example.org. "}`, 0, "a.example.org")
	post(admin, `{"action":"save","domain":"a.example.org"}`, 0, "a.example.org")
	post(admin, `{"action":"save","domain":"b.example.org"}`, 0, "a.example.org", "b.example.org")
	for _, bad := range []string{"", "https://example.org", "example.org:443", "127.0.0.1", "a..org", "-a.org", "example.org/path"} {
		post(admin, `{"action":"save","domain":"`+bad+`"}`, -1)
	}
	post(admin, `{"action":"remove","domain":"a.example.org","userId":2}`, -1)
	post(admin, `{"action":"remove","domain":"a.example.org"}`, 0, "b.example.org")
	post(admin, list, 0, "b.example.org")
	if domains, err := db.ListRealitySNIs(2); err != nil || !slices.Equal(domains, []string{"a.example.org"}) {
		t.Fatalf("other account changed: %v %v", domains, err)
	}
}
