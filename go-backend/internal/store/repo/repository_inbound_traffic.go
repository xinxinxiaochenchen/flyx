package repo

import (
	"time"

	"go-backend/internal/store/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Called with the row locked, in the same transaction as the counter baseline.
// A delta spanning a boundary belongs to the period when it was sampled.
func recordInboundTraffic(tx *gorm.DB, row model.NodeInbound, up, down int64, now time.Time, manual bool) error {
	over := row.OverQuota()
	changes := map[string]any{}
	due := row.TrafficNextReset > 0 && row.TrafficNextReset <= now.UnixMilli()
	if due || manual {
		changes["archived_up"] = row.ArchivedUp + row.UploadBytes
		changes["archived_down"] = row.ArchivedDown + row.DownloadBytes
		row.UploadBytes, row.DownloadBytes = 0, 0
		if due {
			changes["traffic_next_reset"] = model.NextInboundReset(now, row.TrafficResetDay)
		}
		if manual {
			changes["updated_time"] = now.UnixMilli()
		}
	}
	if up > 0 || down > 0 {
		row.RollStats(now)
		changes["stats_at"] = now.UnixMilli()
		changes["day_up"], changes["day_down"] = row.DayUp+up, row.DayDown+down
		changes["week_up"], changes["week_down"] = row.WeekUp+up, row.WeekDown+down
		changes["month_up"], changes["month_down"] = row.MonthUp+up, row.MonthDown+down
		row.UploadBytes += up
		row.DownloadBytes += down
	}
	changes["upload_bytes"], changes["download_bytes"] = row.UploadBytes, row.DownloadBytes
	if over != row.OverQuota() && row.Enabled == 1 {
		changes["quota_pending"] = gorm.Expr("quota_pending + 1")
	}
	return tx.Model(&model.NodeInbound{}).Where("id = ?", row.ID).Updates(changes).Error
}

func (r *Repository) ResetNodeInboundTraffic(id int64, now int64) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var row model.NodeInbound
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&row, id).Error; err != nil {
			return err
		}
		return recordInboundTraffic(tx, row, 0, 0, time.UnixMilli(now), true)
	})
}

// Reset even if a quota suspended every listener and no counters arrive.
func (r *Repository) ResetDueInbounds(now time.Time) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var rows []model.NodeInbound
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("traffic_next_reset > 0 AND traffic_next_reset <= ?", now.UnixMilli()).Order("id").Find(&rows).Error; err != nil {
			return err
		}
		for _, row := range rows {
			if err := recordInboundTraffic(tx, row, 0, 0, now, false); err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *Repository) PendingInboundQuotas() ([]model.NodeInbound, error) {
	var rows []model.NodeInbound
	err := r.db.Select("id", "kernel_id", "node_id", "mux_port", "quota_pending").Where("quota_pending > 0 AND kernel_id > 0").Find(&rows).Error
	return rows, err
}

// A later quota transition must not be acknowledged by an earlier apply.
func (r *Repository) AckInboundQuota(row model.NodeInbound) error {
	return r.db.Model(&model.NodeInbound{}).Where("id = ? AND quota_pending = ?", row.ID, row.QuotaPending).Update("quota_pending", 0).Error
}
