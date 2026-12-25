package handler

import (
	"net/http"
	"strings"

	"go-backend/internal/http/response"
)

func (h *Handler) inboundRealitySNI(w http.ResponseWriter, r *http.Request) {
	userID, role, err := userRoleFromRequest(r)
	if err != nil || role != 0 {
		response.WriteJSON(w, response.Err(403, "权限不足"))
		return
	}
	var req struct {
		Action string `json:"action"`
		Domain string `json:"domain"`
	}
	if r.Method != http.MethodPost || decodeJSON(r.Body, &req) != nil {
		response.WriteJSON(w, response.ErrDefault("请求失败"))
		return
	}
	switch req.Action {
	case "list":
	case "save", "remove":
		domain := strings.TrimSuffix(strings.ToLower(strings.TrimSpace(req.Domain)), ".")
		if !validDNSHostname(domain) {
			response.WriteJSON(w, response.ErrDefault("请填写有效域名，不含协议、端口或路径"))
			return
		}
		if req.Action == "save" {
			err = h.repo.SaveRealitySNI(userID, domain)
		} else {
			err = h.repo.RemoveRealitySNI(userID, domain)
		}
		if err != nil {
			response.WriteJSON(w, response.ErrDefault("更新常用域名失败"))
			return
		}
	default:
		response.WriteJSON(w, response.ErrDefault("无效的操作"))
		return
	}
	domains, err := h.repo.ListRealitySNIs(userID)
	if err != nil {
		response.WriteJSON(w, response.ErrDefault("读取常用域名失败"))
		return
	}
	response.WriteJSON(w, response.OK(domains))
}
