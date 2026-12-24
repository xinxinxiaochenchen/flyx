package handler

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"go-backend/internal/kernel"
	"go-backend/internal/meter"
	"go-backend/internal/store/model"
)

func TestLineUsers(t *testing.T) {
	u := kernel.User{ID: 7, UUID: kernel.NewUUID(), Password: "pw"}
	free, paid := 0.0, 2.0
	row := model.NodeInbound{ID: 1, SubscriptionRate: &paid}
	users := lineUsers([]kernel.User{u}, row, []model.NodeInboundRelay{{ID: 1, SubscriptionRate: &free}, {ID: 2, SubscriptionRate: &paid}, {ID: 3}, {ID: 4}})
	if len(users) != 4 || users[3] != u {
		t.Fatalf("unexpected users: %v", len(users))
	}
	if users[1] != lineUser(u, 1, true, &paid) {
		t.Fatal("rate changes must not rotate credentials")
	}
	seen := map[string]bool{}
	for _, client := range users {
		sub, _ := meter.Split(client.ID)
		if seen[client.UUID] || seen[client.Password] || sub != 7 || kernel.UserFromMark(kernel.UserMark(client.ID)) != client.ID {
			t.Fatal("line identities must be distinct and reversible")
		}
		seen[client.UUID] = true
		seen[client.Password] = true
	}
	in := kernel.Inbound{ID: 1, Protocol: kernel.ProtocolVLESS, Port: 443, Settings: kernel.Settings{UUID: kernel.NewUUID()}, Users: users}
	for _, kind := range []string{kernel.TypeXray, kernel.TypeSingbox} {
		rendered, err := kernel.Render(kind, []kernel.Inbound{in})
		if err != nil || len(rendered.UserMarks) != 4 {
			t.Fatalf("%s marks: %v, %v", kind, rendered.UserMarks, err)
		}
		for _, client := range users {
			if !strings.Contains(rendered.Files[0].Content, in.ForUser(client).Settings.UUID) {
				t.Fatalf("%s missing client", kind)
			}
		}
	}
}

func TestSubscriptionLinePayloadAndEndpoints(t *testing.T) {
	h, r := setupLatencyHandler(t, "[]")
	sub, k := seedIPTestSubscription(t, r, "meter", "token", 2, "alert", 0, 0)
	rows, err := r.ListNodeInboundsByKernel(k.ID)
	if err != nil || len(rows) != 1 {
		t.Fatal("missing landing", err)
	}
	half, free := 0.5, 0.0
	rows[0].SubscriptionRate = &half
	if err := r.SaveNodeInbound(&rows[0]); err != nil {
		t.Fatal(err)
	}
	front := mustCreateRelayNode(t, r, "entry", "198.51.100.2")
	id := mustCreateRelayLine(t, r, "relay", 1, "203.0.113.10:14430", front, nil, 0)
	rel, err := r.GetInboundRelay(id)
	if err != nil || rel == nil {
		t.Fatal("missing relay", err)
	}
	rel.InboundID = rows[0].ID
	rel.SubscriptionRate = &free
	if err := r.DB().Save(rel).Error; err != nil {
		t.Fatal(err)
	}
	if err := r.DB().Create(&model.ForwardPort{ForwardID: rel.ForwardID, NodeID: front, Port: 24430}).Error; err != nil {
		t.Fatal(err)
	}
	user := kernelUser(sub)
	endpoints, _ := h.inboundEndpointsForUser(rows, &user, false)
	if len(endpoints) != 2 || endpoints[0].Inbound.Settings.UUID == endpoints[1].Inbound.Settings.UUID {
		t.Fatalf("expected separate direct and relay credentials, got %d entries", len(endpoints))
	}
	payload, _, err := h.buildKernelApplyPayload(k)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range endpoints {
		if e.Inbound.Settings.UUID == "" || !strings.Contains(string(raw), e.Inbound.Settings.UUID) {
			t.Fatal("subscription and landing credentials differ")
		}
	}
	marks, _ := payload["userMarks"].([]int64)
	// The database can also contain the migrated default subscription.
	var ids []int64
	for _, id := range marks {
		if owner, line := meter.Split(id); owner == sub.ID && line != 0 {
			ids = append(ids, id)
		}
	}
	if len(ids) != 2 {
		t.Fatalf("marks: %v", ids)
	}
	now := time.Now()
	ips := newSubOnlineIPStore()
	ips.updateNode(k.NodeID, []agentUserOnlineIP{{ID: ids[0], IP: "1.2.3.4"}, {ID: ids[1], IP: "1.2.3.5"}}, now)
	if len(ips.onlineIPsForSub(sub.ID, now)) != 2 {
		t.Fatal("IP limits must span both lines")
	}
}
