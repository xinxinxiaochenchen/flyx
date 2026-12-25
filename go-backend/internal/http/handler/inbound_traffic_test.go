package handler

import (
	"go-backend/internal/kernel"
	"go-backend/internal/store/model"
	"go-backend/internal/store/repo"
	"testing"
	"time"
)

func TestInboundTrafficPlan(t *testing.T) {
	now := time.Date(2026, 12, 31, 19, 30, 0, 0, time.Local)
	var row model.NodeInbound
	node := &model.Node{}
	for _, p := range []inboundTrafficPlan{{LimitBytes: -1}, {MonthlyDay: 32}, {ResetDate: "2026-12-31"}, {ResetDate: "2027-01-01", MonthlyDay: 1}, {ResetDate: "2027-02-29"}} {
		if p.apply(&row, node, now) == nil {
			t.Fatalf("accepted %+v", p)
		}
	}
	p := inboundTrafficPlan{LimitBytes: 10, ResetDate: "2027-01-01"}
	node.NftError = "missing"
	if p.apply(&row, node, now) == nil {
		t.Fatal("quota without meter")
	}
	node.NftError = ""
	if err := p.apply(&row, node, now); err != nil {
		t.Fatal(err)
	}
	row.StatsAt = now.UnixMilli()
	row.UploadBytes, row.DayUp, row.WeekUp, row.MonthUp = 12, 12, 12, 12
	v := trafficView(row, node, now.AddDate(0, 0, 1))
	if !v.OverQuota || v.NextResetDate != p.ResetDate || v.Day.Up != 0 || v.Week.Up != 12 || v.Month.Up != 0 || v.Total.Up != 12 {
		t.Fatalf("idle view: %+v", v)
	}
}

func TestInboundQuotaPayload(t *testing.T) {
	r, err := repo.Open(t.TempDir() + "/quota.db")
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	h := New(r, "unit-test-secret")
	node := seedRelayTargetNode(t, r, "quota", "198.51.100.7")
	k := seedChainKernel(t, r, node, kernel.TypeXray)
	a := seedChainInbound(t, r, k, "capped", kernel.Inbound{Protocol: kernel.ProtocolShadowsocks, Port: 8388}, 0)
	seedChainInbound(t, r, k, "free", kernel.Inbound{Protocol: kernel.ProtocolShadowsocks, Port: 8389}, 0)
	a.TrafficLimit = 12
	if err := r.SaveNodeInboundWithPlan(a, true); err != nil {
		t.Fatal(err)
	}
	if err := r.ApplyInboundCounterSamples([]repo.InboundCounterSample{{InboundID: a.ID, Protocol: "tcp", Direction: "out", Epoch: "a", Bytes: 12}}, time.Now().UnixMilli()); err != nil {
		t.Fatal(err)
	}
	check := func(count int) {
		p, _, err := h.buildKernelApplyPayload(k)
		if err != nil {
			t.Fatal(err)
		}
		ports := p["ports"].([]map[string]interface{})
		if len(ports) != count || count == 1 && ports[0]["port"] != 8389 {
			t.Fatalf("unexpected ports %v", ports)
		}
	}
	check(1)
	if err := r.ResetNodeInboundTraffic(a.ID, time.Now().UnixMilli()); err != nil {
		t.Fatal(err)
	}
	check(2)
}
