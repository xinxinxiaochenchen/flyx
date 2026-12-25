package repo

import (
	"go-backend/internal/store/model"
	"testing"
	"time"
)

func TestInboundTrafficCycles(t *testing.T) {
	r, err := Open(t.TempDir() + "/traffic.db")
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	start := time.Date(2026, 1, 31, 18, 0, 0, 0, time.Local)
	row := model.NodeInbound{KernelID: 1, NodeID: 1, Name: "traffic", Port: 9999, Enabled: 1, UploadBytes: 50,
		InboundTraffic: model.InboundTraffic{TrafficLimit: 100, TrafficResetDay: 31, TrafficNextReset: model.NextInboundReset(start, 31)}}
	if err := r.CreateNodeInbound(&row); err != nil {
		t.Fatal(err)
	}
	get := func() *model.NodeInbound {
		v, err := r.GetNodeInbound(row.ID)
		if err != nil || v == nil {
			t.Fatal(err)
		}
		return v
	}
	sample := func(at time.Time, up, down int64) {
		if err := r.ApplyInboundCounterSamples([]InboundCounterSample{{row.ID, "tcp", "in", "a", up}, {row.ID, "tcp", "out", "a", down}}, at.UnixMilli()); err != nil {
			t.Fatal(err)
		}
	}
	sample(start, 20, 30)
	sample(start, 20, 30)
	v := get()
	if v.Serving() || v.DayUp != 20 || v.DayDown != 30 || v.UploadBytes != 70 || v.QuotaPending != 1 {
		t.Fatalf("limit or dedup: %+v", v)
	}
	pending, err := r.PendingInboundQuotas()
	if err != nil || len(pending) != 1 {
		t.Fatal(pending, err)
	}
	if err := r.ResetNodeInboundTraffic(row.ID, start.UnixMilli()); err != nil {
		t.Fatal(err)
	}
	if err := r.AckInboundQuota(pending[0]); err != nil {
		t.Fatal(err)
	}
	v = get()
	if !v.Serving() || v.QuotaPending == 0 || v.ArchivedUp != 70 || v.ArchivedDown != 30 || v.DayUp != 20 || v.UploadBytes != 0 {
		t.Fatalf("manual reset: %+v", v)
	}
	if err := r.AckInboundQuota(*v); err != nil {
		t.Fatal(err)
	}
	sample(start.AddDate(0, 0, 1), 21, 31)
	if v = get(); v.MonthUp != 1 || v.WeekUp != 21 || v.DayDown != 1 || v.QuotaPending != 0 {
		t.Fatalf("Sunday: %+v", v)
	}
	sample(start.AddDate(0, 0, 2), 120, 31)
	if v = get(); v.MonthUp != 100 || v.WeekUp != 99 || v.Serving() {
		t.Fatalf("Monday: %+v", v)
	}
	feb := time.Date(2026, 2, 28, 0, 0, 0, 0, time.Local)
	if v.TrafficNextReset != feb.UnixMilli() {
		t.Fatal("short month")
	}
	if err := r.ResetDueInbounds(feb); err != nil {
		t.Fatal(err)
	}
	v = get()
	if !v.Serving() || v.ArchivedUp != 170 || v.TrafficNextReset != time.Date(2026, 3, 31, 0, 0, 0, 0, time.Local).UnixMilli() {
		t.Fatalf("monthly reset: %+v", v)
	}
	v.TrafficResetDay = 0
	v.Enabled = 0
	if err := r.SaveNodeInboundWithPlan(v, true); err != nil {
		t.Fatal(err)
	}
	sample(feb.AddDate(0, 2, 0), 125, 32)
	if v = get(); v.Serving() || v.TrafficNextReset != 0 || v.UploadBytes != 5 || v.WeekDown != 1 {
		t.Fatalf("one-time reset: %+v", v)
	}
}
