package model

import "time"

// InboundTraffic keeps calendar counters independent of the billing cycle.
// UploadBytes and DownloadBytes on NodeInbound remain the current cycle.
// Archived counters hold completed cycles, including manual resets.
type InboundTraffic struct {
	TrafficLimit     int64 `gorm:"not null;default:0" json:"trafficLimit"`
	TrafficResetDay  int   `gorm:"not null;default:0" json:"trafficResetDay"`
	TrafficNextReset int64 `gorm:"not null;default:0" json:"trafficNextReset"`
	ArchivedUp       int64 `gorm:"not null;default:0" json:"archivedUp"`
	ArchivedDown     int64 `gorm:"not null;default:0" json:"archivedDown"`
	StatsAt          int64 `gorm:"not null;default:0" json:"statsAt"`
	DayUp            int64 `gorm:"not null;default:0" json:"dayUp"`
	DayDown          int64 `gorm:"not null;default:0" json:"dayDown"`
	WeekUp           int64 `gorm:"not null;default:0" json:"weekUp"`
	WeekDown         int64 `gorm:"not null;default:0" json:"weekDown"`
	MonthUp          int64 `gorm:"not null;default:0" json:"monthUp"`
	MonthDown        int64 `gorm:"not null;default:0" json:"monthDown"`
}

func (i NodeInbound) OverQuota() bool {
	return i.TrafficLimit > 0 && i.UploadBytes >= i.TrafficLimit-i.DownloadBytes
}

func (i NodeInbound) Serving() bool { return i.Enabled == 1 && !i.OverQuota() }

// NextInboundReset clamps the requested day for short months only.
func NextInboundReset(now time.Time, day int) int64 {
	if day < 1 || day > 31 {
		return 0
	}
	for m := now.Month(); ; m++ {
		last := time.Date(now.Year(), m+1, 0, 0, 0, 0, 0, now.Location())
		at := time.Date(now.Year(), m, min(day, last.Day()), 0, 0, 0, 0, now.Location())
		if at.After(now) {
			return at.UnixMilli()
		}
	}
}

// RollStats is also applied on read, so idle inbounds show zero after midnight.
func (s *InboundTraffic) RollStats(now time.Time) {
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	if s.StatsAt < today.UnixMilli() {
		s.DayUp, s.DayDown = 0, 0
	}
	if s.StatsAt < today.AddDate(0, 0, -(int(today.Weekday())+6)%7).UnixMilli() {
		s.WeekUp, s.WeekDown = 0, 0
	}
	if s.StatsAt < today.AddDate(0, 0, 1-today.Day()).UnixMilli() {
		s.MonthUp, s.MonthDown = 0, 0
	}
}
