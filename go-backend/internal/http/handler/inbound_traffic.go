package handler

import (
	"context"
	"errors"
	"log"
	"strings"
	"time"

	"go-backend/internal/store/model"
)

type inboundTrafficPlan struct {
	LimitBytes int64  `json:"limitBytes"`
	MonthlyDay int    `json:"monthlyDay"`
	ResetDate  string `json:"resetDate"`
}

func (p *inboundTrafficPlan) apply(row *model.NodeInbound, node *model.Node, now time.Time) error {
	if p == nil {
		return nil
	}
	if p.LimitBytes < 0 || p.LimitBytes > 1<<53-1 {
		return errors.New("流量上限超出有效范围")
	}
	if p.LimitBytes > 0 && p.LimitBytes != row.TrafficLimit && strings.TrimSpace(node.NftError) != "" {
		return errors.New("设置流量上限需要服务器支持流量计数：" + node.NftError)
	}
	if p.MonthlyDay < 0 || p.MonthlyDay > 31 || (p.MonthlyDay != 0 && p.ResetDate != "") {
		return errors.New("每月重置日必须为 1–31，不能同时指定日期")
	}
	next := model.NextInboundReset(now, p.MonthlyDay)
	if p.ResetDate != "" {
		at, err := time.ParseInLocation(time.DateOnly, p.ResetDate, now.Location())
		if err != nil || !at.After(now) {
			return errors.New("请选择明天或以后的重置日期")
		}
		next = at.UnixMilli()
	}
	row.TrafficLimit, row.TrafficResetDay, row.TrafficNextReset = p.LimitBytes, p.MonthlyDay, next
	return nil
}

type trafficPair struct {
	Up   int64 `json:"uploadBytes"`
	Down int64 `json:"downloadBytes"`
}
type inboundTrafficView struct {
	LimitBytes       int64       `json:"limitBytes"`
	CycleBytes       int64       `json:"cycleBytes"`
	MonthlyDay       int         `json:"monthlyDay"`
	NextResetDate    string      `json:"nextResetDate"`
	OverQuota        bool        `json:"overQuota"`
	MeterUnavailable bool        `json:"meterUnavailable"`
	Pending          bool        `json:"pending"`
	Day              trafficPair `json:"day"`
	Week             trafficPair `json:"week"`
	Month            trafficPair `json:"month"`
	Total            trafficPair `json:"total"`
}

func trafficView(row model.NodeInbound, node *model.Node, now time.Time) inboundTrafficView {
	row.RollStats(now)
	v := inboundTrafficView{
		LimitBytes: row.TrafficLimit, CycleBytes: row.UploadBytes + row.DownloadBytes, MonthlyDay: row.TrafficResetDay,
		OverQuota: row.OverQuota(), MeterUnavailable: node != nil && strings.TrimSpace(node.NftError) != "", Pending: row.QuotaPending > 0,
		Day: trafficPair{row.DayUp, row.DayDown}, Week: trafficPair{row.WeekUp, row.WeekDown},
		Month: trafficPair{row.MonthUp, row.MonthDown}, Total: trafficPair{row.ArchivedUp + row.UploadBytes, row.ArchivedDown + row.DownloadBytes},
	}
	if row.TrafficNextReset > 0 {
		v.NextResetDate = time.UnixMilli(row.TrafficNextReset).In(now.Location()).Format(time.DateOnly)
	}
	return v
}

func (h *Handler) runInboundQuotaLoop(ctx context.Context) {
	defer h.jobsWG.Done()
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for {
		if err := h.repo.ResetDueInbounds(time.Now()); err != nil {
			log.Printf("inbound quota reset: %v", err)
		}
		rows, err := h.repo.PendingInboundQuotas()
		if err != nil {
			log.Printf("inbound quota pending: %v", err)
		}
		groups := make(map[int64][]model.NodeInbound)
		for _, row := range rows {
			groups[row.KernelID] = append(groups[row.KernelID], row)
		}
		for id, group := range groups {
			if ctx.Err() != nil {
				return
			}
			if err := h.syncInboundQuota(id, group); err != nil {
				log.Printf("inbound quota apply kernel_id=%d: %v", id, err)
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Keep transitions pending across disconnects, failed applies and panel restarts.
func (h *Handler) syncInboundQuota(id int64, group []model.NodeInbound) error {
	node, err := h.repo.GetNodeByID(group[0].NodeID)
	if err != nil || node == nil || node.Status != 1 {
		return err
	}
	if err := h.applyKernel(id, false); err != nil {
		return err
	}
	for _, row := range group {
		if row.MuxPort > 0 {
			if err := h.syncNodePortMuxIfEnabled(node.ID); err != nil {
				return err
			}
			break
		}
	}
	for _, row := range group {
		if err := h.repo.AckInboundQuota(row); err != nil {
			return err
		}
	}
	return nil
}
