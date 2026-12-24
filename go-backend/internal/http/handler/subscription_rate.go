package handler

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"

	"go-backend/internal/kernel"
	"go-backend/internal/meter"
	"go-backend/internal/store/model"

	"github.com/google/uuid"
)

// nil preserves legacy credentials. Once enabled, keep the same identity
// even when the administrator moves a line back to 1x.
func subscriptionRate(current, requested *float64) *float64 {
	if requested == nil || (current == nil && *requested == 1) {
		return current
	}
	return requested
}

func checkLineRate(rate *float64, id int64, in kernel.Inbound) error {
	if rate == nil {
		return nil
	}
	if *rate < 0 || *rate > 1000 {
		return fmt.Errorf("订阅倍率需在 0 到 1000 之间")
	}
	if id > meter.MaxLineID {
		return fmt.Errorf("线路 ID 超出计数标记范围")
	}
	if !in.SupportsUsers() {
		return fmt.Errorf("此协议不支持订阅独立计量")
	}
	return nil
}

// Relay traffic is indistinguishable on the landing socket. Derive a
// different login for each metered line, stable until the link is reset.
// Changing a rate never changes the credential or raw counter identity.
func lineUser(u kernel.User, id int64, relay bool, rate *float64) kernel.User {
	if rate == nil || u.ID <= 0 || u.ID > 65535 {
		return u
	}
	key := meter.Line(id, relay)
	if key == 0 {
		return u
	}
	u.ID = key<<16 | u.ID
	mac := hmac.New(sha256.New, []byte(u.Password+"\x00"+u.UUID))
	fmt.Fprintf(mac, "flyx:line:%d", u.ID)
	sum := mac.Sum(nil)
	uid, _ := uuid.FromBytes(sum[:16])
	uid[6] = uid[6]&0xf | 0x40
	uid[8] = uid[8]&0x3f | 0x80
	u.UUID = uid.String()
	u.Password = base64.RawURLEncoding.EncodeToString(sum[16:])
	return u
}

func lineUsers(users []kernel.User, row model.NodeInbound, relays []model.NodeInboundRelay) []kernel.User {
	var out []kernel.User
	for _, u := range users {
		direct := lineUser(u, row.ID, false, row.SubscriptionRate)
		out = append(out, direct)
		baseAdded := direct.ID == u.ID
		for _, rel := range relays {
			client := lineUser(u, rel.ID, true, rel.SubscriptionRate)
			if client.ID == u.ID {
				if baseAdded {
					continue
				}
				baseAdded = true
			}
			out = append(out, client)
		}
	}
	return out
}

func (h *Handler) checkRelayRate(row *model.NodeInbound, id int64, rate *float64) error {
	if isExternalInbound(row) {
		return fmt.Errorf("导入节点不支持订阅独立计量")
	}
	in, err := inboundFromModel(*row)
	if err != nil {
		return err
	}
	if err := checkLineRate(rate, id, in); err != nil {
		return err
	}
	node, err := h.repo.GetNodeByID(row.NodeID)
	if err != nil || node == nil {
		return fmt.Errorf("找不到落地服务器")
	}
	if node.NftError != "" && *rate != 1 {
		return fmt.Errorf("订阅倍率需要服务器支持流量计数：%s", node.NftError)
	}
	return nil
}
