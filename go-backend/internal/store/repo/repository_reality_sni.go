package repo

import (
	"go-backend/internal/store/model"

	"gorm.io/gorm/clause"
)

func (r *Repository) ListRealitySNIs(userID int64) ([]string, error) {
	domains := []string{}
	err := r.db.Model(&model.SavedRealitySNI{}).Where("user_id = ?", userID).Order("domain").Pluck("domain", &domains).Error
	return domains, err
}

func (r *Repository) SaveRealitySNI(userID int64, domain string) error {
	return r.db.Clauses(clause.OnConflict{DoNothing: true}).Create(&model.SavedRealitySNI{UserID: userID, Domain: domain}).Error
}

func (r *Repository) RemoveRealitySNI(userID int64, domain string) error {
	return r.db.Where("user_id = ? AND domain = ?", userID, domain).Delete(&model.SavedRealitySNI{}).Error
}
