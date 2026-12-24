package repo

import (
	"path/filepath"
	"testing"

	"go-backend/internal/meter"
	"go-backend/internal/store/model"
)

func TestSubscriptionLineRates(t *testing.T) {
	r, err := Open(filepath.Join(t.TempDir(), "rates.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	sub := model.Subscription{Name: "rates", Token: "rates"}
	half, zero, double := 0.5, 0.0, 2.0
	in := model.NodeInbound{NodeID: 9, Name: "landing", Port: 443, Protocol: "vless", SubscriptionRate: &half}
	for _, row := range []any{&sub, &in} {
		if err := r.db.Create(row).Error; err != nil {
			t.Fatal(err)
		}
	}
	for i, rate := range []*float64{&zero, &double} {
		if err := r.CreateInboundRelay(&model.NodeInboundRelay{InboundID: in.ID, ForwardID: int64(i + 1), SubscriptionRate: rate}); err != nil {
			t.Fatal(err)
		}
	}
	const now = 1700000000000
	apply := func(epoch string, direct, free, paid int64) {
		t.Helper()
		samples := []SubscriptionCounterSample{
			{SubscriptionID: meter.Line(in.ID, false)<<16 | sub.ID, Direction: "up", Bytes: direct},
			{SubscriptionID: meter.Line(1, true)<<16 | sub.ID, Direction: "down", Bytes: free},
			{SubscriptionID: meter.Line(2, true)<<16 | sub.ID, Direction: "down", Bytes: paid},
			{SubscriptionID: sub.ID, Direction: "down", Bytes: 3},
		}
		if err := r.ApplySubscriptionCounterSamples(9, epoch, samples, now); err != nil {
			t.Fatal(err)
		}
	}
	check := func(up, down int64) {
		t.Helper()
		s, err := r.GetSubscription(sub.ID)
		if err != nil || s.UploadBytes != up || s.DownloadBytes != down {
			t.Fatalf("subscription: %+v, err %v", s, err)
		}
		rows, err := r.ListSubscriptionTraffic(sub.ID, 0)
		if err != nil || len(rows) != 1 || rows[0].UploadBytes != up || rows[0].DownloadBytes != down {
			t.Fatalf("history: %+v, err %v", rows, err)
		}
	}
	apply("a", 101, 100, 100)
	apply("a", 101, 100, 100)
	check(50, 203)
	apply("a", 102, 100, 100)
	check(51, 203)
	if err := r.UpdateInboundRelay(1, "entry", "", &double); err != nil {
		t.Fatal(err)
	}
	apply("a", 102, 105, 100)
	check(51, 213)
	apply("b", 2, 1, 1)
	check(52, 220)
	if err := r.ApplyInboundCounterSamples([]InboundCounterSample{{InboundID: in.ID, Protocol: "tcp", Direction: "in", Bytes: 102, Epoch: "a"}}, now); err != nil {
		t.Fatal(err)
	}
	if raw, err := r.GetNodeInbound(in.ID); err != nil || raw.UploadBytes != 102 {
		t.Fatalf("raw usage: %+v %v", raw, err)
	}
}
