package repo

import (
	"errors"
	"math"

	"go-backend/internal/meter"
	"go-backend/internal/store/model"

	"gorm.io/gorm"
)

// Load only this node's rates, and only for snapshots carrying line marks.
func lineRates(tx *gorm.DB, nodeID int64, samples []SubscriptionCounterSample) (map[int64]float64, error) {
	rates := map[int64]float64{}
	for _, s := range samples {
		if _, line := meter.Split(s.SubscriptionID); line != 0 {
			type row struct {
				ID               int64
				SubscriptionRate float64
			}
			var direct, relays []row
			if err := tx.Model(&model.NodeInbound{}).Select("id, subscription_rate").Where("node_id = ? AND subscription_rate IS NOT NULL", nodeID).Scan(&direct).Error; err != nil {
				return nil, err
			}
			if err := tx.Model(&model.NodeInboundRelay{}).Select("node_inbound_relay.id, node_inbound_relay.subscription_rate").Joins("JOIN node_inbound ON node_inbound.id = node_inbound_relay.inbound_id").Where("node_inbound.node_id = ? AND node_inbound_relay.subscription_rate IS NOT NULL", nodeID).Scan(&relays).Error; err != nil {
				return nil, err
			}
			for _, r := range direct {
				rates[meter.Line(r.ID, false)] = r.SubscriptionRate
			}
			for _, r := range relays {
				rates[meter.Line(r.ID, true)] = r.SubscriptionRate
			}
			break
		}
	}
	return rates, nil
}

// Carry fractional bytes across reports, including counter epoch changes.
func billedBytes(delta int64, rate, remainder float64) (int64, float64, error) {
	if rate == 1 {
		return delta, remainder, nil
	}
	value := float64(delta)*rate + remainder
	if value < 0 || value >= math.MaxInt64 || math.IsNaN(value) {
		return 0, 0, errors.New("invalid subscription traffic")
	}
	whole, fraction := math.Modf(value)
	return int64(whole), fraction, nil
}
