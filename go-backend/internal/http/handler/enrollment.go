package handler

import (
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"fmt"
	"net"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"go-backend/internal/auth"
	"go-backend/internal/http/middleware"
	"go-backend/internal/http/response"
)

// Only short-lived grants are held by this panel process. Restart fails closed.
// No bearer code or administrator JWT is stored in the grant.
type enrollmentStore struct {
	sync.Mutex
	grants map[[32]byte]*enrollmentGrant
}

type enrollmentGrant struct {
	ID                string `json:"id"`
	Limit             int    `json:"limit"`
	Used              int    `json:"used"`
	Expires           int64  `json:"expires"`
	adminID, issuedAt int64
	receipts          map[[32]byte]string
}

func (s *enrollmentStore) expire(now int64) {
	for k, g := range s.grants {
		if g.Expires <= now {
			delete(s.grants, k)
		}
	}
}

var (
	enrollHost  = regexp.MustCompile(`^(?:[a-zA-Z0-9.-]+|\[[a-fA-F0-9:]+\])(?::[0-9]{1,5})?$`)
	enrollLabel = regexp.MustCompile(`[^a-zA-Z0-9_.-]+`)
	enrollProof = regexp.MustCompile(`^[a-f0-9]{64}$`)
)

//go:embed enrollment.sh
var enrollmentShell string

func (h *Handler) enrollAddress() string {
	raw, err := h.repo.GetViteConfigValue("ip")
	addr := processServerAddress(raw)
	if err != nil || !enrollHost.MatchString(addr) || strings.HasPrefix(strings.ToLower(strings.TrimSpace(raw)), "http://") {
		return ""
	}
	return addr
}

func (h *Handler) enrollmentScript(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "GET required", 405)
		return
	}
	addr := h.enrollAddress()
	if addr == "" {
		http.Error(w, "Configure an HTTPS panel address", 400)
		return
	}
	source := "https://github.com/A-1024/flyx/releases/download/3.12.2/gost-"
	if os.Getenv("FLYX_ENROLL_LOCAL") == "1" {
		source = "https://" + addr + "/downloads/3.12.2/agent-"
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	fmt.Fprint(w, strings.NewReplacer("__HOST__", addr, "__SOURCE__", source).Replace(enrollmentShell))
}

func (h *Handler) enrollmentAdmin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	claims, ok := r.Context().Value(middleware.ClaimsContextKey).(auth.Claims)
	uid, err := strconv.ParseInt(claims.Sub, 10, 64)
	if !ok || err != nil || claims.RoleID != 0 {
		response.WriteJSON(w, response.Err(403, "权限不足"))
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "POST required", 405)
		return
	}
	var req struct {
		Limit   int    `json:"limit"`
		Minutes int    `json:"minutes"`
		ID      string `json:"id"`
	}
	if r.URL.Path != "/api/v1/node/enroll/list" && decodeJSON(http.MaxBytesReader(w, r.Body, 2048), &req) != nil {
		response.WriteJSON(w, response.ErrDefault("参数无效"))
		return
	}
	s := &h.enrollment
	s.Lock()
	defer s.Unlock()
	now := time.Now()
	s.expire(now.UnixMilli())
	switch r.URL.Path {
	case "/api/v1/node/enroll/list":
		out := make([]*enrollmentGrant, 0, len(s.grants))
		for _, g := range s.grants {
			out = append(out, g)
		}
		sort.Slice(out, func(i, j int) bool { return out[i].issuedAt > out[j].issuedAt })
		response.WriteJSON(w, response.OK(out))
	case "/api/v1/node/enroll/revoke":
		for k, g := range s.grants {
			if g.ID == req.ID {
				delete(s.grants, k)
			}
		}
		response.WriteJSON(w, response.OKEmpty())
	case "/api/v1/node/enroll/issue":
		if req.Limit < 1 || req.Limit > 100 || req.Minutes < 1 || req.Minutes > 1440 {
			response.WriteJSON(w, response.ErrDefault("限额为 1–100 台，有效期为 1–1440 分钟"))
			return
		}
		if len(s.grants) >= 20 {
			response.WriteJSON(w, response.ErrDefault("请先停用不再需要的命令"))
			return
		}
		addr := h.enrollAddress()
		if addr == "" {
			response.WriteJSON(w, response.ErrDefault("请先在基本设置中填写 HTTPS 面板地址"))
			return
		}
		var token [32]byte
		rand.Read(token[:])
		code := hex.EncodeToString(token[:])
		g := &enrollmentGrant{ID: randomToken(8), Limit: req.Limit, Expires: now.Add(time.Duration(req.Minutes) * time.Minute).UnixMilli(), adminID: uid, issuedAt: now.UnixMilli(), receipts: make(map[[32]byte]string)}
		if s.grants == nil {
			s.grants = make(map[[32]byte]*enrollmentGrant)
		}
		s.grants[sha256.Sum256([]byte(code))] = g
		cmd := fmt.Sprintf(`(set -eu; f=$(mktemp); trap 'rm -f "$f"' EXIT; curl -gfsS 'https://%s/api/v1/node/enroll/install.sh' -o "$f"; printf '%%s\n' %s | sh "$f")`, addr, code)
		response.WriteJSON(w, response.OK(map[string]any{"id": g.ID, "command": cmd, "expires": g.Expires}))
	}
}

func enrollmentIPs(raw string) (v4, v6 string) {
	for _, value := range strings.Fields(raw) {
		ip := net.ParseIP(value)
		if ip == nil || !ip.IsGlobalUnicast() || !isPublicIP(ip) {
			continue
		}
		if a := ip.To4(); a != nil {
			if v4 == "" && a[0] != 0 && a[0] < 224 {
				v4 = ip.String()
			}
		} else if v6 == "" && ip[0]&0xe0 == 0x20 {
			v6 = ip.String()
		}
	}
	return
}

func (h *Handler) enrollmentRegister(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	if r.Method != http.MethodPost {
		http.Error(w, "POST required", 405)
		return
	}
	code, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Join ")
	if !ok || !enrollProof.MatchString(code) {
		http.Error(w, "接入码无效", 403)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	err := r.ParseForm()
	body := r.PostForm
	if err != nil || !enrollProof.MatchString(body.Get("proof")) {
		http.Error(w, "机器凭证格式错误", 400)
		return
	}
	key := sha256.Sum256([]byte(code))
	proof := sha256.Sum256([]byte(body.Get("proof")))
	s := &h.enrollment
	// Serialize creation with revocation, quota use and retries on the same machine.
	s.Lock()
	defer s.Unlock()
	now := time.Now().UnixMilli()
	s.expire(now)
	g := s.grants[key]
	if g == nil {
		http.Error(w, "命令已停用或过期，请重新生成", 403)
		return
	}
	state, err := h.repo.GetUserAuthState(g.adminID)
	if err != nil {
		http.Error(w, "管理员状态不可用", 503)
		return
	}
	if state == nil || state.RoleID != 0 || state.Status != 1 || state.PasswordChangedAt >= g.issuedAt {
		delete(s.grants, key)
		http.Error(w, "命令已失效", 403)
		return
	}
	if secret, exists := g.receipts[proof]; exists {
		if valid, err := h.repo.NodeExistsBySecret(secret); err != nil || !valid {
			http.Error(w, "原节点已失效", 409)
			return
		}
		fmt.Fprint(w, secret)
		return
	}
	if g.Used >= g.Limit {
		http.Error(w, "接入名额已用完", 409)
		return
	}
	v4, v6 := enrollmentIPs(body.Get("addresses"))
	primary := defaultString(v4, v6)
	if primary == "" {
		http.Error(w, "未识别到公网地址，请设置 FLYX_IP 后重试", 400)
		return
	}
	label := strings.Trim(enrollLabel.ReplaceAllString(body.Get("name"), "-"), ".-")
	name := defaultString(label[:min(len(label), 36)], "server") + "-" + randomToken(4)
	secret := randomToken(16)
	err = h.repo.CreateNode(name, secret, primary, nullableText(v4), nullableText(v6), "10000-65535", nil, nil, nil, nil, nil,
		0, 0, 0, now, 0, "[::]", "[::]", h.repo.NextIndex("node"), 0, nil, nil, nil, nil, "agent", nil)
	if err != nil {
		http.Error(w, "创建服务器失败", 500)
		return
	}
	g.receipts[proof] = secret
	g.Used++
	h.nudgeNodeRegions()
	fmt.Fprint(w, secret)
}
